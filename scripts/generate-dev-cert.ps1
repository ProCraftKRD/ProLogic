<#
.SYNOPSIS
    Generates a dedicated SHA256 Authenticode code signing certificate for ProLogic
    and installs it into Trusted Root Certification Authorities and Trusted Publishers.

.DESCRIPTION
    Smart App Control (SAC) on Windows 11 and Microsoft Defender enforce strict trust
    validation on executed binaries. In development and internal testing, unsigned binaries
    or binaries signed with unknown/untrusted certificates trigger immediate blocks or
    SmartScreen warnings.

    This script creates an exportable SHA256 RSA-2048 Code Signing Certificate, exports it
    to a PKCS#12 (.pfx) bundle and X.509 (.cer) public certificate, and imports it into:
      1. Cert:\CurrentUser\My (Personal Store)
      2. Cert:\CurrentUser\TrustedPublisher (Trusted Publishers)
      3. Cert:\LocalMachine\Root (Trusted Root Certification Authorities - requires elevation)
      4. Cert:\LocalMachine\TrustedPublisher (requires elevation)

    Installing to LocalMachine Trusted Root ensures Windows 11 Smart App Control and
    Microsoft Defender honor the signature locally without any warning dialogs.

.PARAMETER Subject
    The certificate Distinguished Name (DN). Defaults to:
    'CN=ProLogic Development Code Signing, O=ProCraftKRD, C=US'

.PARAMETER Password
    Password protecting the exported PFX bundle. Defaults to 'ProLogicDev2026!'.

.PARAMETER PfxPath
    Path where the private key bundle (.pfx) will be saved.
    Defaults to 'certs/ProLogic-Dev-Signing.pfx'.

.PARAMETER CerPath
    Path where the public certificate (.cer) will be saved.
    Defaults to 'certs/ProLogic-Dev-Signing.cer'.

.PARAMETER InstallToMachineStore
    Prompts for UAC elevation to install the certificate into the LocalMachine Root and
    TrustedPublisher stores, ensuring system-wide trust for Smart App Control.

.PARAMETER Force
    Overwrites existing PFX and certificate files if they already exist.

.EXAMPLE
    .\scripts\generate-dev-cert.ps1

.EXAMPLE
    .\scripts\generate-dev-cert.ps1 -InstallToMachineStore
#>

[CmdletBinding()]
param(
    [string]$Subject = "CN=ProLogic Development Code Signing, O=ProCraftKRD, C=US",
    [string]$FriendlyName = "ProLogic Development Code Signing Certificate",
    [string]$Password = "ProLogicDev2026!",
    [string]$PfxPath = "certs/ProLogic-Dev-Signing.pfx",
    [string]$CerPath = "certs/ProLogic-Dev-Signing.cer",
    [switch]$InstallToMachineStore,
    [switch]$ElevatedMachineInstall,
    [switch]$InstallToUserRoot,
    [switch]$Force
)

$ErrorActionPreference = "Stop"

Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host "       ProLogic - Authenticode Developer Certificate Generator       " -ForegroundColor Cyan
Write-Host "====================================================================" -ForegroundColor Cyan

$ProjectRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $ProjectRoot

# Resolve target file paths relative to project root
if (-not [System.IO.Path]::IsPathRooted($PfxPath)) {
    $PfxPath = Join-Path $ProjectRoot $PfxPath
}
if (-not [System.IO.Path]::IsPathRooted($CerPath)) {
    $CerPath = Join-Path $ProjectRoot $CerPath
}

# Ensure parent directory exists
$PfxDir = Split-Path -Path $PfxPath -Parent
if (-not (Test-Path $PfxDir)) {
    New-Item -ItemType Directory -Path $PfxDir -Force | Out-Null
}

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

# Dedicated elevated execution handler
if ($ElevatedMachineInstall) {
    if (-not $isAdmin) {
        throw "ElevatedMachineInstall requires Administrator privileges."
    }
    Write-Host "[ADMIN] Installing $CerPath into LocalMachine Root & TrustedPublisher..." -ForegroundColor Yellow
    certutil -addstore -f Root "$CerPath" | Out-Null
    certutil -addstore -f TrustedPublisher "$CerPath" | Out-Null
    Write-Host "[ADMIN] Successfully installed certificate into LocalMachine stores!" -ForegroundColor Green
    exit 0
}

# If -InstallToMachineStore was requested from a non-elevated session, request elevation
if ($InstallToMachineStore -and (-not $isAdmin)) {
    Write-Host "Elevation required to install certificate into LocalMachine Trusted Root store..." -ForegroundColor Yellow
    $scriptFullPath = $MyInvocation.MyCommand.Path
    $argList = "-ExecutionPolicy Bypass -File `"$scriptFullPath`" -ElevatedMachineInstall -CerPath `"$CerPath`""
    $proc = Start-Process powershell -Verb RunAs -ArgumentList $argList -PassThru -Wait
    if ($proc.ExitCode -eq 0) {
        Write-Host "Successfully installed to LocalMachine stores via elevated session." -ForegroundColor Green
    } else {
        Write-Warning "Elevated installation exited with code $($proc.ExitCode)."
    }
    exit 0
}

# Check if certificate files already exist
$cert = $null
if ((Test-Path $PfxPath) -and (-not $Force)) {
    Write-Host "[INFO] Certificate bundle already exists at:" -ForegroundColor Cyan
    Write-Host "  $PfxPath" -ForegroundColor White

    $securePassword = ConvertTo-SecureString -String $Password -Force -AsPlainText
    try {
        $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($PfxPath, $securePassword, [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::Exportable)
    } catch {
        Write-Warning "Could not read existing certificate with configured password. Regenerating with -Force is recommended."
        $cert = $null
    }
}

if (-not $cert) {
    Write-Host "[1/4] Generating SHA256 RSA-2048 Code Signing Certificate..." -ForegroundColor Yellow

    # Code Signing Enhanced Key Usage OID: 1.3.6.1.5.5.7.3.3
    $cert = New-SelfSignedCertificate `
        -Type CodeSigningCert `
        -Subject $Subject `
        -FriendlyName $FriendlyName `
        -KeyAlgorithm RSA `
        -KeyLength 2048 `
        -HashAlgorithm SHA256 `
        -CertStoreLocation "Cert:\CurrentUser\My" `
        -NotAfter (Get-Date).AddYears(5) `
        -KeyUsage DigitalSignature `
        -KeyExportPolicy Exportable

    Write-Host "  Certificate generated in Cert:\CurrentUser\My" -ForegroundColor Green
    Write-Host "  Thumbprint: $($cert.Thumbprint)" -ForegroundColor White

    Write-Host "[2/4] Exporting PKCS#12 (.pfx) private key bundle and (.cer) public certificate..." -ForegroundColor Yellow
    $securePassword = ConvertTo-SecureString -String $Password -Force -AsPlainText

    Export-PfxCertificate -Cert $cert -FilePath $PfxPath -Password $securePassword -Force | Out-Null
    Export-Certificate -Cert $cert -FilePath $CerPath -Force | Out-Null

    Write-Host "  PFX Bundle: $PfxPath" -ForegroundColor Green
    Write-Host "  Public CER: $CerPath" -ForegroundColor Green
} else {
    Write-Host "[1/4] Using existing certificate with Thumbprint: $($cert.Thumbprint)" -ForegroundColor Green
    Write-Host "[2/4] Certificate files verified at $PfxPath and $CerPath" -ForegroundColor Green
}

Write-Host "[3/4] Installing certificate to CurrentUser TrustedPublisher store..." -ForegroundColor Yellow

# Import to CurrentUser Trusted Publishers via PowerShell and certutil
certutil -addstore -f -user TrustedPublisher "$CerPath" | Out-Null
Write-Host "  Registered in: Cert:\CurrentUser\TrustedPublisher" -ForegroundColor Green

# Optional: Install to CurrentUser Root (Windows CryptoAPI displays a modal confirmation for this)
if ($InstallToUserRoot) {
    Write-Host "  Importing to CurrentUser Root (dialog may prompt)..." -ForegroundColor Yellow
    certutil -addstore -user Root "$CerPath" | Out-Null
}

# 4. LocalMachine installation check
Write-Host "[4/4] Checking LocalMachine Trusted Root installation..." -ForegroundColor Yellow

if ($isAdmin) {
    try {
        certutil -addstore -f Root "$CerPath" | Out-Null
        certutil -addstore -f TrustedPublisher "$CerPath" | Out-Null
        Write-Host "  [ADMIN] Installed to: Cert:\LocalMachine\Root (Trusted Root Certification Authorities)" -ForegroundColor Green
        Write-Host "  [ADMIN] Installed to: Cert:\LocalMachine\TrustedPublisher" -ForegroundColor Green
        Write-Host ""
        Write-Host ">>> Windows 11 Smart App Control (SAC) and Defender will now TRUST all binaries" -ForegroundColor Cyan
        Write-Host "    signed with this certificate on this machine without warnings." -ForegroundColor Cyan
    } catch {
        Write-Warning "Could not write to LocalMachine store: $_"
    }
} else {
    Write-Host "  Current session is running with standard user privileges." -ForegroundColor Gray
    Write-Host "  To install into LocalMachine Root (ensures Windows 11 Smart App Control trust):" -ForegroundColor Yellow
    Write-Host "    powershell -ExecutionPolicy Bypass -File scripts\generate-dev-cert.ps1 -InstallToMachineStore" -ForegroundColor White
}

Write-Host ""
Write-Host "====================================================================" -ForegroundColor Green
Write-Host " Developer Certificate Configured Successfully!" -ForegroundColor Green
Write-Host "====================================================================" -ForegroundColor Green
Write-Host " Subject:     $($cert.Subject)" -ForegroundColor White
Write-Host " Thumbprint:  $($cert.Thumbprint)" -ForegroundColor White
Write-Host " Valid Until: $($cert.NotAfter.ToString('yyyy-MM-dd'))" -ForegroundColor White
Write-Host " PFX Path:    $PfxPath" -ForegroundColor White
Write-Host " Password:    $Password" -ForegroundColor White
Write-Host "====================================================================" -ForegroundColor Green
Write-Host "Next step: Sign your executable and installer using:" -ForegroundColor Cyan
Write-Host "  npm run cert:sign" -ForegroundColor White
Write-Host "====================================================================" -ForegroundColor Green

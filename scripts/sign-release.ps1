<#
.SYNOPSIS
    Automates Authenticode code signing for ProLogic executables and installers
    using signtool.exe or PowerShell Set-AuthenticodeSignature fallback.

.DESCRIPTION
    This script applies cryptographic Authenticode digital signatures to ProLogic binaries:
    - Target support: Standalone installers, portable executables, and unpacked binaries (.exe, .dll).
    - Hash Algorithm: SHA256 (/fd SHA256)
    - RFC 3161 Timestamping: Uses DigiCert (http://timestamp.digicert.com) with Sectigo fallback (/td SHA256).
    - Certificate Sources:
        1. PKCS#12 (.pfx) bundle (default: certs/ProLogic-Dev-Signing.pfx)
        2. Windows Certificate Store via Thumbprint or Subject
        3. Azure / Microsoft Trusted Signing (via signtool dlib)
    - Tooling: Automatically locates signtool.exe from Windows 10/11 SDK, falling back
      to PowerShell's native Set-AuthenticodeSignature if the SDK is not installed.

.PARAMETER Target
    One or more file paths or glob patterns to sign. Defaults to 'release\*.exe'.

.PARAMETER SignAllUnpacked
    Also sign all executables (.exe) and dynamic-link libraries (.dll) inside 'release\win-unpacked'.

.PARAMETER PfxPath
    Path to the PKCS#12 (.pfx) certificate file. Defaults to 'certs/ProLogic-Dev-Signing.pfx'.

.PARAMETER PfxPassword
    Password for the PFX certificate. Defaults to 'ProLogicDev2026!'.

.PARAMETER Thumbprint
    Optional SHA1 thumbprint of a certificate in Cert:\CurrentUser\My or Cert:\LocalMachine\My.

.PARAMETER CertStoreLocation
    Certificate store location when using -Thumbprint. Defaults to 'Cert:\CurrentUser\My'.

.PARAMETER TimestampServer
    RFC 3161 timestamp server URL. Defaults to 'http://timestamp.digicert.com'.

.PARAMETER FallbackTimestampServer
    Secondary RFC 3161 timestamp server if primary fails. Defaults to 'http://timestamp.sectigo.com'.

.PARAMETER SigntoolPath
    Explicit path to signtool.exe if not in standard Windows SDK locations.

.PARAMETER AzureDlibPath
    Path to Microsoft Trusted Signing dlib (Azure.CodeSigning.Dlib.dll) for cloud HSM signing.

.PARAMETER AzureMetadataPath
    Path to Microsoft Trusted Signing metadata JSON configuration file.

.EXAMPLE
    .\scripts\sign-release.ps1

.EXAMPLE
    .\scripts\sign-release.ps1 -SignAllUnpacked

.EXAMPLE
    .\scripts\sign-release.ps1 -Target "release\ProLogic-Setup-1.1.0.exe"
#>

[CmdletBinding()]
param(
    [string[]]$Target = @("release\*.exe"),
    [switch]$SignAllUnpacked,
    [string]$PfxPath = "certs/ProLogic-Dev-Signing.pfx",
    [string]$PfxPassword = "ProLogicDev2026!",
    [string]$Thumbprint,
    [string]$CertStoreLocation = "Cert:\CurrentUser\My",
    [string]$TimestampServer = "http://timestamp.digicert.com",
    [string]$FallbackTimestampServer = "http://timestamp.sectigo.com",
    [string]$SigntoolPath,
    [string]$AzureDlibPath,
    [string]$AzureMetadataPath
)

$ErrorActionPreference = "Stop"

Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host "         ProLogic - Authenticode Code Signing Pipeline              " -ForegroundColor Cyan
Write-Host "====================================================================" -ForegroundColor Cyan

$ProjectRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $ProjectRoot

# 1. Resolve Targets
$FilesToSign = [System.Collections.Generic.List[string]]::new()

foreach ($pattern in $Target) {
    $resolved = Get-ChildItem -Path $pattern -File -ErrorAction SilentlyContinue
    if ($resolved) {
        foreach ($item in $resolved) {
            if (-not $FilesToSign.Contains($item.FullName)) {
                $FilesToSign.Add($item.FullName)
            }
        }
    }
}

if ($SignAllUnpacked) {
    $unpackedDir = Join-Path $ProjectRoot "release\win-unpacked"
    if (Test-Path $unpackedDir) {
        $binaries = Get-ChildItem -Path $unpackedDir -Include "*.exe", "*.dll" -Recurse -File -ErrorAction SilentlyContinue
        foreach ($bin in $binaries) {
            if (-not $FilesToSign.Contains($bin.FullName)) {
                $FilesToSign.Add($bin.FullName)
            }
        }
    }
}

if ($FilesToSign.Count -eq 0) {
    Write-Warning "No target binaries found to sign. Build the project or specify -Target."
    Write-Host "Available candidates in release/:" -ForegroundColor Gray
    Get-ChildItem -Path "release" -Recurse -Filter "*.exe" -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName
    exit 0
}

Write-Host "Identified $($FilesToSign.Count) binary file(s) for Authenticode signing." -ForegroundColor Green

# 2. Locate Certificate
$certObject = $null
$usePfx = $false
$useThumbprint = $false
$useAzure = $false

if ($AzureDlibPath -and $AzureMetadataPath) {
    if ((Test-Path $AzureDlibPath) -and (Test-Path $AzureMetadataPath)) {
        $useAzure = $true
        Write-Host "Code signing provider: Microsoft / Azure Trusted Signing" -ForegroundColor Cyan
    } else {
        throw "Specified Azure Trusted Signing paths do not exist: $AzureDlibPath or $AzureMetadataPath"
    }
} elseif ($Thumbprint) {
    $useThumbprint = $true
    Write-Host "Code signing provider: Windows Certificate Store ($CertStoreLocation)" -ForegroundColor Cyan
    $certObject = Get-Item (Join-Path $CertStoreLocation $Thumbprint) -ErrorAction SilentlyContinue
    if (-not $certObject) {
        throw "Certificate with Thumbprint $Thumbprint was not found in $CertStoreLocation."
    }
} else {
    $resolvedPfx = if ([System.IO.Path]::IsPathRooted($PfxPath)) { $PfxPath } else { Join-Path $ProjectRoot $PfxPath }
    if (-not (Test-Path $resolvedPfx)) {
        Write-Host "PFX certificate not found at $resolvedPfx." -ForegroundColor Yellow
        Write-Host "Generating developer certificate automatically..." -ForegroundColor Yellow
        & (Join-Path $PSScriptRoot "generate-dev-cert.ps1")
        if (-not (Test-Path $resolvedPfx)) {
            throw "Developer certificate could not be created at $resolvedPfx."
        }
    }
    $usePfx = $true
    $PfxPath = $resolvedPfx
    Write-Host "Code signing provider: PKCS#12 PFX file ($PfxPath)" -ForegroundColor Cyan
    $securePassword = ConvertTo-SecureString -String $PfxPassword -Force -AsPlainText
    $certObject = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($PfxPath, $securePassword, [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::Exportable)
}

if ($certObject) {
    Write-Host "Certificate Subject:    $($certObject.Subject)" -ForegroundColor White
    Write-Host "Certificate Thumbprint: $($certObject.Thumbprint)" -ForegroundColor White
    Write-Host "Certificate Expires:    $($certObject.NotAfter.ToString('yyyy-MM-dd'))" -ForegroundColor White
}

# 3. Locate signtool.exe
$resolvedSigntool = $null
if ($SigntoolPath -and (Test-Path $SigntoolPath)) {
    $resolvedSigntool = $SigntoolPath
} else {
    $sdkCandidates = @(
        (Get-Command signtool.exe -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -ErrorAction SilentlyContinue)
    )
    $kitPaths = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\signtool.exe" -ErrorAction SilentlyContinue | Sort-Object FullName -Descending
    if ($kitPaths) {
        $sdkCandidates += $kitPaths | Select-Object -ExpandProperty FullName
    }
    $kitPaths8 = Get-ChildItem "C:\Program Files (x86)\Windows Kits\8.1\bin\x64\signtool.exe" -ErrorAction SilentlyContinue
    if ($kitPaths8) {
        $sdkCandidates += $kitPaths8 | Select-Object -ExpandProperty FullName
    }
    foreach ($cand in $sdkCandidates) {
        if ($cand -and (Test-Path $cand)) {
            $resolvedSigntool = $cand
            break
        }
    }
}

if ($resolvedSigntool) {
    Write-Host "Using Windows SDK Signtool: $resolvedSigntool" -ForegroundColor Green
} else {
    Write-Host "Signtool.exe not detected; using PowerShell Set-AuthenticodeSignature engine." -ForegroundColor Yellow
}

# 4. Sign and Verify Files
$results = [System.Collections.Generic.List[PSObject]]::new()
$currentIdx = 0

foreach ($file in $FilesToSign) {
    $currentIdx++
    $fileName = Split-Path $file -Leaf
    Write-Host "[$currentIdx/$($FilesToSign.Count)] Signing $fileName..." -NoNewline

    $signedOk = $false
    $errMessage = ""

    if ($resolvedSigntool) {
        # Construct Signtool invocation
        $signtoolArgs = @("sign", "/fd", "SHA256", "/tr", $TimestampServer, "/td", "SHA256")

        if ($useAzure) {
            $signtoolArgs += @("/v", "/dlib", $AzureDlibPath, "/dm", $AzureMetadataPath)
        } elseif ($useThumbprint) {
            $signtoolArgs += @("/sha1", $Thumbprint)
            if ($CertStoreLocation -match "LocalMachine") {
                $signtoolArgs += "/sm"
            }
        } elseif ($usePfx) {
            $signtoolArgs += @("/f", $PfxPath, "/p", $PfxPassword)
        }

        $signtoolArgs += $file

        $proc = Start-Process -FilePath $resolvedSigntool -ArgumentList $signtoolArgs -Wait -NoNewWindow -PassThru
        if ($proc.ExitCode -eq 0) {
            $signedOk = $true
        } else {
            # Retry with fallback timestamp server
            Write-Host " [Retrying timestamp]..." -NoNewline
            $signtoolArgs[4] = $FallbackTimestampServer
            $retryProc = Start-Process -FilePath $resolvedSigntool -ArgumentList $signtoolArgs -Wait -NoNewWindow -PassThru
            if ($retryProc.ExitCode -eq 0) {
                $signedOk = $true
            } else {
                $errMessage = "signtool failed with exit code $($retryProc.ExitCode)"
            }
        }
    } else {
        # Fallback to PowerShell Set-AuthenticodeSignature
        try {
            $sig = Set-AuthenticodeSignature -FilePath $file -Certificate $certObject -HashAlgorithm SHA256 -TimestampServer $TimestampServer -ErrorAction Stop
            $signedOk = $true
        } catch {
            try {
                Write-Host " [Retrying timestamp]..." -NoNewline
                $sig = Set-AuthenticodeSignature -FilePath $file -Certificate $certObject -HashAlgorithm SHA256 -TimestampServer $FallbackTimestampServer -ErrorAction Stop
                $signedOk = $true
            } catch {
                $errMessage = $_.Exception.Message
            }
        }
    }

    # Verify signature
    $verifySig = Get-AuthenticodeSignature -FilePath $file
    $statusColor = if ($verifySig.Status -eq "Valid") { "Green" } elseif ($verifySig.Status -eq "UnknownError") { "Cyan" } else { "Red" }
    Write-Host " [$($verifySig.Status)]" -ForegroundColor $statusColor

    $results.Add([PSCustomObject]@{
        FileName       = $fileName
        Status         = $verifySig.Status
        StatusMessage  = $verifySig.StatusMessage
        Signer         = if ($verifySig.SignerCertificate) { $verifySig.SignerCertificate.Subject } else { "N/A" }
        Timestamp      = if ($verifySig.TimeStamperCertificate) { $verifySig.TimeStamperCertificate.Subject } else { "N/A" }
        FullPath       = $file
    })
}

Write-Host ""
Write-Host "====================================================================" -ForegroundColor Green
Write-Host "                   Signing Results Summary                          " -ForegroundColor Green
Write-Host "====================================================================" -ForegroundColor Green

$results | Format-Table -Property FileName, Status, Signer -AutoSize

Write-Host "Status Guide:" -ForegroundColor Cyan
Write-Host "  Valid:        Signature is cryptographically valid and chains to a trusted root." -ForegroundColor Green
Write-Host "  UnknownError: Cryptographically signed & timestamped, but root certificate is not yet" -ForegroundColor Yellow
Write-Host "                in LocalMachine Root store (run 'generate-dev-cert.ps1 -InstallToMachineStore')." -ForegroundColor Yellow
Write-Host "  NotSigned:    Signing failed or target binary was corrupted." -ForegroundColor Red
Write-Host "====================================================================" -ForegroundColor Cyan

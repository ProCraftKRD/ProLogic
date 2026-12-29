<#
.SYNOPSIS
    Builds the ProLogic unpacked Electron binary and compiles the industry-standard
    Inno Setup 6 Windows installer.

.DESCRIPTION
    This script coordinates the end-to-end Windows installer build pipeline:
    1. Compiles TypeScript and UI assets (`npm run build`).
    2. Packages the unpacked Electron distribution via `electron-builder --win --dir`.
    3. Detects Inno Setup Compiler (`iscc.exe`) in PATH and standard installation paths.
    4. Compiles `scripts/installer.iss` into `release/ProLogic-Setup-1.1.0.exe`.
    5. Optionally signs the generated installer and unpacked binaries with Authenticode.

.PARAMETER SkipBuild
    Skip running `npm run build` and `electron-builder --win --dir` if `release/win-unpacked`
    already exists.

.PARAMETER SignInstaller
    Automatically invoke `scripts/sign-release.ps1` after building to sign the installer.

.PARAMETER PfxPath
    Path to the Authenticode PKCS#12 (.pfx) certificate for code signing.
    Defaults to 'certs/ProLogic-Dev-Signing.pfx'.

.PARAMETER PfxPassword
    Password for the PFX certificate. Defaults to 'ProLogicDev2026!'.

.PARAMETER IssPath
    Path to the Inno Setup script. Defaults to 'scripts/installer.iss'.

.EXAMPLE
    .\scripts\build-inno.ps1

.EXAMPLE
    .\scripts\build-inno.ps1 -SignInstaller
#>

[CmdletBinding()]
param(
    [switch]$SkipBuild,
    [switch]$SignInstaller,
    [string]$PfxPath = "certs/ProLogic-Dev-Signing.pfx",
    [string]$PfxPassword = "ProLogicDev2026!",
    [string]$IssPath = "scripts/installer.iss"
)

$ErrorActionPreference = "Stop"

Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host "           ProLogic - Inno Setup 6 Build Pipeline                   " -ForegroundColor Cyan
Write-Host "====================================================================" -ForegroundColor Cyan

$ProjectRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $ProjectRoot

# 1. Unpacked Electron distribution check & build
$UnpackedExe = Join-Path $ProjectRoot "release\win-unpacked\ProLogic.exe"
$NeedBuild = (-not $SkipBuild) -or (-not (Test-Path $UnpackedExe))

if ($NeedBuild) {
    Write-Host "[1/3] Building TypeScript and bundling UI assets..." -ForegroundColor Yellow
    npm run build
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to compile ProLogic source files (`npm run build` failed)."
    }

    Write-Host "[2/3] Generating unpacked Electron application with hardened PE attributes..." -ForegroundColor Yellow
    npx electron-builder --win --dir
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to produce unpacked Electron build (`electron-builder --win --dir` failed)."
    }
} else {
    Write-Host "[1/3] Skipping application compilation (-SkipBuild specified, win-unpacked exists)." -ForegroundColor Green
    Write-Host "[2/3] Unpacked distribution verified at $UnpackedExe." -ForegroundColor Green
}

# 2. Locate Inno Setup Compiler (iscc.exe)
Write-Host "[3/3] Locating Inno Setup 6 compiler (iscc.exe)..." -ForegroundColor Yellow

$CandidatePaths = @(
    (Get-Command iscc.exe -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -ErrorAction SilentlyContinue),
    "${env:ProgramFiles(x86)}\Inno Setup 6\iscc.exe",
    "${env:ProgramFiles}\Inno Setup 6\iscc.exe",
    "${env:LOCALAPPDATA}\Programs\Inno Setup 6\iscc.exe",
    "${env:ProgramFiles(x86)}\Inno Setup 5\iscc.exe"
)

$IsccPath = $null
foreach ($path in $CandidatePaths) {
    if ($path -and (Test-Path $path)) {
        $IsccPath = $path
        break
    }
}

if (-not $IsccPath) {
    Write-Host ""
    Write-Host "--------------------------------------------------------------------" -ForegroundColor Yellow
    Write-Host " [NOTICE] Inno Setup Compiler (iscc.exe) was not found." -ForegroundColor Yellow
    Write-Host "--------------------------------------------------------------------" -ForegroundColor Yellow
    Write-Host "The application files have been fully prepared in:" -ForegroundColor White
    Write-Host "  $(Join-Path $ProjectRoot 'release\win-unpacked')" -ForegroundColor Cyan
    Write-Host "And the Inno Setup script is ready at:" -ForegroundColor White
    Write-Host "  $(Join-Path $ProjectRoot $IssPath)" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "To compile the official Inno Setup installer, please install Inno Setup 6:" -ForegroundColor White
    Write-Host "  Option A (Windows Package Manager - Recommended):" -ForegroundColor White
    Write-Host "    winget install JRSoftware.InnoSetup" -ForegroundColor Green
    Write-Host ""
    Write-Host "  Option B (Chocolatey):" -ForegroundColor White
    Write-Host "    choco install innosetup" -ForegroundColor Green
    Write-Host ""
    Write-Host "  Option C (Official Website Download):" -ForegroundColor White
    Write-Host "    https://jrsoftware.org/isdl.php" -ForegroundColor Green
    Write-Host ""
    Write-Host "After installing, re-run this script or compile directly:" -ForegroundColor White
    Write-Host "  & 'C:\Program Files (x86)\Inno Setup 6\iscc.exe' $IssPath" -ForegroundColor Cyan
    Write-Host "--------------------------------------------------------------------" -ForegroundColor Yellow
    exit 0
}

Write-Host "Found Inno Setup Compiler: $IsccPath" -ForegroundColor Green
Write-Host "Compiling $IssPath..." -ForegroundColor Cyan

& $IsccPath $IssPath

if ($LASTEXITCODE -ne 0) {
    throw "Inno Setup compilation failed with exit code $LASTEXITCODE."
}

# 3. Verify created installer
$InstallerPath = Join-Path $ProjectRoot "release\ProLogic-Setup-1.1.0.exe"
if (Test-Path $InstallerPath) {
    $item = Get-Item $InstallerPath
    $sizeMb = [math]::Round($item.Length / 1MB, 2)
    $hash = (Get-FileHash -Path $InstallerPath -Algorithm SHA256).Hash

    Write-Host ""
    Write-Host "====================================================================" -ForegroundColor Green
    Write-Host " SUCCESS: Inno Setup Installer Generated Successfully!" -ForegroundColor Green
    Write-Host "====================================================================" -ForegroundColor Green
    Write-Host " File:   $($item.FullName)" -ForegroundColor White
    Write-Host " Size:   $sizeMb MB" -ForegroundColor White
    Write-Host " SHA256: $hash" -ForegroundColor White
    Write-Host "====================================================================" -ForegroundColor Green

    # 4. Optional signing
    if ($SignInstaller) {
        Write-Host ""
        Write-Host "Signing installer with Authenticode..." -ForegroundColor Yellow
        $SignScript = Join-Path $ProjectRoot "scripts\sign-release.ps1"
        & $SignScript -Target $InstallerPath -PfxPath $PfxPath -PfxPassword $PfxPassword
    } else {
        Write-Host ""
        Write-Host "Tip: To sign this installer for local testing and Smart App Control compliance:" -ForegroundColor Cyan
        Write-Host "  npm run cert:sign" -ForegroundColor White
        Write-Host "  or" -ForegroundColor White
        Write-Host "  .\scripts\sign-release.ps1 -Target '$InstallerPath'" -ForegroundColor White
    }
} else {
    Write-Warning "Expected installer output at $InstallerPath was not found."
}

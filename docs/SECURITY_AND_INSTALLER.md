# ProLogic Windows Security & Reputable Installer Architecture Manual

This document provides the definitive architectural blueprint and operator runbook for Windows security compliance, reputation accrual, and installer engineering for **ProLogic**.

It addresses the fundamental mechanics of **Microsoft Defender Antivirus**, **Defender SmartScreen**, **Windows 11 Smart App Control (SAC)**, **User Account Control (UAC)**, **Portable Executable (PE) metadata hardening**, and **Authenticode code signing**.

---

## 1. Executive Summary: The Windows Trust Landscape

Modern Windows (specifically Windows 10 build 1809+ and Windows 11 22H2+) employs a multi-tiered, cloud-connected defense perimeter. Desktop applications built on frameworks such as Electron (which package Node.js runtimes and Chromium content modules) are placed under immediate algorithmic scrutiny.

```
+-----------------------------------------------------------------------------------+
|                        Windows Trust & Verification Flow                         |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼
                     [ 1. Microsoft Defender Antivirus Engine ]
                     - Static signature & entropy heuristic scanning
                     - AMSI (Anti-Malware Scan Interface) inspection
                     - Dropper heuristic detection (suspicious temp extraction)
                                         │ Passed
                                         ▼
                     [ 2. Windows 11 Smart App Control (SAC) ]
                     - Blocks unsigned code or binaries without cloud reputation
                     - Enforces Authenticode validation & trusted root chain
                     - Rejects unverified self-extracting stubs
                                         │ Passed
                                         ▼
                     [ 3. Microsoft Defender SmartScreen ]
                     - Cloud reputation check (ISG - Intelligent Security Graph)
                     - Digital signature reputation lookup
                     - Warns users if publisher/hash is unknown
                                         │ Passed
                                         ▼
                     [ 4. Windows User Account Control (UAC) ]
                     - Evaluates execution manifest (asInvoker vs requireAdministrator)
                     - Verifies publisher identity in elevation prompts
                                         │
                                         ▼
                             Application Execution
```

When an electron application is packaged with default, unconfigured settings and distributed without an Authenticode digital signature, it triggers red flags across all four defense boundaries:
1. **Unsigned binary execution:** Smart App Control blocks the binary outright with zero user override.
2. **Generic PE metadata:** Default version resource values resemble hasty malware droppers.
3. **Suspicious temp unpackers:** Standard NSIS 7z-sfx stubs unpack child executables into `%LOCALAPPDATA%\Temp\` and execute them, mimicking classic Trojan dropper behavior.
4. **Zero SmartScreen reputation:** Unsigned hashes start with zero trust across the Windows telemetry fleet, throwing bright red or blue SmartScreen warning dialogs.

---

## 2. Root Cause Analysis: Why Electron Apps Get Flagged

### 2.1 The 7z-SFX / NSIS Dropper Heuristic Trap
The default `electron-builder` NSIS installer is an NSIS-wrapped 7z self-extracting archive. When launched:
1. The NSIS bootstrapper writes an extraction helper to `%TEMP%\<random-guid>\`.
2. It extracts large uncompressed payloads (the Node/Chromium runtime, `ffmpeg.dll`, `app.asar`) to temporary disk locations.
3. It spawns child processes from `%TEMP%` without an established parent-child trust tree.

To Microsoft Defender's heuristic engine (`Trojan:Win32/Wacatac`, `Heur.Bzc`, generic dropper heuristics), this execution pattern is indistinguishable from malware droppers that unpack malicious payloads into `%TEMP%` to evade disk analysis.

### 2.2 Missing Portable Executable (PE) Metadata
Every Windows PE executable contains a `VERSIONINFO` resource. Malware often leaves these fields blank or populated with generic strings. When `CompanyName`, `FileDescription`, `LegalCopyright`, `OriginalFilename`, and `ProductVersion` are absent or generic, Defender's cloud ML models score the file as high-risk.

### 2.3 The Smart App Control (SAC) Blockade
Introduced in Windows 11 22H2, Smart App Control operates in three modes:
- **Off:** SAC does not inspect applications.
- **Evaluation:** SAC monitors applications in the background. If the user's workload consists of reputable software, SAC automatically promotes itself to *Enforced*.
- **On (Enforced):** **Any binary without a valid Authenticode signature OR established cloud reputation in the Microsoft Intelligent Security Graph (ISG) is blocked completely.** There is no "Run anyway" button; the binary is terminated with a system modal: *"Smart App Control blocked an app that may be unsafe."*

### 2.4 UAC Manifest Inconsistencies
Without an explicit `<requestedExecutionLevel level="asInvoker"/>` embedded in the PE application manifest, Windows applies heuristic installer detection (analyzing keywords like "setup", "install", "update"). This can trigger unsolicited administrative elevation prompts, increasing user friction and Defender scrutiny.

---

## 3. Installer Architecture: Inno Setup vs NSIS vs MSI

| Dimension | Inno Setup 6 (Gold Standard) | NSIS (electron-builder default) | WiX / MSI |
| :--- | :--- | :--- | :--- |
| **Industry Adoption** | Visual Studio Code, Git for Windows, Notepad++ | Default open-source JS tooling | Enterprise / GPO deployments |
| **PE Binary Architecture** | Monolithic, compiled Pascal-based native PE binary | 7z self-extracting stub wrapper | Windows Installer database & engine |
| **Defender Reputation** | **Universal / Flawless** | High risk of dropper false positives | High |
| **Smart App Control Pass Rate** | High (when signed or trusted) | Frequently blocked if unsigned | High (when signed) |
| **Compression Engine** | Native 64-bit LZMA2 Ultra | 7z compressed stream | CAB / MSI compression |
| **Temp Extraction** | Installs directly to destination; no intermediate temp payload | Extracts entire 200MB app to `%TEMP%` first | Windows Installer staging service |
| **Per-User / Per-Machine** | Automatic via `{autopf}` and `PrivilegesRequired=lowest` with dialog override | Requires custom complex NSIS scripts | Requires separate per-user / per-machine MSI tables |
| **File Association Handling** | Atomic, robust registry mapping under `Root: HKA` | Inconsistent between user & admin | Requires standard COM/Extension tables |
| **Clean Uninstallation** | Deterministic removal of created shortcuts, registry, and files | Leaves stale temp fragments | Robust uninstallation via MSI engine |

### Why ProLogic Adopts Inno Setup 6
1. **Direct Installation Flow:** Inno Setup streams compressed files directly into the target installation directory (`AppData\Local\Programs\ProLogic` for per-user, or `Program Files\ProLogic` for per-machine). It never creates suspicious temp directories.
2. **Clean PE Header:** Inno Setup generates standardized, clean Windows PE headers recognized and trusted by enterprise endpoint protection systems worldwide.
3. **Dual Privilege Model:** Using `PrivilegesRequired=lowest` and `PrivilegesRequiredOverridesAllowed=dialog`, standard users can install ProLogic without administrative rights, while system administrators can elevate to install system-wide for all users.
4. **Registry Modernity:** Inno Setup's `Root: HKA` dynamically targets `HKEY_CURRENT_USER\Software\Classes` during per-user installation and `HKEY_LOCAL_MACHINE\Software\Classes` during per-machine installation, ensuring proper file associations for `.plgc`, `.logicly`, `.circ`, etc., without permission conflicts.

---

## 4. Hardened Portable Executable (PE) Configuration

The ProLogic build configuration in `package.json` has been hardened with complete Windows PE attributes:

```json
{
  "build": {
    "appId": "com.prologic.simulator",
    "productName": "ProLogic",
    "copyright": "Copyright © 2026 ProCraftKRD. All rights reserved.",
    "icon": "build/icon.ico",
    "win": {
      "icon": "build/icon.ico",
      "executableName": "ProLogic",
      "companyName": "ProCraftKRD",
      "publisherNames": ["ProCraftKRD"],
      "fileDescription": "ProLogic - Digital Logic Simulator",
      "legalCopyright": "Copyright © 2026 ProCraftKRD. All rights reserved.",
      "requestedExecutionLevel": "asInvoker",
      "artifactName": "${productName}-Setup-${version}.${ext}",
      "target": [
        { "target": "dir", "arch": ["x64"] },
        { "target": "portable", "arch": ["x64"] }
      ]
    },
    "portable": {
      "artifactName": "ProLogic-Portable-${version}.${ext}",
      "requestExecutionLevel": "user"
    }
  }
}
```

---

## 5. Authenticode Code Signing & Certificate Architecture

An Authenticode signature establishes cryptographic proof of two properties:
1. **Publisher Identity:** The binary originated from a verified entity.
2. **Integrity:** The binary has not been tampered with or modified since being signed.

```
+------------------------------------------------------------------------------------+
|                         Authenticode Signature Structure                           |
+------------------------------------------------------------------------------------+
|  [ Portable Executable Binary (.EXE / .DLL) ]                                      |
|  - PE Header: Checksum & Security Directory Pointer entry                          |
|  - .text, .data, .rsrc sections                                                    |
+------------------------------------------------------------------------------------+
|  [ Embedded PKCS #7 / CMS Signature Block ]                                        |
|  - Digest Algorithm: SHA256 (mandatory; SHA1 deprecated)                           |
|  - Signing Certificate (X.509 v3 Code Signing, OID 1.3.6.1.5.5.7.3.3)              |
|  - Intermediate CA & Root CA Chain                                                 |
|  - Encrypted Hash (RSA 2048/4096 or ECDSA)                                         |
+------------------------------------------------------------------------------------+
|  [ RFC 3161 Timestamp Counter-Signature ]                                          |
|  - Time Stamping Authority (DigiCert / Sectigo)                                    |
|  - Cryptographic timestamp proving signature was created during cert validity     |
|  - ENSURES BINARY REMAINS TRUSTED FOREVER, EVEN AFTER CERTIFICATE EXPIRES         |
+------------------------------------------------------------------------------------+
```

### 5.1 Why RFC 3161 Timestamping is Mandatory
Code signing certificates are issued for 1 to 3 years. Without an RFC 3161 timestamp counter-signature (`/tr http://timestamp.digicert.com /td SHA256`), Windows invalidates the signature the moment the certificate reaches its expiration date. With an RFC 3161 timestamp, Windows verifies that the signature was applied while the certificate was active, keeping the binary valid indefinitely.

### 5.2 Certificate Tiers Explained

#### Tier 1: Self-Signed Development Certificate (Local Testing)
- **Cost:** Free.
- **Purpose:** Local development, CI testing, and internal test machine deployments.
- **SAC Behavior:** Windows 11 Smart App Control will **block** self-signed binaries by default **UNLESS** the certificate is installed in `Cert:\LocalMachine\Root` and `Cert:\LocalMachine\TrustedPublisher`.
- **ProLogic Tooling:** Handled automatically by `scripts/generate-dev-cert.ps1`.

#### Tier 2: Standard Organization Validation (OV) Certificate
- **Cost:** ~$200 - $400 / year (DigiCert, Sectigo).
- **Issuance:** Requires business verification (DUNS number, government business registry).
- **Reputation:** Accrues SmartScreen reputation over time. Initial releases may still show SmartScreen warnings until telemetry impressions accumulate across Windows devices.

#### Tier 3: Extended Validation (EV) Certificate
- **Cost:** ~$400 - $700 / year.
- **Hardware Requirement:** Private key must be stored on a FIPS 140-2 Level 2 physical USB token (e.g., YubiKey, SafeNet) or Cloud HSM.
- **Reputation:** Provides immediate, day-one SmartScreen reputation.

#### Tier 4: Microsoft Trusted Signing (Formerly Azure Code Signing) - RECOMMENDED
- **Cost:** Pay-as-you-go (~$10/month + ~$0.50 per signature).
- **Architecture:** Cloud-native code signing managed directly inside Azure. Zero physical USB dongles required.
- **Trust:** Instant SmartScreen reputation and seamless Smart App Control trust out-of-the-box.
- **CI/CD Integration:** Integrates directly with GitHub Actions and Azure DevOps via `signtool.exe /dlib Azure.CodeSigning.Dlib.dll`.

---

## 6. ProLogic Tooling & Operator Runbook

ProLogic provides a cohesive set of automated PowerShell and npm scripts for building, signing, and validating installers.

### 6.1 Script Reference

| Command | Script | Description |
| :--- | :--- | :--- |
| `npm run build` | `tsc & esbuild` | Compiles TypeScript logic and bundles UI bundle. |
| `npm run dist:dir` | `electron-builder --win --dir` | Assembles the unpacked 64-bit Windows distribution in `release/win-unpacked`. |
| `npm run build:inno` | `scripts/build-inno.ps1` | Compiles the official Inno Setup 6 installer (`release/ProLogic-Setup-1.0.0.exe`). |
| `npm run cert:generate` | `scripts/generate-dev-cert.ps1` | Generates a SHA256 code signing certificate and installs it into local trust stores. |
| `npm run cert:sign` | `scripts/sign-release.ps1` | Signs executables and installers with Authenticode and RFC 3161 timestamps. |
| `npm run dist` | `scripts/build-releases.ps1` | Unified release pipeline: builds, signs, and cryptographically verifies both Inno Setup 6 installer and standalone Portable executables with 100% feature parity. |

---

### 6.2 Step-by-Step Operator Workflows

#### Workflow A: Setting Up Local Development Machine for SAC Compliance
To run ProLogic locally without any Windows Defender or Smart App Control prompts:

1. Open PowerShell and run:
   ```powershell
   npm run cert:generate
   ```
2. To enable system-wide Smart App Control (SAC) trust on Windows 11, elevate the certificate into the Local Machine store:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\generate-dev-cert.ps1 -InstallToMachineStore
   ```
   *This imports the public certificate into `Cert:\LocalMachine\Root` and `Cert:\LocalMachine\TrustedPublisher`.*

---

#### Workflow B: Building the Official Inno Setup Installer
1. Ensure Inno Setup 6 is installed (if not installed, `winget install JRSoftware.InnoSetup`).
2. Run the Inno Setup build pipeline:
   ```powershell
   npm run build:inno
   ```
   *This compiles the unpacked Electron distribution and builds `release/ProLogic-Setup-1.0.0.exe`.*
3. To build and immediately sign in one step:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\build-inno.ps1 -SignInstaller
   ```

---

#### Workflow C: Signing Release Binaries with Signtool
1. Sign all executables in `release/`:
   ```powershell
   npm run cert:sign
   ```
2. Sign the unpacked distribution binaries before packaging:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\sign-release.ps1 -SignAllUnpacked
   ```
3. Sign using a specific commercial certificate thumbprint from the Windows Certificate Store:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\sign-release.ps1 -Target "release\ProLogic-Setup-1.0.0.exe" -Thumbprint "<YOUR-CERT-THUMBPRINT>"
   ```
4. Sign using Microsoft Trusted Signing (Azure Cloud HSM):
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\sign-release.ps1 -Target "release\ProLogic-Setup-1.0.0.exe" -AzureDlibPath "C:\Tools\Azure.CodeSigning.Dlib.dll" -AzureMetadataPath "C:\Tools\metadata.json"
   ```

---

#### Workflow D: Verifying Authenticode Signatures
To inspect the cryptographic validity of any executable:
```powershell
Get-AuthenticodeSignature "release\ProLogic-Setup-1.0.0.exe" | Format-List
```
Or using the Windows SDK:
```cmd
signtool.exe verify /pa /v "release\ProLogic-Setup-1.0.0.exe"
```

---

## 7. Microsoft Security Intelligence (WDSI) False Positive Submission

When launching a new application version signed with a brand-new certificate or distributing an updated release, submit the binaries to Microsoft Defender Security Intelligence to ensure immediate whitelisting across all Defender endpoints worldwide.

### 7.1 Submission Procedure
1. Navigate to the official Microsoft Security Intelligence submission portal:
   [https://www.microsoft.com/en-us/wdsi/filesubmission](https://www.microsoft.com/en-us/wdsi/filesubmission)
2. Sign in with your Microsoft account (preferably associated with your organization or GitHub account).
3. Under **Submit a file**, configure:
   - **Are you a software developer?** Select **Yes**.
   - **Company / Product Name:** `ProCraftKRD` / `ProLogic`.
   - **File:** Upload `ProLogic-Setup-1.0.0.exe` (or archive up to 500MB).
   - **Detection Name:** If Defender previously flagged the file (e.g. `Trojan:Win32/Wacatac.B!ml`), enter the exact threat name. Otherwise, select **Incorrectly detected as malware**.
   - **Comments:** Provide a professional description:
     > *"ProLogic is an open-source educational digital logic simulator built on Electron and Node.js. The executable is built using Inno Setup 6, signed with our SHA256 Authenticode certificate, and contains verified PE metadata. Please analyze and update cloud definitions to prevent false positive detections."*
4. Submit the file. Microsoft's automated sandbox and static analysis cluster typically clears verified software in **under 2 hours**, publishing updated cloud definitions to Defender and SmartScreen globally.

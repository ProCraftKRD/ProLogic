import { TestSuite, assert, assertEqual } from './runner';
import * as fs from 'fs';
import * as path from 'path';

export function runInstallerSecurityTests(): boolean {
  const suite = new TestSuite('Inno Setup & Windows Security Architecture Verification');

  const projectRoot = path.resolve(__dirname, '../../');
  const packageJsonPath = path.join(projectRoot, 'package.json');
  const installerIssPath = path.join(projectRoot, 'scripts/installer.iss');
  const buildInnoPath = path.join(projectRoot, 'scripts/build-inno.ps1');
  const signReleasePath = path.join(projectRoot, 'scripts/sign-release.ps1');
  const generateDevCertPath = path.join(projectRoot, 'scripts/generate-dev-cert.ps1');
  const securityDocPath = path.join(projectRoot, 'docs/SECURITY_AND_INSTALLER.md');

  // Load configuration and script contents
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const issContent = fs.readFileSync(installerIssPath, 'utf8');
  const buildInnoContent = fs.readFileSync(buildInnoPath, 'utf8');
  const signReleaseContent = fs.readFileSync(signReleasePath, 'utf8');
  const generateDevCertContent = fs.readFileSync(generateDevCertPath, 'utf8');
  const securityDocContent = fs.existsSync(securityDocPath)
    ? fs.readFileSync(securityDocPath, 'utf8')
    : '';

  // ==========================================================================
  // 1. Inno Setup Script Integrity (scripts/installer.iss)
  // ==========================================================================

  suite.test('Inno Setup: GUID AppId is well-formed and unique', () => {
    assert(fs.existsSync(installerIssPath), 'scripts/installer.iss must exist');
    const appIdMatch = issContent.match(/#define MyAppId "(\{\{[A-F0-9]{8}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{12}\})"/i);
    assert(appIdMatch !== null, 'MyAppId must be defined as an escaped GUID {{...} in Inno Setup format');
  });

  suite.test('Inno Setup: Metadata aligns perfectly with package.json', () => {
    const nameMatch = issContent.match(/#define MyAppName "([^"]+)"/);
    const versionMatch = issContent.match(/#define MyAppVersion "([^"]+)"/);
    const publisherMatch = issContent.match(/#define MyAppPublisher "([^"]+)"/);
    const exeMatch = issContent.match(/#define MyAppExeName "([^"]+)"/);

    assert(nameMatch !== null && nameMatch[1] === packageJson.build.productName);
    assert(versionMatch !== null && versionMatch[1] === packageJson.version);
    assert(publisherMatch !== null && (publisherMatch[1] === packageJson.author || publisherMatch[1] === packageJson.build.win?.companyName));
    assert(exeMatch !== null && exeMatch[1] === `${packageJson.build.win.executableName}.exe`);
  });

  suite.test('Inno Setup: Hardened 64-bit architecture and direct non-heuristic installation', () => {
    // 64-bit enforcement
    assert(issContent.includes('ArchitecturesAllowed=x64compatible'), 'Must require x64compatible architecture');
    assert(issContent.includes('ArchitecturesInstallIn64BitMode=x64compatible'), 'Must install in 64-bit mode');

    // Dual-privilege model: per-user default with elevation option
    assert(issContent.includes('PrivilegesRequired=lowest'), 'Default privileges must be lowest to prevent unsolicited UAC');
    assert(issContent.includes('PrivilegesRequiredOverridesAllowed=dialog'), 'Must allow elevation dialog for system-wide install');

    // Direct installation (never unpacks to %TEMP%)
    assert(issContent.includes('DefaultDirName={autopf}\\{#MyAppName}'), 'Must install directly to {autopf}');

    // Ultra LZMA2 compression (non-heuristic)
    assert(issContent.includes('Compression=lzma2/ultra64'), 'Must use LZMA2 64-bit ultra compression');
    assert(issContent.includes('SolidCompression=yes'), 'Must use solid compression');
  });

  suite.test('Inno Setup: PE VersionInfo metadata directives are fully specified', () => {
    assert(issContent.includes('VersionInfoDescription={#MyAppName} Setup'));
    assert(issContent.includes('VersionInfoProductName={#MyAppName}'));
    assert(issContent.includes('VersionInfoCompany={#MyAppPublisher}'));
    assert(issContent.includes('VersionInfoCopyright={#MyAppCopyright}'));
    assert(issContent.includes('VersionInfoVersion={#MyAppVersion}'));
    assert(issContent.includes('VersionInfoOriginalFileName=ProLogic-Setup-{#MyAppVersion}.exe'));
  });

  suite.test('Inno Setup: Registers all 13 CAD file associations dynamically via Root: HKA', () => {
    const expectedExtensions = [
      '.plgc',
      '.plgclib',
      '.plgcx',
      '.plgclibx',
      '.logicly',
      '.logiclylib',
      '.logiclyx',
      '.logiclylibx',
      '.circ',
      '.dig',
      '.cdd',
      '.cv',
      '.simcir'
    ];

    assert(issContent.includes('ChangesAssociations=yes'), 'Must notify Windows Shell of file association changes');

    for (const ext of expectedExtensions) {
      const escapedExt = ext.replace('.', '\\.');
      const regex = new RegExp(`Root:\\s*HKA;\\s*Subkey:\\s*"Software\\\\Classes\\\\${escapedExt}"`, 'i');
      assert(regex.test(issContent), `Inno Setup script must register file association for ${ext} using Root: HKA`);
    }
  });

  suite.test('Inno Setup: Uninstallation cleans up {app} completely without leaving orphan files', () => {
    assert(issContent.includes('[UninstallDelete]'));
    assert(issContent.includes('Type: filesandordirs; Name: "{app}"'), 'Must completely clean {app} on uninstallation');
  });

  // ==========================================================================
  // 2. package.json electron-builder Configuration
  // ==========================================================================

  suite.test('package.json: win target configuration includes hardened PE attributes', () => {
    const build = packageJson.build;
    assert(build !== undefined, 'build configuration must exist');
    assert(build.appId === 'com.prologic.simulator');
    assert(build.productName === 'ProLogic');
    assert(build.directories?.output === 'release');

    const win = build.win;
    assert(win !== undefined, 'win target configuration must exist');
    assertEqual(win.executableName, 'ProLogic');
    assertEqual(packageJson.author, 'ProCraftKRD');
    assertEqual(packageJson.build.copyright, 'Copyright © 2026 ProCraftKRD. All rights reserved.');
    assertEqual(win.requestedExecutionLevel, 'asInvoker', 'requestedExecutionLevel must be asInvoker');

    // Targets must only include portable and dir with x64 architecture (NSIS completely eliminated)
    const targets = win.target;
    assert(Array.isArray(targets), 'targets must be an array');
    const hasNsis = targets.some((t: any) => t.target === 'nsis');
    const hasPortable = targets.some((t: any) => t.target === 'portable' && t.arch.includes('x64'));
    const hasDir = targets.some((t: any) => t.target === 'dir' && t.arch.includes('x64'));

    assert(!hasNsis, 'NSIS target must be completely eliminated from package.json');
    assert(hasPortable, 'Must configure x64 Portable target');
    assert(hasDir, 'Must configure x64 unpacked dir target');
    assertEqual(targets.length, 2, 'Must have exactly 2 targets: dir and portable');
  });

  suite.test('package.json: fileAssociations lists all 13 supported file types', () => {
    const associations = packageJson.build.fileAssociations;
    assert(Array.isArray(associations), 'fileAssociations must be an array');
    assertEqual(associations.length, 13, 'Must define exactly 13 file associations');

    const exts = associations.map((a: any) => a.ext);
    const expected = [
      'plgc', 'plgclib', 'plgcx', 'plgclibx',
      'logicly', 'logiclylib', 'logiclyx', 'logiclylibx',
      'circ', 'dig', 'cdd', 'cv', 'simcir'
    ];

    for (const exp of expected) {
      assert(exts.includes(exp), `fileAssociations must include extension ${exp}`);
    }
  });

  suite.test('package.json: npm scripts declare all installer and security pipelines', () => {
    const scripts = packageJson.scripts;
    assert(scripts['dist:dir'] !== undefined);
    assert(scripts['dist:inno'] !== undefined);
    assert(scripts['build:inno'] !== undefined);
    assert(scripts['cert:generate'] !== undefined);
    assert(scripts['cert:sign'] !== undefined);
  });

  // ==========================================================================
  // 3. PowerShell Scripts Integrity & Compliance
  // ==========================================================================

  suite.test('build-inno.ps1: verifies iscc.exe detection and directory compilation', () => {
    assert(fs.existsSync(buildInnoPath));
    assert(buildInnoContent.includes('iscc.exe'), 'Must locate iscc.exe compiler');
    assert(buildInnoContent.includes('electron-builder --win --dir'), 'Must invoke electron-builder dir target');
    assert(buildInnoContent.includes('installer.iss'), 'Must target installer.iss');
    assert(buildInnoContent.includes('-SignInstaller'), 'Must support -SignInstaller parameter');
  });

  suite.test('sign-release.ps1: enforces SHA256 and RFC 3161 timestamps with fallback', () => {
    assert(fs.existsSync(signReleasePath));
    // SHA256 digest
    assert(signReleaseContent.includes('/fd SHA256') || signReleaseContent.includes('SHA256'), 'Must enforce SHA256 digest');

    // RFC 3161 timestamping with DigiCert and Sectigo fallback
    assert(signReleaseContent.includes('timestamp.digicert.com'), 'Must use DigiCert RFC 3161 timestamp server');
    assert(signReleaseContent.includes('timestamp.sectigo.com'), 'Must include Sectigo fallback timestamp server');

    // Azure Trusted Signing support
    assert(signReleaseContent.includes('AzureDlibPath') && signReleaseContent.includes('AzureMetadataPath'), 'Must support Azure Trusted Signing');

    // Fallback to PowerShell Set-AuthenticodeSignature
    assert(signReleaseContent.includes('Set-AuthenticodeSignature'), 'Must support Set-AuthenticodeSignature fallback');
  });

  suite.test('generate-dev-cert.ps1: creates SHA256 RSA-2048 Code Signing cert and handles elevation', () => {
    assert(fs.existsSync(generateDevCertPath));
    assert(generateDevCertContent.includes('1.3.6.1.5.5.7.3.3'), 'Must specify Code Signing EKU OID');
    assert(generateDevCertContent.includes('SHA256'), 'Must use SHA256 hash algorithm');
    assert(generateDevCertContent.includes('2048'), 'Must use RSA-2048 key length');
    assert(generateDevCertContent.includes('InstallToMachineStore'), 'Must support -InstallToMachineStore for SAC trust');
    assert(generateDevCertContent.includes('TrustedPublisher'), 'Must install into TrustedPublisher store');
  });

  // ==========================================================================
  // 4. Security Architecture Documentation (docs/SECURITY_AND_INSTALLER.md)
  // ==========================================================================

  suite.test('Documentation: covers Smart App Control, Defender dropper heuristics, and WDSI false positives', () => {
    assert(fs.existsSync(securityDocPath), 'SECURITY_AND_INSTALLER.md must exist');
    assert(securityDocContent.includes('Smart App Control'), 'Must explain Windows 11 Smart App Control (SAC)');
    assert(securityDocContent.includes('Microsoft Defender Antivirus'), 'Must explain Defender Antivirus engine');
    assert(securityDocContent.includes('7z-SFX / NSIS Dropper Heuristic Trap'), 'Must document dropper heuristic avoidance');
    assert(securityDocContent.includes('SmartScreen'), 'Must document Defender SmartScreen and ISG reputation');
    assert(securityDocContent.includes('RFC 3161 Timestamp'), 'Must explain RFC 3161 timestamping necessity');
    assert(securityDocContent.includes('wdsi/filesubmission'), 'Must provide WDSI false positive submission runbook');
  });

  return suite.report();
}

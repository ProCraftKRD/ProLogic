; ==============================================================================
; ProLogic - Industry-Standard Inno Setup 6 Installer Definition
; ==============================================================================
; Designed for Windows 10/11 64-bit with full Microsoft Defender, SmartScreen,
; and Smart App Control (SAC) compliance.
;
; Inno Setup is the premier enterprise-grade installer for modern Windows apps,
; trusted by Microsoft (VS Code), Git for Windows, Notepad++, and the open-source
; ecosystem for its clean PE binary architecture and robust reputation model.
; ==============================================================================

#define MyAppName "ProLogic"
#define MyAppVersion "1.1.0"
#define MyAppPublisher "ProCraftKRD"
#define MyAppURL "https://github.com/ProCraftKRD/ProLogic"
#define MyAppSupportURL "https://github.com/ProCraftKRD/ProLogic/issues"
#define MyAppUpdatesURL "https://github.com/ProCraftKRD/ProLogic/releases"
#define MyAppExeName "ProLogic.exe"
#define MyAppCopyright "Copyright (C) 2026 ProCraftKRD. All rights reserved."
#define MyAppId "{{8B5C9A31-4F2E-4E38-9F1C-7B62A87E41C3}"

[Setup]
; Unique application identifier (Do NOT change across versions to ensure proper upgrades)
AppId={#MyAppId}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppSupportURL}
AppUpdatesURL={#MyAppUpdatesURL}
AppCopyright={#MyAppCopyright}

; Portable Executable (PE) Version Information Metadata
VersionInfoDescription={#MyAppName} Setup
VersionInfoProductName={#MyAppName}
VersionInfoCompany={#MyAppPublisher}
VersionInfoCopyright={#MyAppCopyright}
VersionInfoVersion={#MyAppVersion}
VersionInfoOriginalFileName=ProLogic-Setup-{#MyAppVersion}.exe

; Target Architecture: Hardened 64-bit mode (x64)
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

; Target Directory & Grouping (supports both per-user and per-machine installs)
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes

; Elevation & Privileges: Default to modern per-user, allow elevation dialog for all-users
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
UsedUserAreasWarning=no

; Compiler & Artifact Packaging Options
OutputDir=..\release
OutputBaseFilename=ProLogic-Setup-{#MyAppVersion}
SetupIconFile=..\build\icon.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName} {#MyAppVersion}

; High-efficiency, non-heuristic compression engine (LZMA2 ultra)
Compression=lzma2/ultra64
SolidCompression=yes
LZMAUseSeparateProcess=yes

; Modern Wizard UI and Iconography
WizardStyle=modern
WizardSmallImageFile=..\build\installerHeader.bmp
DisableWelcomePage=no

; System Notifications & Shell Cleanliness
ChangesAssociations=yes
CloseApplications=yes
RestartApplications=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
Name: "fileassociations"; Description: "Register file associations (.plgc, .logicly, .circ, .dig, .cv, etc.)"; GroupDescription: "File Associations:"; Flags: checkedonce

[Files]
; Unpacked application bundle produced by electron-builder dir target
Source: "..\release\win-unpacked\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\build\icon.ico"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
; Start Menu and Desktop Shortcuts with explicit icon linking
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\{#MyAppExeName}"; Comment: "Launch {#MyAppName} Digital Logic Simulator"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\{#MyAppExeName}"; Comment: "Launch {#MyAppName} Digital Logic Simulator"; Tasks: desktopicon

[Registry]
; ------------------------------------------------------------------------------
; File Associations (uses Root: HKA to dynamically bind to HKCU or HKLM)
; ------------------------------------------------------------------------------

; 1. Native ProLogic Circuit Document (.plgc)
Root: HKA; Subkey: "Software\Classes\.plgc"; ValueType: string; ValueName: ""; ValueData: "ProLogic.Circuit"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Circuit"; ValueType: string; ValueName: ""; ValueData: "ProLogic Circuit Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Circuit\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Circuit\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 2. ProLogic IC Library Document (.plgclib)
Root: HKA; Subkey: "Software\Classes\.plgclib"; ValueType: string; ValueName: ""; ValueData: "ProLogic.Library"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Library"; ValueType: string; ValueName: ""; ValueData: "ProLogic IC Library Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Library\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Library\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 3. ProLogic Uncompressed Circuit Document (.plgcx)
Root: HKA; Subkey: "Software\Classes\.plgcx"; ValueType: string; ValueName: ""; ValueData: "ProLogic.CircuitX"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.CircuitX"; ValueType: string; ValueName: ""; ValueData: "ProLogic Uncompressed Circuit Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.CircuitX\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.CircuitX\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 4. ProLogic Uncompressed IC Library Document (.plgclibx)
Root: HKA; Subkey: "Software\Classes\.plgclibx"; ValueType: string; ValueName: ""; ValueData: "ProLogic.LibraryX"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LibraryX"; ValueType: string; ValueName: ""; ValueData: "ProLogic Uncompressed IC Library Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LibraryX\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LibraryX\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 5. Logicly Circuit Document (.logicly)
Root: HKA; Subkey: "Software\Classes\.logicly"; ValueType: string; ValueName: ""; ValueData: "ProLogic.Logicly"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Logicly"; ValueType: string; ValueName: ""; ValueData: "Logicly Circuit Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Logicly\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Logicly\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 6. Logicly Library Document (.logiclylib)
Root: HKA; Subkey: "Software\Classes\.logiclylib"; ValueType: string; ValueName: ""; ValueData: "ProLogic.LogiclyLib"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LogiclyLib"; ValueType: string; ValueName: ""; ValueData: "Logicly Library Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LogiclyLib\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LogiclyLib\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 7. Logicly Uncompressed Circuit Document (.logiclyx)
Root: HKA; Subkey: "Software\Classes\.logiclyx"; ValueType: string; ValueName: ""; ValueData: "ProLogic.LogiclyX"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LogiclyX"; ValueType: string; ValueName: ""; ValueData: "Logicly Uncompressed Circuit Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LogiclyX\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LogiclyX\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 8. Logicly Uncompressed Library Document (.logiclylibx)
Root: HKA; Subkey: "Software\Classes\.logiclylibx"; ValueType: string; ValueName: ""; ValueData: "ProLogic.LogiclyLibX"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LogiclyLibX"; ValueType: string; ValueName: ""; ValueData: "Logicly Uncompressed Library Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LogiclyLibX\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.LogiclyLibX\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 9. Logisim Circuit Document (.circ)
Root: HKA; Subkey: "Software\Classes\.circ"; ValueType: string; ValueName: ""; ValueData: "ProLogic.Logisim"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Logisim"; ValueType: string; ValueName: ""; ValueData: "Logisim Circuit Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Logisim\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Logisim\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 10. Digital Circuit Document (.dig)
Root: HKA; Subkey: "Software\Classes\.dig"; ValueType: string; ValueName: ""; ValueData: "ProLogic.Digital"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Digital"; ValueType: string; ValueName: ""; ValueData: "Digital Circuit Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Digital\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Digital\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 11. CircuitVerse Document (.cdd)
Root: HKA; Subkey: "Software\Classes\.cdd"; ValueType: string; ValueName: ""; ValueData: "ProLogic.CircuitVerse"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.CircuitVerse"; ValueType: string; ValueName: ""; ValueData: "CircuitVerse Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.CircuitVerse\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.CircuitVerse\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

; 12. CircuitVerse Document (.cv)
Root: HKA; Subkey: "Software\Classes\.cv"; ValueType: string; ValueName: ""; ValueData: "ProLogic.CircuitVerse"; Flags: uninsdeletevalue; Tasks: fileassociations

; 13. SimcirJS Circuit Document (.simcir)
Root: HKA; Subkey: "Software\Classes\.simcir"; ValueType: string; ValueName: ""; ValueData: "ProLogic.Simcir"; Flags: uninsdeletevalue; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Simcir"; ValueType: string; ValueName: ""; ValueData: "SimcirJS Circuit Document"; Flags: uninsdeletekey; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Simcir\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Tasks: fileassociations
Root: HKA; Subkey: "Software\Classes\ProLogic.Simcir\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: fileassociations

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; Clean removal of all installed files and runtime directories
Type: filesandordirs; Name: "{app}"

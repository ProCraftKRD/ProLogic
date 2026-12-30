<div align="center">

<img src="./assets/readme/hero.png" alt="ProLogic v1.1.0 — Digital Logic Simulator, Boolean Math Workbench & Universal Schematic CAD for Windows" width="100%" />

<br /><br />

<a href="https://github.com/ProCraftKRD/ProLogic/releases/latest"><img src="./assets/readme/badges/download.svg" alt="Download v1.1.0" height="34" /></a>
&nbsp;
<a href="https://github.com/ProCraftKRD/ProLogic/releases/latest"><img src="./assets/readme/badges/platform.svg" alt="Windows 10/11 x64" height="34" /></a>
&nbsp;
<a href="tests/README.md"><img src="./assets/readme/badges/tests.svg" alt="Tests 273/273" height="34" /></a>
&nbsp;
<a href="LICENSE"><img src="./assets/readme/badges/license.svg" alt="MIT License" height="34" /></a>

<br />

<a href="#core-capabilities">Capabilities</a> &nbsp;·&nbsp;
<a href="#whats-new-in-v110">What's New</a> &nbsp;·&nbsp;
<a href="#workspace-showcase">Showcase</a> &nbsp;·&nbsp;
<a href="#truth-table-generator">Truth Tables</a> &nbsp;·&nbsp;
<a href="#boolean-mathematics-workbench">Boolean Math</a> &nbsp;·&nbsp;
<a href="#supported-formats">Formats</a> &nbsp;·&nbsp;
<a href="#release-verification">Verification</a> &nbsp;·&nbsp;
<a href="#getting-started">Build</a>

</div>

---

> [!NOTE]
> **ProLogic** is an open-source, clean-room digital logic simulator and schematic CAD workstation for Windows, crafted by **Mohammed Sabir ([ProCraftKRD](https://github.com/ProCraftKRD))**. Built with TypeScript and Electron, it combines a deterministic **3-valued simulation core** (`0`, `1`, `Hi-Z`), universal multi-EDA interoperability across **7 schematic formats**, an automated **Truth Table Generator**, and a bidirectional **Boolean Mathematics Workbench**.

---

## Core Capabilities

<div align="center">
<img src="./assets/readme/features.png" alt="Truth Table Generator, Boolean Math Workbench, CAD Interop and Hardened Inno Setup 6" width="100%" />
</div>

<br />

- **Discrete 3-Valued Simulation Engine:** Native **LOW** (`0`), **HIGH** (`1`), and **High-Impedance** (`Hi-Z`) modeling across all gates, flip-flops, and shared buses—with tri-state contention resolution and sub-cycle damping for cross-coupled latches and counters.
- **Exhaustive Truth Table Generator (`Ctrl+Shift+T`):** Computes complete $2^N$ binary and $3^N$ ternary truth tables with selection-aware sub-network isolation, live canvas row highlighting, click-to-inject input vectors, and export to **Markdown**, **CSV**, **LaTeX**, **ASCII**, and **HTML**.
- **Boolean Mathematics Workbench (`Ctrl+Shift+M`):** Bidirectional formula-to-schematic engine powered by an **Omni-Parser** supporting **Engineering**, **C Bitwise**, **Lexical English**, and **Prefix Functional** syntaxes (even mixed in one expression), multi-pass algebraic simplification, barycentric DAG layout, and progressive textbook gate notes.
- **Circuit Logic Formula Viewer (`Ctrl+Shift+F`):** Extracts clean symbolic equations (`A`, `B`, `C...`) from any live circuit or selected sub-network with instant switching across all 4 human-readable syntaxes and **LaTeX**.
- **Universal CAD Interoperability (7 Formats):** Lossless native Zlib-compressed `.plgc` / `.plgclib` format alongside full interchange with **Logicly** (`.logicly`, `.logiclylib`, `.logiclyx`), **Logisim** (`.circ`), **HNeemann Digital** (`.dig`), **CircuitVerse** (`.cdd`, `.cv`), **SimcirJS** (`.simcir`), and standard **XML**—with **13 Windows file associations**.
- **Custom IC Packaging & Precision Canvas:** Encapsulate any sub-schematic into a reusable IC registered in the Component Catalog. Route wires with smooth Bezier splines or strict **90° orthogonal CAD paths**, interactive waypoints, arrow-key nudging, magnetic pin snapping, and **2× High-DPI PNG** export.
- **Streamlined Workspace & Dark/Light Themes:** Clean, distraction-free interface with instant Dark, Light, and System theme switching (`Ctrl+T`), live Component Inspector, multiline schematic labels, and undo/redo history.
- **Defender-Friendly Inno Setup 6 Distribution:** Ships with a hardened 64-bit Inno Setup installer that installs directly without `%TEMP%` dropper heuristics, alongside a standalone portable executable verified for byte-for-byte `app.asar` parity.

---

## Workspace Showcase

<div align="center">
<img src="./assets/readme/showcase.png" alt="ProLogic Dark Mode Workspace — 4-Bit Asynchronous Ripple Counter with Hex Display" width="100%" />
</div>

> **Live Circuit Canvas in Action:** ProLogic running in dark theme displaying the *4-Bit Asynchronous Ripple Counter with Hex Display*, with live signal propagation (`HIGH 1` in neon cyan, `LOW 0` in slate), searchable Component Catalog, real-time Component Inspector, and toolbar hooks for Truth Tables and Boolean Math.

---

## What's New in `v1.1.0`

See the full history in [`CHANGELOG.md`](CHANGELOG.md) and the release guide in [`docs/releases/v1.1.0.md`](docs/releases/v1.1.0.md).

- **Truth Table Generator (`Ctrl+Shift+T`):** Added exhaustive binary/ternary evaluation, selection-aware sub-network scoping, live active-row sync, click-to-apply rows, safety guard (`N ≤ 10` / 1,024 rows), formula headers, and 5 export formats.
- **Boolean Mathematics Workbench (`Ctrl+Shift+M`) & Formula Viewer (`Ctrl+Shift+F`):** Added the 4-syntax **Omni-Parser**, multi-equation synthesizer, barycentric DAG layout with **Insert** / **Replace Entire Canvas** and auto `fitView`, multi-pass algebraic simplifier, and optional textbook gate notes.
- **Hardened Inno Setup 6 Packaging:** Replaced the default NSIS self-extracting installer with Inno Setup 6 ([`scripts/installer.iss`](scripts/installer.iss)), PE `VERSIONINFO` hardening, 13 `Root: HKA` file associations, SHA-256 + RFC 3161 signing scripts, and a unified parity validator ([`scripts/build-releases.ps1`](scripts/build-releases.ps1)).
- **Canvas & Symbol Upgrades:** Added arrow-key component & waypoint nudging, subset-aware `zoomToFit`, and a redesigned pear-shaped **Light Bulb** vector symbol with screw base, filament coil, and light/dark export fidelity.
- **Streamlined UI & Expanded QA:** Removed the redundant Simple/Pro mode toggle and duplicate overflow entries; expanded automated coverage from **134** to **273 passing tests across 19 suites** with a Windows/Ubuntu GitHub Actions CI matrix.

---

## Truth Table Generator

Open anytime with **`Ctrl+Shift+T`** or via **Truth Table** in the top command bar.

| Capability | Details |
| :--- | :--- |
| **Auto I/O Detection** | Identifies Toggle Switches, Push Buttons, unconnected inputs, Light Bulbs, and decomposes 4-bit Hex Displays into individual bit columns |
| **Selection-Aware Scope** | Isolate any selected sub-network; incoming external wires are mapped as boundary inputs without mutating the live canvas |
| **Binary & Ternary Solving** | Evaluates complete $2^N$ `{0, 1}` tables and supports $3^N$ `{0, 1, Hi-Z}` ternary solving in the analysis engine |
| **Live Canvas Sync** | Highlights the row matching the live circuit state; clicking a row injects those input values into the running simulation |
| **Safety Guard** | Caps interactive evaluation at **10 inputs (1,024 rows)** to prevent UI freezes on large netlists |
| **Multi-Format Export** | One-click copy for **Markdown**, **CSV (RFC 4180)**, and **LaTeX (`tabular`)**, plus **ASCII** and **HTML** serializers |

---

## Boolean Mathematics Workbench

Open anytime with **`Ctrl+Shift+M`** (synthesizer) or **`Ctrl+Shift+F`** (clean formula viewer).

### 4 Supported Syntaxes & Omni-Parser

The **Omni-Parser** automatically accepts any of the 4 paradigms—or mixed expressions in a single line—without changing modes:

| Syntax | Description | Example |
| :--- | :--- | :--- |
| **`engineering`** | Standard textbook Boolean algebra | `Y = A * B + C * (A ^ B)'` |
| **`c_bitwise`** | C/embedded programming bitwise operators | `Y = (A & B) | (C & ~(A ^ B))` |
| **`lexical_english`** | Word-based logic operators | `Y = (A AND B) OR (C AND NOT (A XOR B))` |
| **`prefix`** | Functional prefix calls | `Y = OR(AND(A, B), AND(C, NOT(XOR(A, B))))` |

### Key Capabilities
- **Multi-Equation Systems:** Separate outputs with semicolons or newlines (`Sum = A ^ B ^ Cin; Cout = (A * B) + (Cin * (A ^ B))`).
- **Barycentric DAG Layout:** Places components in compact, non-overlapping stages (`stageSpacingX: 140`, `gateSpacingY: 75`) with automatic `fitView` framing.
- **Gradual Textbook Math Notes:** Optionally places step-by-step `LabelCircuit` annotations centered underneath switches, gates, and outputs.
- **Multi-Pass Algebraic Simplifier:** Applies **Idempotence**, **Identity & Dominance**, **Complement**, **Double Negation**, **Absorption**, **Elimination/Redundancy**, **XOR Cancellation**, and constant propagation.
- **Educational Syntax Hints:** Clear inline validation messages guide users when expressions have unbalanced parentheses, stray operators, or invalid prefix calls.

---

## System Architecture

<div align="center">
<img src="./assets/readme/workflow.png" alt="ProLogic Architecture — Simulation Engine Core, Symbolic & Truth Engine, and Electron CAD Workbench" width="100%" />
</div>

1. **Simulation Engine Core (`src/simulation/`):** Pure TypeScript 3-valued engine decoupled from the DOM—handles event propagation, tri-state bus resolution, and feedback damping.
2. **Analysis & Math Engine (`src/simulation/analysis/`):** Automated I/O boundary isolation, truth table solver, recursive-descent Omni-Parser, algebraic simplifier, and barycentric netlist synthesizer.
3. **Electron CAD Workbench (`src/electron/`, `src/ui/`, `src/io/`):** Multi-format CAD translator, custom IC packaging, vector canvas with 90° orthogonal routing, Dark/Light themes, and 2× High-DPI export.

---

## Tech Stack

Verified from [`package.json`](package.json) and [`tsconfig.json`](tsconfig.json):

| Layer | Technology |
| :--- | :--- |
| **Language & Compiler** | TypeScript `^5.4.5` (strict mode, ES2022) |
| **Desktop Runtime** | Electron `^40.8.0` |
| **Bundling & Parsing** | esbuild `^0.28.2`, `fast-xml-parser` `^4.4.1`, Node.js `zlib` |
| **Packaging & Installer** | Inno Setup 6, `electron-builder` `^26.7.0` (x64 Setup + Portable) |
| **CI & QA** | GitHub Actions (Windows + Ubuntu, Node.js 20/22) — **273 / 273 passing tests** |

---

## Supported Formats

| Format | Extension(s) | Open | Save / Export | Storage | Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **ProLogic Native** | `.plgc` / `.plgclib` | Yes | **Yes (Default)** | Binary Deflate | Lossless native circuits & custom IC libraries |
| **ProLogic XML** | `.plgcx` / `.plgclibx` | Yes | Yes | XML Text | Human-readable uncompressed format for Git |
| **PNG Schematic** | `.png` | — | Yes | 2× High-DPI | Sanitized dark/light publication raster export |
| **Logicly** | `.logicly` / `.logiclylib` / `.logiclyx` | Yes | Yes | Deflate / XML | Two-way compatibility with Logicly v1.0–v1.3 |
| **Logisim** | `.circ` | Yes | — | XML Text | Translates gates, pins, and geometric wires |
| **HNeemann Digital** | `.dig` | Yes | — | XML Text | Imports digital schematic netlists |
| **CircuitVerse** | `.cdd` / `.cv` | Yes | — | JSON Text | Graph solver for scopes & wire topologies |
| **SimcirJS** | `.simcir` | Yes | — | JSON Text | Maps devices and connector topologies |
| **Universal XML** | `.xml` | Yes | Yes | XML Text | Open standard interchange format |

---

## Component Catalog

**22+ built-in logic primitives, controls, instruments, and sequential ICs:**

| Category | Components |
| :--- | :--- |
| **Logic Gates** | `AND`, `OR`, `NOT`, `NAND`, `NOR`, `XOR`, `XNOR`, `Buffer`, `Tri-State Buffer` |
| **Controls** | `Toggle Switch`, `Push Button`, `Clock Generator`, `Constant VCC (+5V)`, `Constant GND (0V)` |
| **Displays & Probes** | `Light Bulb (LED)`, `4-Bit Hex Display` |
| **Sequential & Buses** | `D Flip-Flop`, `JK Flip-Flop`, `T Flip-Flop`, `SR Flip-Flop`, `Tri-State Bus` |
| **Annotations & Custom** | Multiline `Text Labels` (`12px–48px`), packaged **Custom User ICs** |

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + N` / `Ctrl + O` | New circuit / Open circuit file |
| `Ctrl + S` / `Ctrl + Shift + S` | Save (`.plgc`) / Save As (CAD formats or 2× PNG) |
| **`Ctrl + Shift + T`** | **Open Truth Table Generator** |
| **`Ctrl + Shift + M`** | **Open Boolean Mathematics Workbench** |
| **`Ctrl + Shift + F`** | **Open Circuit Logic Formula Viewer** |
| `Ctrl + Z` / `Ctrl + Y` | Undo / Redo (also `Ctrl + Shift + Z`) |
| `Ctrl + X` / `C` / `V` / `A` | Cut / Copy / Paste / Select All |
| `Arrow Keys` | Nudge selected components & internal waypoints |
| `V` / `H` | Select tool / Pan tool |
| `Space + Drag` / `Right-Drag` | Pan canvas viewport |
| `Ctrl + F` / `Shift + F` / `Ctrl + 9` | Fit circuit to view |
| `Ctrl + =` / `Ctrl + -` / `Ctrl + 0` | Zoom in / Zoom out / Reset zoom (100%) |
| `Ctrl + B` / `Ctrl + I` | Toggle Component Palette / Properties Inspector |
| `Ctrl + T` | Cycle theme (System → Dark → Light) |
| `Double-Click Wire` / `Point` | Add or remove 90° routing waypoint |
| `Esc` | Close open dialog |

---

## Windows Security & Packaging

ProLogic uses **Inno Setup 6** ([`scripts/installer.iss`](scripts/installer.iss)) instead of default NSIS 7z-SFX stubs to avoid Microsoft Defender `%TEMP%` dropper heuristics and improve Windows 11 Smart App Control compatibility. See [`docs/SECURITY_AND_INSTALLER.md`](docs/SECURITY_AND_INSTALLER.md) for the full security architecture and code-signing runbook.

```powershell
# Compile, package Setup + Portable, sign, and verify byte-for-byte app.asar parity
npm run dist

# Or compile only the unpacked directory and Inno Setup installer
npm run dist:dir
npm run dist:inno
```

---

## Test Suite & Quality Assurance

**273 / 273 automated tests passing across 19 suites (0 failures)** — verified in CI across **Windows** and **Ubuntu Linux** (Node.js 20 & 22) plus strict TypeScript compilation (`tsc --noEmit`). See [`tests/README.md`](tests/README.md) for the full catalog.

```bash
npm test
```

---

## Getting Started

```bash
git clone https://github.com/ProCraftKRD/ProLogic.git
cd ProLogic
npm ci
npm start        # Launch desktop app in dev mode
npm test         # Run all 273 tests across 19 suites
npm run dist     # Build Setup + Portable v1.1.0 installers in release/
```

**System Requirements:** Windows 10 or Windows 11 (64-bit) · 4 GB RAM minimum (8 GB recommended) · ~300 MB disk space.

---

## Release Verification

| Asset | Type | Size | SHA-256 Checksum |
| :--- | :--- | :---: | :--- |
| **`ProLogic-Setup-1.1.0.exe`** | Inno Setup 6 Installer (x64) | 95.03 MB | `8FBBF061BC4158590CE3B4F95BC5EF13EA31482F766DC87B3637188A7EFF4699` |
| **`ProLogic-Portable-1.1.0.exe`** | Standalone Portable (x64) | 93.42 MB | `26799476E719C6B68150E728ADD9C7A6AD289188FBDEB0A64FBE62DB28805A88` |

- **Bundled `app.asar` SHA-256 (100% Parity Verified):** `6439E86FF63CE1E058E9771095D3A6360654109FBA6434516D8123E224EE3245`
- **Code Signature:** Signed (SHA-256) & RFC 3161 DigiCert-timestamped with self-signed dev cert `CN=ProLogic Development Code Signing, O=ProCraftKRD, C=US` (Thumbprint: `692529E8813A1ACBB1A88C68720232D9CF03D36A`) — note: untrusted root outside dev machines until trusted or replaced with a CA/Azure Trusted Signing certificate.

---

<div align="center">

Crafted by **Mohammed Sabir ([ProCraftKRD](https://github.com/ProCraftKRD))**

[Portfolio](https://procraftkrd.cc.cd/) &nbsp;·&nbsp; [Releases](https://github.com/ProCraftKRD/ProLogic/releases/latest) &nbsp;·&nbsp;
[Changelog](CHANGELOG.md) &nbsp;·&nbsp;
[Issues](https://github.com/ProCraftKRD/ProLogic/issues) &nbsp;·&nbsp;
[Telegram](https://t.me/ProCraftKRD) &nbsp;·&nbsp;
[MIT License](LICENSE)

</div>

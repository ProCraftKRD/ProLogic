# Changelog

All notable changes to **ProLogic** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.1.0] — 2026-12-30

### Added
- **Truth Table Generator (`Ctrl+Shift+T`)**
  - Exhaustive $2^N$ binary and $3^N$ ternary (`0`, `1`, `Hi-Z`) truth table evaluation with automatic state restoration after simulation.
  - Zero-configuration I/O boundary detection preserving custom labels and decomposing 4-bit Hex Display outputs into individual bit columns.
  - **Selection-Aware Scope:** Toggle between the entire workspace and any selected sub-network without severing or mutating external wires.
  - **Interactive Live Row Sync:** Active canvas switch state is highlighted in real time, and clicking any row injects that input vector into the live circuit.
  - Built-in combinatorial safety guard (default limit: 10 inputs / 1,024 rows).
  - Multi-format export to **Markdown**, **CSV (RFC 4180)**, **LaTeX (`tabular`)**, **ASCII**, and **HTML**, with prominent Boolean formula headers.
- **Circuit Logic Formula Viewer (`Ctrl+Shift+F`)**
  - Dedicated modal displaying clean symbolic formulas (`A`, `B`, `C...`) derived from the active circuit or selected sub-network, with syntax switching across **Engineering Algebra**, **C Bitwise**, **Lexical English**, **Prefix Functional**, and **LaTeX**.
- **Boolean Mathematics Workbench (`Ctrl+Shift+M`)**
  - **Omni-Parser Ingestion:** Accepts **Engineering** (`A * B + C'`), **C Bitwise** (`A & B | ~C`), **Lexical English** (`A AND B OR NOT C`), and **Prefix Functional** (`OR(AND(A, B), NOT(C))`) — including mixed expressions — without mode switching.
  - Multi-equation system synthesis with semicolon/newline separation and implicit multiplication (juxtaposition).
  - **Barycentric DAG Layout:** Synthesizes compact, collision-free schematics (`stageSpacingX: 140`, `gateSpacingY: 75`) with **Insert into Canvas** and **Replace Entire Canvas** actions plus automatic `fitView` framing.
  - **Gradual Textbook Math Notes:** Optionally attaches progressive `LabelCircuit` formula annotations directly centered beneath switches, gates, and outputs.
  - **Multi-Pass Algebraic Simplifier:** Applies Idempotence, Identity & Dominance, Complement, Double Negation, Absorption, Elimination/Redundancy, XOR Cancellation, and constant propagation.
  - Real-time validation feedback and educational syntax hints on malformed expressions.
- **Hardened Windows Installer & Security Architecture**
  - Replaced legacy `electron-builder` NSIS self-extracting installer with **Inno Setup 6** ([`scripts/installer.iss`](scripts/installer.iss)) for direct, non-dropper-heuristic installs under `{autopf}\ProLogic` with `PrivilegesRequired=lowest` (per-user default with elevation prompt option).
  - Hardened 64-bit PE `VERSIONINFO` metadata, clean `asInvoker` execution manifest, and **13 dynamic CAD file associations** via `Root: HKA`.
  - Added unified release build & byte-parity validator ([`scripts/build-releases.ps1`](scripts/build-releases.ps1)), Authenticode SHA-256 + RFC 3161 signing script ([`scripts/sign-release.ps1`](scripts/sign-release.ps1)), and developer certificate generator ([`scripts/generate-dev-cert.ps1`](scripts/generate-dev-cert.ps1)).
  - Added security architecture & Smart App Control whitepaper ([`docs/SECURITY_AND_INSTALLER.md`](docs/SECURITY_AND_INSTALLER.md)).
- **Canvas & Schematic Rendering**
  - **Arrow-Key Component Nudging:** `moveSelected` shifts selected nodes, components, labels, and internal wire waypoints with grid accuracy.
  - Subset-aware `zoomToFit` framing for targeted components.
  - Upgraded **Light Bulb** vector symbol with screw base, threaded shell, internal mount stems, tungsten filament coil, and glossy reflection sheen (supported in both live canvas and dark/light SVG/PNG export).
- **CI & Automated QA Expansion**
  - Expanded test coverage from **134** (`v1.0.0`) to **273 passing tests across 19 suites**, including electrical/analysis tests, truth table generation, Boolean expression engine, UI integration, Inno Setup security verification, and Tier 2 adversarial QA audits.
  - Added GitHub Actions CI matrix ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) running on Windows & Ubuntu across Node.js 18 and 20 plus strict `tsc --noEmit` typecheck.

### Changed
- **Streamlined Workspace Experience:** Permanently removed the redundant Simple/Pro experience mode toggle, `.pro-only` hiding rules, and duplicate overflow menu entries for a cleaner, single-entrypoint interface.
- **Version Bump:** Updated application, installer, title bar, splash screen, and About modal metadata from `1.0.0` to `1.1.0`.
- **Upgraded Documentation & Visuals:** Rebuilt README hero, features poster, and system architecture diagram (correcting stale `WinUI 3` references to `Electron CAD`).
- **Repository Hygiene:** Updated `.gitignore` to keep private keys (`*.pfx`, `*.key`, `*.pem`) out of source control while retaining `certs/.gitkeep` and public `*.cer` files.

### Fixed
- Guarded `Ctrl+T` theme toggle against `Shift` so `Ctrl+Shift+T` cleanly launches the Truth Table Generator.
- Corrected README and test catalog counts to match live automated suite output (**273 tests across 19 suites**).
- Eliminated duplicate NSIS artifacts from `package.json` `build.win.target` so releases deterministically produce exactly two verified binaries: Setup (Inno Setup 6) and Portable.

---

## [1.0.0] — 2026-10-31

### Added
- Initial official release of **ProLogic**, an open-source digital logic simulator and schematic CAD workstation for Windows.
- Clean-room 3-valued simulation engine (`0`, `1`, `Hi-Z`) with tri-state bus contention resolution and deterministic quiescent settling.
- Universal CAD interoperability across 7 formats (`.plgc`/`.plgclib`, `.logicly`/`.logiclylib`/`.logiclyx`, `.circ`, `.dig`, `.cdd`/`.cv`, `.simcir`, `.xml`).
- Custom Integrated Circuit (IC) packaging and dynamic palette catalog registration.
- Infinite vector canvas with dual Bezier spline and 90° orthogonal CAD wire routing, interactive waypoints, and magnetic pin snapping.
- Configurable XOR/XNOR modes (Parity vs. One-Hot), Toggle Switch reset states, and canonical clocked SR Flip-Flop.
- High-DPI (2×) sanitized PNG schematic exporter.
- 134 automated unit and integration tests passing.

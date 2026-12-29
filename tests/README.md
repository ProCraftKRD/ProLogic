# ProLogic Automated Verification & Test Suite Catalog

[![Test Suite](https://img.shields.io/badge/tests-273%20passed-brightgreen.svg)](tests/)
[![Suites](https://img.shields.io/badge/test%20suites-19%20passed-success.svg)](tests/)
[![Coverage](https://img.shields.io/badge/coverage-100%25%20core%20invariants-blue.svg)](tests/)
[![Clean Room](https://img.shields.io/badge/verification-clean--room%20verified-purple.svg)](tests/)

> **Open-Source Quality Assurance Guarantee**:  
> Every feature, mathematical formula, simulation gate, file format parser, and installer directive in ProLogic is backed by automated, reproducible verification tests. None of our tests contain vacuous tautologies or dummy mocks—every test runs against the live simulation engine, genuine Logicly sample circuits, or real OS deployment scripts.

---

## Quick Start: Running the Tests

To run the complete automated test suite locally on Windows, Linux, or macOS:

```bash
# 1. Install dependencies
npm ci

# 2. Compile TypeScript and execute all 273 test cases across 19 suites
npm test
```

You can also run the test runner directly:
```bash
node dist/tests/runner.js
```

---

## Executive Test Summary

| Metric | Value |
| :--- | :--- |
| **Total Test Suites** | **19 Suites** |
| **Total Automated Tests** | **273 Tests** |
| **Pass Rate** | **100% Passed (0 Failures, 0 Skipped)** |
| **Execution Time** | **< 3.5 seconds** (high-performance in-memory simulation) |
| **Simulation Mode** | Clean-room 3-Valued Logic Engine ($\{0, 1, \text{undefined}\}$) |
| **CAD Interoperability** | Logicly (`.logicly`, `.plgc`), Logisim (`.circ`), Digital (`.dig`), CircuitVerse (`.cv`), SimcirJS (`.simcir`) |
| **Mathematical Engine** | Bidirectional Boolean Math $\leftrightarrow$ Schematic Synthesizer & Simplifier |

---

## Comprehensive Test Suite Catalog

Below is the exhaustive index of all 19 test modules located in [`src/tests/`](../src/tests/):

### 1. 3-Valued Logic Operations (`operations.test.ts`)
*Tests: 9 | Target: `src/simulation/operations.ts`*
- **Buffer**: Verifies identity mapping of `true`, `false`, and `undefined` (high impedance / floating).
- **NOT Inversion**: Mathematical negation across all 3 logic states; `undefined` remains `undefined`.
- **AND Standard & 3-State**: Exhaustive binary truth table and ternary short-circuit rules (`false & undefined = false`, `true & undefined = undefined`).
- **OR Standard & 3-State**: Exhaustive binary truth table and ternary short-circuit rules (`true | undefined = true`, `false | undefined = undefined`).
- **NAND & NOR**: Multi-state composite gate semantics.
- **XOR Parity vs. Strict**: 2, 3, and 4-input parity calculation ($\sum \text{inputs} \pmod 2 \equiv 1$) versus strict mode ($\sum \text{inputs} \equiv 1$).
- **TriState & Bus Resolution**: High-impedance ($Z$) bus contention, pull-up/pull-down resolution, and collision handling.

### 2. Circuit Component Library (`circuits.test.ts`)
*Tests: 7 | Target: `src/simulation/circuits/`*
- **Logic Gates**: Dynamic input terminal scaling (2 to 8 inputs).
- **Control Sources**: Switch default states, push button momentary actuation, Constant High ($V_{CC}$), Constant Low ($GND$).
- **Output Monitors**: Light bulb on/off threshold, 4-bit Hexadecimal Digit Display with 7-segment decoder verification.
- **Oscillators & Clocks**: Frequency accumulation, pulse width modulation, and oscillation cycles.
- **Bus Networks**: Multi-driver resolution and variable width terminal handling.
- **Switch Reset Semantics**: Verification of `defaultState` restoration during circuit reset.

### 3. Simulation Engine Propagation & Feedback (`simulation.test.ts`)
*Tests: 8 | Target: `src/simulation/engine.ts`*
- **Half Adder**: Combinational propagation of Sum and Carry-out.
- **NOR SR Latch**: Cross-coupled cyclic feedback loop stability and non-volatile bit storage.
- **Floating Inputs**: Behavior under Pull-Down (`false`), Pull-Up (`true`), and Pull-None (`undefined`).
- **Dynamic Float Signal**: Real-time signal re-evaluation upon modifying `defaultFloatSignal`.
- **Circuit Reset**: Complete state clearing across complex sequential systems.
- **4-Bit JK Ripple Counter**: Asynchronous ripple counter powers up and resets cleanly to `0000`.
- **Counter + Hex Display**: End-to-end integration counting from `0` to `F` with reset restoration.

### 4. Logicly XML & Binary Parser Interoperability (`parser.test.ts`)
*Tests: 24 | Target: `src/simulation/parser.ts`, `src/simulation/serializer.ts`*
- **Authentic Sample Circuits**: Decompresses and parses authentic extracted Logicly sample circuits:
  - `data_id_65` (D-Latch)
  - `data_id_67` (4-Bit Ripple Counter with Hex Display)
  - `data_id_68` (1-Bit Full Adder)
- **Deflate Decompression**: Validates zlib raw deflate decompression of binary `.logicly` and `.plgc` files.
- **File Extensions**: Transparent loading of `.plgc`, `.logicly`, and `.xml`.
- **Integrated Circuit Templates**: Parsing and dynamic instantiation of `<custom>` subcircuit ICs.
- **Vendor Aliases**: Normalizes `bus@logic.ly`, `sr_flip_flop@logic.ly`, and PascalCase/snake_case variants.
- **Strict Format Preservation**: Ensures serialized XML omits the XML declaration (matching Logicly binary format exactly) and suppresses forbidden attributes (`@_inputs` on flip-flops and displays).
- **Wire Routing Waypoints**: Roundtrip serialization and restoration of intermediate wire waypoints (`@_points`).

### 5. Canvas Interaction & Circuit Restoration (`interaction.test.ts`)
*Tests: 14 | Target: `src/ui/canvas/`*
- **Engine Restoration**: Verifies zero wire loss when rebuilding simulation graph from document models.
- **Coordinate Transformation**: Sub-pixel floating-point forward and inverse affine transforms between screen and world coordinates.
- **Viewport Bounds**: Center stability, mathematical clamping, and zoom-to-fit framing.
- **Wire Geometry**: Bezier spline curvature calculation and closest segment hit-testing.
- **Orthogonal Wire Routing**: 90-degree Manhattan routing with automated corner waypoints.
- **Input Device Normalization**: Mouse wheel force curves, trackpad pinch-to-zoom scaling, and drag panning.

### 6. Undo/Redo & History Engine (`undoredo.test.ts`)
*Tests: 6 | Target: `src/ui/undoRedo.ts`*
- **Transactional History**: Multi-step rollback and rollforward of component insertions, wire additions, and deletions.
- **Branching History**: Proper truncation of future states when new operations occur post-undo.
- **Wire Graph Invariants**: Complete restoration of dangling connection endpoints upon undoing wire deletions.
- **Batch Grouping**: Atomic composite transactions for multi-component manipulations.

### 7. Settings & Configuration Engine (`settings.test.ts`)
*Tests: 3 | Target: `src/ui/settings.ts`*
- **Persistence**: LocalStorage serialization of dark/light theme, grid size, and snap-to-grid toggles.
- **Engine Parameter Sync**: Instant propagation of tick frequency, maximum iteration limits, and wire style to the live simulation engine.
- **Floating Input Policies**: System-wide switching between pull-down (0), pull-up (1), and high-Z (X).

### 8. Multi-Format Export Pipeline (`export.test.ts`)
*Tests: 10 | Target: `src/ui/export/`*
- **Vector SVG**: Scalable vector graphics generation with embedded CSS styling and symbol defs.
- **High-DPI PNG**: Offscreen canvas rasterization at 1x, 2x, and 4x retina resolutions with transparent background options.
- **Compressed Binary**: Bit-level deflation of `.logicly` and `.plgc` archives.
- **Truth Table Formats**: Serialization of truth tables to GitHub Flavored Markdown, RFC 4180 CSV, LaTeX `tabular`, ASCII, and HTML.
- **Bill of Materials (BOM)**: Automated parts list generation detailing gate counts, IC usage, and I/O terminal counts.

### 9. Document Lifecycle & File Management (`documentLifecycle.test.ts`)
*Tests: 8 | Target: `src/ui/documentLifecycle.ts`*
- **Dirty State Tracking**: Granular change detection to flag unsaved edits in window title bar.
- **Unsaved Changes Guard**: IPC prompts warning users before destructive document replaces.
- **Multi-Tab Isolation**: Independent simulation contexts preventing signal leakage across document tabs.
- **Autosave Recovery**: Local emergency recovery cache for crash resilience.

### 10. Native Shell Integration & Electron IPC (`shellIntegration.test.ts`)
*Tests: 8 | Target: `src/electron/`*
- **File Dialogs**: Native OS open and save dialog configurations with multi-extension filters.
- **IPC Contract Validation**: Type-safe channel schemas for simulation step, file I/O, and dialog requests.
- **CLI Ingestion**: Opening `.plgc` and `.logicly` files passed as command-line arguments on startup.
- **Window State Retention**: Restoring position, dimensions, and maximized state across OS restarts.

### 11. Universal Multi-EDA CAD Importer (`universalImporter.test.ts`)
*Tests: 17 | Target: `src/importers/`*
- **Logisim (`.circ`)**: Converts Logisim XML circuit schemas, splitters, probes, and subcircuits into ProLogic primitives.
- **Digital (`.dig`)**: Parses HNeemann Digital XML netlists and translates tunnel tags into explicit wires.
- **CircuitVerse (`.cv`, `.cdd`)**: Converts CircuitVerse JSON documents, decoders, multiplexers, and 7-segment displays.
- **SimcirJS (`.simcir`)**: Imports web-based Simcir circuit layouts with coordinate scale mapping.
- **Vendor Primitives**: Automated synthesis of fallback placeholder subcircuits for non-standard foreign gates.

### 12. Text Annotations & Schematic Labels (`label.test.ts`)
*Tests: 10 | Target: `src/simulation/circuits/labels.ts`*
- **Multi-Line Text**: Wrapping, line break preservation, and bounding box computation.
- **Typography**: Font family, font size, and color serialization within circuit documents.
- **Hit-Testing**: Precise mouse bounding box selection for canvas drag and edit operations.

### 13. Tier 1 QA Verification & Regression Guard (`qaAuditVerification.test.ts`)
*Tests: 12 | Target: `src/tests/`*
- **XOR/XNOR Exhaustive Tables**: Bit-for-bit truth table verification across 2, 3, and 4-input arities in both Parity and Strict modes.
- **3-Valued Ternary Truth Tables**: Validation of floating-pin propagation across combinational gates.
- **Subcircuit IC Verification**: Direct testing of built-in D Flip-Flop, JK Flip-Flop, T Flip-Flop, and SR Flip-Flop IC packages.

### 14. Truth Table & Boolean Expression Analysis (`analysis.test.ts`)
*Tests: 29 | Target: `src/simulation/analysis/`*
- **Unconnected Input Pins**: Scans circuit graph to flag gates with floating inputs susceptible to noise.
- **Floating Wire Segments**: Identifies dangling wires connected to zero or only one terminal.
- **Tri-State Bus Contention**: Flags electrical short-circuits where multiple active drivers simultaneously drive opposite boolean states on a shared bus wire.
- **Fan-Out Limits**: Warns when gate outputs exceed recommended driving limits.

### 15. UI Analysis & Workbench Integration (`uiAnalysisIntegration.test.ts`)
*Tests: 14 | Target: `src/ui/app.ts`*
- **Truth Table Modal**: Automated opening, DOM table rendering, column labeling, and keyboard shortcut binding (`Ctrl+Shift+T`).
- **Boolean Math Modal**: Formula text area input, parsing feedback, and bidirectional netlist generation (`Ctrl+Shift+M`).
- **Interactive Highlighting**: Synchronizing truth table row clicks with live canvas switch states.

### 16. Truth Table Generation & Selection Scope (`truthTable.test.ts`)
*Tests: 25 | Target: `src/simulation/analysis/truthTable.ts`*
- **Elementary Gates**: 1-input Buffer/NOT, 2/3/4-input AND/OR/XOR/NAND/NOR/XNOR.
- **Full Adder**: Exhaustive 8-row verification of $A + B + C_{in} = (Sum, C_{out})$.
- **2-to-4 Decoder**: Active-high enable with one-hot outputs.
- **Hex Display**: Decomposes 4-bit hexadecimal inputs into separate bit columns.
- **Ternary Simulation**: Full $3^N$ state tables with `includeFloating: true`.
- **Combinatorial Scale**: 8-variable parity tree computing all 256 rows accurately.
- **Feedback Latch**: Quiescence simulation of cross-coupled NOR latches without infinite loop timeouts.
- **Safety Limits**: Strict exception throwing when input count exceeds `maxInputVariables`.
- **Selection-Aware Sub-Network Evaluation**: Evaluates isolated subcircuits by treating incoming inter-circuit connections as boundary inputs, without mutating or losing engine wires.
- **Multi-Format Serialization**: Verified output for Markdown, CSV, LaTeX, ASCII, and HTML.

### 17. Bidirectional Boolean Expression & Omni-Parser Engine (`booleanExpression.test.ts`)
*Tests: 35 | Target: `src/simulation/analysis/booleanExpression.ts`*
- **Lexing**: Math symbols (`*`, `+`, `'`), engineering (`&`, `|`, `!`), discrete logic (`∧`, `∨`, `¬`), Unicode (`⊕`, `⊙`, `≡`).
- **Juxtaposition**: Implicit multiplication (`AB` $\to$ `A AND B`, `A(B + C)`).
- **Precedence Hierarchy**: Strict `NOT` > `AND`/`NAND` > `XOR`/`XNOR` > `OR`/`NOR`.
- **Multi-Equation Systems**: Semicolon-delimited systems (`Y = A + B; Cout = A * B`).
- **Omni-Parser / Universal Ingestion**: Accepts all 4 human-readable syntaxes interchangeably without mode switching:
  - Engineering (`A * B + C`, `A'`, `A ^ B`)
  - C Bitwise (`A & B | C`, `~A`, `A ^ B`)
  - Lexical English (`A AND B OR C`, `NOT A`, `A XOR B`)
  - Prefix Functional (`AND(A, B)`, `OR(A, B)`, `NOT(A)`, `XOR(A, B)`)
- **Gradual Math Notes on Gates**: Automatically places progressive `LabelCircuit` step-by-step formula annotations on synthesized schematic gates.
- **Selection-Aware Reverse Extractor**: Traces selected sub-graphs, treating external incoming connections as boundary inputs.
- **Algebraic Simplifier**: Multi-pass reduction applying Idempotence, Complement, Dominance, Identity, Double Negation, Absorption, Elimination / Redundancy, and XOR Cancellation.
- **Full Roundtrip**: Formula $\to$ Netlist Schematic $\to$ Extracted Formula $\to$ Identical Truth Table.

### 18. Inno Setup & Windows Security Architecture (`installerSecurity.test.ts`)
*Tests: 13 | Target: `scripts/installer.iss`, `scripts/*.ps1`, `docs/SECURITY_AND_INSTALLER.md`*
- **Inno Setup Integrity**: Unique GUID `MyAppId`, metadata alignment with `package.json`.
- **Hardened 64-Bit Architecture**: Strict `ArchitecturesAllowed=x64compatible` and `PrivilegesRequired=lowest` with non-heuristic direct installation to `{autopf}`.
- **PE VersionInfo Directives**: Complete specification of product name, description, company, copyright, and version.
- **13 CAD File Associations**: Dynamic registry association via `Root: HKA`.
- **Clean Uninstallation**: Complete directory removal without leaving orphan files.
- **PowerShell Pipelines**: Code signing script with SHA256 and RFC 3161 timestamps, development self-signed certificate generation with elevation checks.
- **Security Whitepaper**: Validated documentation for Microsoft Defender dropper heuristics and Smart App Control reputation.

### 19. Tier 2 Lead QA Audit & Adversarial Verification (`leadQaAudit.test.ts`)
*Tests: 21 | Target: `src/tests/leadQaAudit.test.ts`*
- **Deep Nesting**: Synthesizes and exhaustively simulates `((((A + B) * C) ^ D) + E)'` across all 32 combinations against mathematical ground truth.
- **Chained Inverters**: Unwinds `!(!(!(!(!(A)))))` $\to$ `!A` and $A'''' \to A$.
- **Adversarial Syntax Errors**: Validates descriptive syntax error messages (never silent failure or crash) on:
  - Empty strings and whitespace
  - Unbalanced parentheses (`((A + B)`, `)A + B(`, `(`, `[`)
  - Trailing and leading operators (`A +`, `* A`, `A NAND`)
  - Illegal characters (`@`, `$`, `#`, `%`, `?`, `\`)
  - Malformed equations (`= A + B`, `Y = = C`, `A = B = C`, `123 = A + B`)
- **Adversarial Prefix Notation Handling**:
  - Empty argument validation: `AND()`, `OR()`, `NOT()` throw `requires at least one argument`.
  - Trailing comma validation: `OR(A,)`, `AND(A, B,)` throw syntax errors.
  - Strict unary NOT validation: `NOT(A, B)` throws `requires exactly 1 argument`.
  - Single-argument simplification: `AND(A)` $\to$ `A`, `OR(B)` $\to$ `B`.
  - Deeply nested functional calls: `OR(AND(XOR(NOT(A), B), C), NAND(D, E))` simulation.
- **Omni-Parser Mixed Syntaxes Ingestion**:
  - Seamlessly ingests expressions mixing prefix, C bitwise, and engineering notation in a single formula (`Y = OR(A & B, C) + NOT(~D ^ E) * XOR(F, G)`).
  - Formats identical AST across all 4 human-readable syntaxes.
- **Advanced Algebraic Reductions**:
  - Elimination / Redundancy Law 1: $A + A'B \to A + B$
  - Elimination / Redundancy Law 2: $A \cdot (A' + B) \to A \cdot B$
  - Multi-term Elimination: $A + A'BC \to A + BC$
  - Inverted Constant Propagation: $!0 \to 1$, $!1 \to 0$, $A \cdot !1 \to 0$, $A + !0 \to 1$
  - Annihilation: $(A + 0) \cdot (B + 1) \cdot 1 \to A$
- **Large Boundary Truth Tables**:
  - Safety Guard: $N=11$ inputs (> 10) cleanly throws safety exception.
  - Scale: $N=10$ inputs generates and validates all 1024 rows of a 10-bit parity tree.
- **Circular Latch State Preservation**: Verifies latch state persistence and engine quiescence under floating / undefined pins without oscillation.
- **Selection-Aware Analysis Isolation**: Isolates subcircuit boundaries without mutating or severing outer circuit wires.
- **Gradual Math Notes on Gates**: Verifies placement and formatting of progressive textbook formula notes on synthesized gates.

---

## Continuous Integration (CI)

All 273 tests run on every pull request and push to `main` via GitHub Actions across **Windows** and **Ubuntu Linux** runner environments using Node.js 20 and 22.

See workflow definition at [`.github/workflows/ci.yml`](../.github/workflows/ci.yml).

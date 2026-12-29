import * as fs from 'fs';
import * as path from 'path';
import { TestSuite, assert, assertEqual } from './runner';
import { SimulationEngine } from '../simulation/engine';
import { SwitchCircuit } from '../simulation/circuits/controls';
import { ANDGateCircuit, ORGateCircuit, NOTGateCircuit } from '../simulation/circuits/gates';
import { LightBulbCircuit } from '../simulation/circuits/outputs';
import { LabelCircuit } from '../simulation/circuits/annotation';
import {
  generateTruthTable,
  analyzeCircuitIO,
  synthesizeCircuitFromExpression,
  getLabelRenderWidth,
  extractBooleanExpression,
  formatBooleanAST,
  parseBooleanExpression
} from '../simulation/analysis';

export function runUIAnalysisIntegrationTests(): boolean {
  const suite = new TestSuite('UI Analysis & Workbench Integration Tests');

  suite.test('index.html contains all Truth Table dialog elements and toolbar hooks', () => {
    const htmlPath = path.resolve(__dirname, '../../src/ui/index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');

    // Toolbar & Command bar buttons (Clean Ribbon: Truth Table and Math Logic only)
    assert(html.includes('id="btn-truth-table"'), 'btn-truth-table must exist in command bar');
    assert(html.includes('id="btn-math-logic"'), 'btn-math-logic must exist in command bar');
    assert(!html.includes('id="btn-logic-formula"'), 'btn-logic-formula must NOT be on main ribbon (only inside Truth Table)');

    // Experience mode toggle removed from Settings (Permanently simple mode)
    assert(!html.includes('id="btn-ui-mode-simple"'), 'btn-ui-mode-simple must be removed from Settings');
    assert(!html.includes('id="btn-ui-mode-pro"'), 'btn-ui-mode-pro must be removed from Settings');

    // Overflow menu items removed (clean single-entrypoint UI)
    assert(!html.includes('id="menu-truth-table"'), 'menu-truth-table must be removed from overflow menu');
    assert(!html.includes('id="menu-logic-formula"'), 'menu-logic-formula must be removed from overflow menu');
    assert(!html.includes('id="menu-math-logic"'), 'menu-math-logic must be removed from overflow menu');

    // Truth Table Modal & Toolbar Hooks
    assert(html.includes('id="modal-truth-table"'), 'modal-truth-table must exist');
    assert(html.includes('id="btn-tt-open-formula"'), 'btn-tt-open-formula button must exist in truth table toolbar');
    assert(html.includes('id="btn-truth-table-close"'), 'btn-truth-table-close must exist');
    assert(html.includes('id="btn-tt-refresh"'), 'btn-tt-refresh must exist');
    assert(html.includes('id="btn-tt-scope"'), 'btn-tt-scope must exist for selection-aware analysis');
    assert(html.includes('id="btn-tt-copy-md"'), 'btn-tt-copy-md must exist');
    assert(html.includes('id="btn-tt-copy-csv"'), 'btn-tt-copy-csv must exist');
    assert(html.includes('id="btn-tt-copy-latex"'), 'btn-tt-copy-latex must exist');
    assert(html.includes('id="tt-empty-state"'), 'tt-empty-state must exist');
    assert(html.includes('id="tt-table-container"'), 'tt-table-container must exist');
    assert(html.includes('id="tt-status-bar"'), 'tt-status-bar must exist');
    assert(html.includes('id="btn-tt-done"'), 'btn-tt-done must exist');

    // Circuit Logic Formula Modal (Dedicated & Clean-Variable Viewer)
    assert(html.includes('id="modal-logic-formula"'), 'modal-logic-formula must exist');
    assert(html.includes('id="btn-formula-modal-close"'), 'btn-formula-modal-close must exist');
    assert(html.includes('id="btn-formula-refresh"'), 'btn-formula-refresh must exist');
    assert(html.includes('id="btn-formula-scope"'), 'btn-formula-scope must exist');
    assert(html.includes('id="formula-syntax-select"'), 'formula-syntax-select dropdown must exist');
    assert(html.includes('id="btn-formula-copy-main"'), 'btn-formula-copy-main button must exist');
    assert(html.includes('id="formula-viewer-content"'), 'formula-viewer-content container must exist');
  });

  suite.test('index.html contains all Boolean Mathematics Workbench dialog elements (Streamlined)', () => {
    const htmlPath = path.resolve(__dirname, '../../src/ui/index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');

    // Boolean Math Modal - Streamlined Student-First Dialog (Input-Only, Short Example)
    assert(html.includes('id="modal-boolean-math"'), 'modal-boolean-math must exist');
    assert(html.includes('id="btn-math-modal-close"'), 'btn-math-modal-close must exist');

    // Streamlined Forward Synthesis Section without redundant syntax selector
    assert(html.includes('id="math-section-forward"'), 'math-section-forward must exist');
    assert(html.includes('id="math-formula-input"'), 'math-formula-input must exist');
    assert(html.includes("placeholder=\"e.g. Y = A * B + C'\""), 'Short concise example in placeholder');
    assert(html.includes('id="math-validation-indicator"'), 'math-validation-indicator must exist');
    assert(html.includes('id="math-educational-hint"'), 'math-educational-hint must exist');
    assert(html.includes('id="math-opt-annotate-gates"'), 'math-opt-annotate-gates checkbox must exist');
    assert(html.includes('id="btn-math-insert"'), 'btn-math-insert must exist');
    assert(html.includes('id="btn-math-replace"'), 'btn-math-replace must exist');
    assert(html.includes('id="btn-math-cancel"'), 'btn-math-cancel must exist');
  });

  suite.test('main.css contains comprehensive styling for truth tables and math workbench without obsolete modes', () => {
    const cssPath = path.resolve(__dirname, '../../src/ui/styles/main.css');
    const css = fs.readFileSync(cssPath, 'utf8');

    assert(!css.includes('.settings-experience-section'), 'settings-experience-section must be cleanly removed');
    assert(!css.includes('body[data-ui-mode="simple"] .pro-only'), 'pro-only hiding rule must be cleanly removed');
    assert(css.includes('.tt-scope-btn'), 'tt-scope-btn style must exist');
    assert(css.includes('.math-scope-btn'), 'math-scope-btn style must exist');
    assert(css.includes('.truth-table-modal-dialog'), 'truth-table-modal-dialog style must exist');
    assert(css.includes('.boolean-math-modal-dialog'), 'boolean-math-modal-dialog style must exist');
    assert(css.includes('.prologic-truth-table'), 'prologic-truth-table style must exist');
    assert(css.includes('.active-truth-row'), 'active-truth-row style must exist');
    assert(css.includes('.active-row-indicator'), 'active-row-indicator style must exist');
    assert(css.includes('.input-header'), 'input-header style must exist');
    assert(css.includes('.output-header'), 'output-header style must exist');
    assert(css.includes('.math-formula-textarea'), 'math-formula-textarea style must exist');
    assert(css.includes('.math-chip'), 'math-chip style must exist');
    assert(css.includes('.math-extracted-card'), 'math-extracted-card style must exist');
  });

  suite.test('app.ts wires shortcuts Ctrl+Shift+T, Ctrl+Shift+M, and Ctrl+Shift+F cleanly', () => {
    const appPath = path.resolve(__dirname, '../../src/ui/app.ts');
    const app = fs.readFileSync(appPath, 'utf8');

    assert(app.includes('openTruthTableModal()'), 'openTruthTableModal must be implemented');
    assert(app.includes('openBooleanMathModal()'), 'openBooleanMathModal must be implemented');
    assert(app.includes('openLogicFormulaModal()'), 'openLogicFormulaModal must be implemented');
    assert(app.includes("e.shiftKey && (e.key === 't' || e.key === 'T')"), 'Ctrl+Shift+T must be wired');
    assert(app.includes("e.shiftKey && (e.key === 'm' || e.key === 'M')"), 'Ctrl+Shift+M must be wired');
    assert(app.includes("e.shiftKey && (e.key === 'f' || e.key === 'F')"), 'Ctrl+Shift+F must be wired');
    assert(app.includes('!e.shiftKey && (e.key === \'t\' || e.key === \'T\')'), 'Ctrl+T theme toggle must guard against Shift');
  });

  suite.test('Truth Table live row highlighting accurately maps active canvas switch values', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(true);
    swA.label = 'A';
    const swB = new SwitchCircuit(false);
    swB.label = 'B';
    const andGate = new ANDGateCircuit(2);
    const bulb = new LightBulbCircuit();
    bulb.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(andGate);
    engine.registerCircuit(bulb);

    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, bulb, 0);
    engine.propagateAll();

    const io = analyzeCircuitIO(engine);
    const table = generateTruthTable(engine);

    assertEqual(table.rowCount, 4);

    // Live state: A=true (1), B=false (0) -> row where A=1, B=0
    const liveVals = [swA.state, swB.state];
    let matchedRowIndex = -1;
    table.rows.forEach((row, idx) => {
      if (row.inputValues.every((val, i) => val === liveVals[i])) {
        matchedRowIndex = idx;
      }
    });

    assertEqual(matchedRowIndex, 2, 'Row index 2 (1, 0) matches canvas state');
    assertEqual(table.rows[matchedRowIndex].outputValues[0], false, 'Output is 0 for inputs (1, 0)');

    // Now toggle B to true (1) -> active row should now be (1, 1) -> output 1
    swB.state = true;
    swB.setOutputAt(0, true);
    engine.propagateAll();

    const liveVals2 = [swA.state, swB.state];
    let matchedRowIndex2 = -1;
    table.rows.forEach((row, idx) => {
      if (row.inputValues.every((val, i) => val === liveVals2[i])) {
        matchedRowIndex2 = idx;
      }
    });

    assertEqual(matchedRowIndex2, 3, 'Row index 3 (1, 1) matches new canvas state');
    assertEqual(table.rows[matchedRowIndex2].outputValues[0], true, 'Output is 1 for inputs (1, 1)');
  });

  suite.test('Boolean Math synthesis and extraction roundtrip on live simulation engine', () => {
    const engine = new SimulationEngine();
    const expression = "Sum = A ^ B; Carry = A * B";

    const result = synthesizeCircuitFromExpression(expression, { engine });
    assertEqual(result.components.length >= 4, true, 'Synthesized switches, gates, and bulbs');
    assertEqual(result.outputMap.has('Sum'), true, 'Output bulb Sum exists');
    assertEqual(result.outputMap.has('Carry'), true, 'Output bulb Carry exists');

    // Extract back
    const extracted = extractBooleanExpression(engine);
    assertEqual(extracted.expressions.length, 2, 'Extracted 2 outputs');

    const sumExpr = extracted.expressions.find(e => e.target === 'Sum');
    const carryExpr = extracted.expressions.find(e => e.target === 'Carry');

    assert(!!sumExpr, 'Sum expression extracted');
    assert(!!carryExpr, 'Carry expression extracted');
    assert(sumExpr!.engineering.includes('^'), 'Sum uses XOR');
    assert(carryExpr!.engineering.includes('*'), 'Carry uses AND');
  });

  suite.test('4-Syntax formatting and omni-parser functional prefix parsing', () => {
    // 1. Omni-parser handles Prefix Functional notation
    const prefixExpr = "Y = OR(A, AND(B, C))";
    const parsedPrefix = parseBooleanExpression(prefixExpr);
    assertEqual(parsedPrefix.length, 1);
    assertEqual(parsedPrefix[0].ast.type, 'or');

    // 2. Omni-parser handles Lexical English notation
    const lexicalExpr = "Y = A OR (B AND C)";
    const parsedLexical = parseBooleanExpression(lexicalExpr);
    assertEqual(parsedLexical.length, 1);
    assertEqual(parsedLexical[0].ast.type, 'or');

    // 3. Omni-parser handles C Bitwise notation
    const cExpr = "Y = A | (B & C)";
    const parsedC = parseBooleanExpression(cExpr);
    assertEqual(parsedC.length, 1);
    assertEqual(parsedC[0].ast.type, 'or');

    // 4. Format same AST across all 4 human syntaxes
    const ast = parsedPrefix[0].ast;
    const engStr = formatBooleanAST(ast, 'engineering');
    const cStr = formatBooleanAST(ast, 'c_bitwise');
    const lexStr = formatBooleanAST(ast, 'lexical_english');
    const preStr = formatBooleanAST(ast, 'prefix');

    assert(engStr.includes('+') && engStr.includes('*'), 'Engineering format uses + and *');
    assert(cStr.includes('|') && cStr.includes('&'), 'C bitwise format uses | and &');
    assert(lexStr.includes('OR') && lexStr.includes('AND'), 'Lexical format uses OR and AND');
    assertEqual(preStr, 'OR(A, AND(B, C))', 'Prefix functional matches OR(A, AND(B, C))');
  });

  suite.test('Gradual textbook math notes annotation on synthesized gates', () => {
    const engine = new SimulationEngine();
    // Synthesize with gate annotations enabled (default true)
    const resultAnnotated = synthesizeCircuitFromExpression("Y = (A + B) * C", {
      engine,
      annotateGateFormulas: true,
      syntaxNotation: 'engineering'
    });

    const labels = resultAnnotated.components.filter(c => c.circuit instanceof LabelCircuit);
    assert(labels.length >= 2, `Expected at least 2 gate labels for OR and AND, found ${labels.length}`);

    // Verify label texts contain sub-formulas
    const labelTexts = labels.map(l => (l.circuit as LabelCircuit).text);
    assert(labelTexts.some(t => t.includes('A + B')), 'Label for OR gate contains (A + B)');

    // Synthesize with gate annotations disabled
    const engine2 = new SimulationEngine();
    const resultUnannotated = synthesizeCircuitFromExpression("Y = (A + B) * C", {
      engine: engine2,
      annotateGateFormulas: false
    });
    const labels2 = resultUnannotated.components.filter(c => c.circuit instanceof LabelCircuit);
    assertEqual(labels2.length, 0, 'No gate labels created when annotateGateFormulas is false');
  });

  suite.test('Selection-aware analysis for Truth Table sub-network', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false);
    const swB = new SwitchCircuit(false);
    const swC = new SwitchCircuit(false);
    const andGate = new ANDGateCircuit(2);
    const orGate = new ORGateCircuit(2);
    const bulb1 = new LightBulbCircuit();
    const bulb2 = new LightBulbCircuit();

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(swC);
    engine.registerCircuit(andGate);
    engine.registerCircuit(orGate);
    engine.registerCircuit(bulb1);
    engine.registerCircuit(bulb2);

    // Circuit 1: swA & swB -> andGate -> bulb1
    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, bulb1, 0);

    // Circuit 2: swC -> orGate -> bulb2
    engine.connect(swC, 0, orGate, 0);
    engine.connect(orGate, 0, bulb2, 0);

    engine.propagateAll();

    // 1. Entire workspace: 3 inputs, 2 outputs
    const allTable = generateTruthTable(engine);
    assertEqual(allTable.inputs.length, 3, 'All table has 3 inputs');
    assertEqual(allTable.outputs.length, 2, 'All table has 2 outputs');

    // 2. Selection-aware subnetwork: only swA, swB, andGate, bulb1
    const selectedSub = [swA, swB, andGate, bulb1];
    const subTable = generateTruthTable(engine, { selectedCircuits: selectedSub });
    assertEqual(subTable.inputs.length, 2, 'Selected subnetwork has only 2 inputs (A, B)');
    assertEqual(subTable.outputs.length, 1, 'Selected subnetwork has only 1 output (bulb1)');
    assertEqual(subTable.rowCount, 4, '2 inputs produce 4 rows');
  });

  suite.test('Selection-aware analysis for Boolean Math formula extraction', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false);
    swA.label = 'A';
    const swB = new SwitchCircuit(false);
    swB.label = 'B';
    const swC = new SwitchCircuit(false);
    swC.label = 'C';

    const andGate = new ANDGateCircuit(2);
    const orGate = new ORGateCircuit(2);
    const bulb1 = new LightBulbCircuit();
    bulb1.label = 'Y1';
    const bulb2 = new LightBulbCircuit();
    bulb2.label = 'Y2';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(swC);
    engine.registerCircuit(andGate);
    engine.registerCircuit(orGate);
    engine.registerCircuit(bulb1);
    engine.registerCircuit(bulb2);

    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, bulb1, 0);

    engine.connect(swC, 0, orGate, 0);
    engine.connect(orGate, 0, bulb2, 0);

    engine.propagateAll();

    // Trace only selected sub-network: [swA, swB, andGate, bulb1]
    const extractedSub = extractBooleanExpression(engine, {
      selectedCircuits: [swA, swB, andGate, bulb1]
    });
    assertEqual(extractedSub.expressions.length, 1, 'Extracted only selected output Y1');
    assertEqual(extractedSub.expressions[0].target, 'Y1');
    assert(extractedSub.expressions[0].engineering.includes('*'), 'Y1 is AND expression');
  });

  suite.test('Permanently streamlined Simple Mode experience (Toggle removed from Settings & codebase)', () => {
    const htmlPath = path.resolve(__dirname, '../../src/ui/index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');
    const cssPath = path.resolve(__dirname, '../../src/ui/styles/main.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const appPath = path.resolve(__dirname, '../../src/ui/app.ts');
    const app = fs.readFileSync(appPath, 'utf8');

    // 1. Mode switcher cards removed from Settings Modal
    assert(!html.includes('id="btn-ui-mode-simple"'), 'btn-ui-mode-simple must not exist in Settings');
    assert(!html.includes('id="btn-ui-mode-pro"'), 'btn-ui-mode-pro must not exist in Settings');
    assert(!html.includes('class="settings-experience-section"'), 'settings-experience-section must not exist');

    // 2. Pro-only elements cleanly removed from DOM, replace canvas restored
    assert(!html.includes('id="tt-include-floating"'), 'tt-include-floating removed for simple educational clarity');
    assert(!html.includes('id="btn-tt-copy-ascii"'), 'btn-tt-copy-ascii removed');
    assert(html.includes('id="btn-math-replace"'), 'btn-math-replace added back for canvas replacement');

    // 3. Obsolete CSS rules cleanly removed
    assert(!css.includes('.settings-experience-section'), 'settings-experience-section CSS removed');
    assert(!css.includes('body[data-ui-mode="simple"] .pro-only'), 'pro-only hiding rule removed');

    // 4. app.ts code behind UI mode removed
    assert(!app.includes('setupUIModeToggle'), 'setupUIModeToggle cleanly removed');
    assert(!app.includes('setUIMode('), 'setUIMode cleanly removed');
  });

  suite.test('Synthesizer uses barycentric DAG layout without collinear wire overlaps or gate collisions', () => {
    const engine = new SimulationEngine();
    // Complex multi-gate expression with multiple stages
    const expr = "Z = !(!(A ^ B) & (C | !(A & D))) ^ !(!(A ^ !C) | !(B ^ D))";
    const result = synthesizeCircuitFromExpression(expr, {
      engine,
      startX: 100,
      startY: 100,
      stageSpacingX: 140,
      gateSpacingY: 75,
      annotateGateFormulas: true
    });

    const switches = result.components.filter(c => c.circuit instanceof SwitchCircuit);
    assertEqual(switches.length, 4, '4 inputs A, B, C, D');

    // Verify switches have minimum vertical pitch of at least 70px
    for (let i = 1; i < switches.length; i++) {
      const diffY = switches[i].y - switches[i - 1].y;
      assert(diffY >= 70, `Switches must have vertical pitch >= 70px, got ${diffY}`);
    }

    // Verify all components have distinct coordinates within each stage
    const stageGroups = new Map<number, typeof result.components>();
    for (const comp of result.components) {
      if (comp.circuit instanceof LabelCircuit) continue; // skip label check here
      const x = comp.x;
      if (!stageGroups.has(x)) stageGroups.set(x, []);
      stageGroups.get(x)!.push(comp);
    }

    for (const [x, comps] of stageGroups.entries()) {
      comps.sort((a, b) => a.y - b.y);
      for (let i = 1; i < comps.length; i++) {
        const gap = comps[i].y - comps[i - 1].y;
        assert(gap >= 65, `Gates at x=${x} must have vertical separation >= 65px to avoid collisions, got ${gap}`);
      }
    }

    // Verify all math notes are strictly centered underneath (switches at y + 42, gates & bulbs at y + 44)
    const labels = result.components.filter(c => c.circuit instanceof LabelCircuit);
    assert(labels.length >= 6, `Expected at least 6 math note labels, got ${labels.length}`);
    for (const lbl of labels) {
      // Find the component directly above this label
      const parent = result.components.find(
        c => {
          if (c.circuit instanceof LabelCircuit) return false;
          const compW = c.circuit instanceof SwitchCircuit ? 60 : (c.circuit instanceof LightBulbCircuit ? 50 : 60);
          const compCenter = c.x + compW / 2;
          const labelW = getLabelRenderWidth((lbl.circuit as LabelCircuit).text, 12);
          const labelCenter = lbl.x + labelW / 2;
          const isCentered = Math.abs(compCenter - labelCenter) <= 2;
          const isUnder = Math.abs(lbl.y - (c.y + (c.circuit instanceof SwitchCircuit ? 42 : 44))) <= 2;
          return isCentered && isUnder;
        }
      );
      assert(!!parent, `Label at (${lbl.x}, ${lbl.y}) must be strictly centered under its component`);
    }

    // Verify simulation propagation works properly on synthesized network
    engine.propagateAll();
    const bulb = result.components.find(c => c.circuit instanceof LightBulbCircuit);
    assert(!!bulb, 'Output bulb exists');
  });

  suite.test('4-Syntax Human-Readable Dropdown & Interactive UI Wiring', () => {
    const htmlPath = path.resolve(__dirname, '../../src/ui/index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');
    const appPath = path.resolve(__dirname, '../../src/ui/app.ts');
    const app = fs.readFileSync(appPath, 'utf8');

    // 1. Dropdown exists with all supported syntaxes in dedicated Logic Formula modal
    assert(html.includes('id="formula-syntax-select"'), 'formula-syntax-select dropdown exists in logic formula modal');
    assert(html.includes('value="engineering" selected'), 'Engineering is default selected syntax');
    assert(html.includes('value="c_bitwise"'), 'C Bitwise option exists');
    assert(html.includes('value="lexical_english"'), 'Lexical English option exists');
    assert(html.includes('value="prefix"'), 'Prefix functional option exists');

    // 2. Syntax select change listener updates formula viewer
    assert(app.includes("syntaxSelect?.addEventListener('change'"), 'Syntax dropdown change listener wired');
    assert(app.includes('this.renderFormulaViewerContent()'), 'Triggers formula view render update on syntax change');

    // 3. Omni-Parser accepts input regardless of dropdown state
    const formulas = [
      'A + B * C',           // engineering
      'A | B & C',           // c_bitwise
      'A OR B AND C',        // lexical_english
      'OR(A, AND(B, C))',    // prefix
      'A & B + NOT(C)'       // mixed
    ];
    for (const f of formulas) {
      const parsed = parseBooleanExpression(f);
      assertEqual(parsed.length, 1, `Omni-parser must parse "${f}"`);
      assertEqual(parsed[0].ast.type, 'or');
    }
  });

  suite.test('Math Logic Importer provides both Insert and Replace Entire Canvas with automatic fitView', () => {
    const htmlPath = path.resolve(__dirname, '../../src/ui/index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');
    const appPath = path.resolve(__dirname, '../../src/ui/app.ts');
    const app = fs.readFileSync(appPath, 'utf8');

    // 1. Buttons exist in DOM
    assert(html.includes('id="btn-math-replace"'), 'btn-math-replace button must exist');
    assert(html.includes('id="btn-math-insert"'), 'btn-math-insert button must exist');
    assert(html.includes('Replace Entire Canvas'), 'Button label is Replace Entire Canvas');

    // 2. Wired in app.ts with calibrated compact spacing
    assert(app.includes("replaceBtn?.addEventListener('click'"), 'replaceBtn event listener wired');
    assert(app.includes("insertBtn?.addEventListener('click'"), 'insertBtn event listener wired');
    assert(app.includes('stageSpacingX: 140'), 'stageSpacingX configured to 140 for compact separation');
    assert(app.includes('gateSpacingY: 75'), 'gateSpacingY configured to 75 for compact separation');

    // 3. Automatic fitView called on imported components
    assert(app.includes('this.fitView(importedUids)'), 'fitView automatically called with importedUids');
  });

  return suite.report();
}

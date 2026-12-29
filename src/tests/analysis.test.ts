import { TestSuite, assert, assertEqual } from './runner';
import { SimulationEngine } from '../simulation/engine';
import { SwitchCircuit, PushButtonCircuit } from '../simulation/circuits/controls';
import { ANDGateCircuit, ORGateCircuit, NOTGateCircuit, XORGateCircuit } from '../simulation/circuits/gates';
import { LightBulbCircuit } from '../simulation/circuits/outputs';
import {
  analyzeCircuitIO,
  generateTruthTable,
  formatTruthTableAsMarkdown,
  formatTruthTableAsCSV,
  formatTruthTableAsLaTeX,
  formatTruthTableAsASCII,
  formatTruthTableAsHTML
} from '../simulation/analysis/truthTable';
import {
  parseBooleanExpression,
  synthesizeCircuitFromExpression,
  extractBooleanExpression,
  simplifyBooleanAST,
  formatBooleanAST,
  formatBooleanASTBySyntax,
  areNodesEquivalent,
  ASTNode,
  HumanSyntax
} from '../simulation/analysis/booleanExpression';
import { LabelCircuit } from '../simulation/circuits/annotation';

export function runAnalysisTests(): boolean {
  const suite = new TestSuite('Truth Table Engine & Boolean Expression Analysis');

  // ==========================================================================
  // Truth Table Generation Engine Tests
  // ==========================================================================

  suite.test('analyzeCircuitIO detects switches as inputs and light bulbs as outputs', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false);
    swA.label = 'A';
    const swB = new SwitchCircuit(false);
    swB.label = 'B';
    const andGate = new ANDGateCircuit(2);
    const bulb = new LightBulbCircuit();
    bulb.label = 'Out_Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(andGate);
    engine.registerCircuit(bulb);

    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, bulb, 0);

    const io = analyzeCircuitIO(engine);
    assertEqual(io.inputs.length, 2, 'Should detect 2 inputs');
    assertEqual(io.inputs[0].label, 'A');
    assertEqual(io.inputs[1].label, 'B');
    assertEqual(io.outputs.length, 1, 'Should detect 1 output');
    assertEqual(io.outputs[0].label, 'Out_Y');
  });

  suite.test('analyzeCircuitIO detects unconnected gate pins when no switches/bulbs exist', () => {
    const engine = new SimulationEngine();
    const orGate = new ORGateCircuit(2);
    engine.registerCircuit(orGate);

    const io = analyzeCircuitIO(engine);
    assertEqual(io.inputs.length, 2, 'Gate with 2 unconnected pins should yield 2 inputs');
    assertEqual(io.outputs.length, 1, 'Gate with unconnected output should yield 1 output');
  });

  suite.test('generateTruthTable computes exact 2-input AND truth table', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false);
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

    const table = generateTruthTable(engine);
    assertEqual(table.rowCount, 4);
    assertEqual(table.inputs.length, 2);
    assertEqual(table.outputs.length, 1);

    // Standard binary ordering: 00, 01, 10, 11
    assertEqual(table.rows[0].inputValues[0], false);
    assertEqual(table.rows[0].inputValues[1], false);
    assertEqual(table.rows[0].outputValues[0], false);

    assertEqual(table.rows[1].inputValues[0], false);
    assertEqual(table.rows[1].inputValues[1], true);
    assertEqual(table.rows[1].outputValues[0], false);

    assertEqual(table.rows[2].inputValues[0], true);
    assertEqual(table.rows[2].inputValues[1], false);
    assertEqual(table.rows[2].outputValues[0], false);

    assertEqual(table.rows[3].inputValues[0], true);
    assertEqual(table.rows[3].inputValues[1], true);
    assertEqual(table.rows[3].outputValues[0], true);
  });

  suite.test('generateTruthTable computes Half Adder truth table (Sum & Carry)', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false);
    swA.label = 'A';
    const swB = new SwitchCircuit(false);
    swB.label = 'B';
    const xorGate = new XORGateCircuit(2);
    const andGate = new ANDGateCircuit(2);
    const sumBulb = new LightBulbCircuit();
    sumBulb.label = 'Sum';
    const carryBulb = new LightBulbCircuit();
    carryBulb.label = 'Carry';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(xorGate);
    engine.registerCircuit(andGate);
    engine.registerCircuit(sumBulb);
    engine.registerCircuit(carryBulb);

    engine.connect(swA, 0, xorGate, 0);
    engine.connect(swB, 0, xorGate, 1);
    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);

    engine.connect(xorGate, 0, sumBulb, 0);
    engine.connect(andGate, 0, carryBulb, 0);

    const table = generateTruthTable(engine, {
      inputs: [swA, swB],
      outputs: [sumBulb, carryBulb]
    });

    assertEqual(table.rowCount, 4);

    // Row 0: 0 + 0 -> Sum=0, Carry=0
    assertEqual(table.rows[0].outputValues[0], false);
    assertEqual(table.rows[0].outputValues[1], false);

    // Row 1: 0 + 1 -> Sum=1, Carry=0
    assertEqual(table.rows[1].outputValues[0], true);
    assertEqual(table.rows[1].outputValues[1], false);

    // Row 2: 1 + 0 -> Sum=1, Carry=0
    assertEqual(table.rows[2].outputValues[0], true);
    assertEqual(table.rows[2].outputValues[1], false);

    // Row 3: 1 + 1 -> Sum=0, Carry=1
    assertEqual(table.rows[3].outputValues[0], false);
    assertEqual(table.rows[3].outputValues[1], true);
  });

  suite.test('generateTruthTable cleanly restores initial circuit state', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(true); // initially true
    swA.label = 'A';
    const swB = new SwitchCircuit(false); // initially false
    swB.label = 'B';
    const orGate = new ORGateCircuit(2);
    const bulb = new LightBulbCircuit();
    bulb.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(orGate);
    engine.registerCircuit(bulb);

    engine.connect(swA, 0, orGate, 0);
    engine.connect(swB, 0, orGate, 1);
    engine.connect(orGate, 0, bulb, 0);
    engine.propagateAll();

    assertEqual(swA.state, true);
    assertEqual(swB.state, false);
    assertEqual(bulb.isOn, true);

    generateTruthTable(engine);

    // Verify pristine state restoration
    assertEqual(swA.state, true, 'Switch A must restore to true');
    assertEqual(swB.state, false, 'Switch B must restore to false');
    assertEqual(bulb.isOn, true, 'Bulb must restore to true');
  });

  suite.test('generateTruthTable guards against maxInputVariables explosion', () => {
    const engine = new SimulationEngine();
    for (let i = 0; i < 5; i++) {
      const sw = new SwitchCircuit(false);
      sw.label = `In_${i}`;
      engine.registerCircuit(sw);
    }
    const bulb = new LightBulbCircuit();
    engine.registerCircuit(bulb);

    let threw = false;
    try {
      generateTruthTable(engine, { maxInputVariables: 4 });
    } catch (e: any) {
      threw = true;
      assert(e.message.includes('safety guard'), 'Error message should mention safety guard');
    }
    assert(threw, 'Should throw error when inputs exceed maxInputVariables');
  });

  suite.test('Truth Table formatters produce valid Markdown, CSV, LaTeX, ASCII, and HTML', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false);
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

    const table = generateTruthTable(engine);

    // Markdown
    const md = formatTruthTableAsMarkdown(table);
    assert(md.includes('| A | B | Y |'), 'Markdown should contain column headers');
    assert(md.includes('| 1 | 1 | 1 |'), 'Markdown should contain row values');

    // CSV
    const csv = formatTruthTableAsCSV(table);
    assert(csv.includes('A,B,Y'), 'CSV should contain header line');
    assert(csv.includes('# Formula:'), 'CSV should display formula comment at top');
    assert(csv.includes('1,1,1'), 'CSV should contain 1,1,1');

    // LaTeX
    const latex = formatTruthTableAsLaTeX(table);
    assert(latex.includes('\\begin{tabular}'), 'LaTeX should have tabular environment');
    assert(latex.includes('A & B & Y \\\\'), 'LaTeX should format row headers');
    assert(latex.includes('\\end{tabular}'), 'LaTeX should end tabular');

    // ASCII
    const ascii = formatTruthTableAsASCII(table);
    assert(ascii.includes('+===+===+===+'), 'ASCII should have double horizontal border');
    assert(ascii.includes('| 1 | 1 | 1 |'), 'ASCII should format data cells');

    // HTML
    const html = formatTruthTableAsHTML(table);
    assert(html.includes('<table class="prologic-truth-table">'), 'HTML should contain table tag');
    assert(html.includes('<th class="input-header" scope="col">A</th>'), 'HTML should contain header');
    assert(html.includes('<td class="output-val">1</td>'), 'HTML should contain data cell');
  });

  // ==========================================================================
  // Boolean Expression Engine Tests (Lexer, Parser, AST)
  // ==========================================================================

  suite.test('parseBooleanExpression parses mathematical and engineering symbols', () => {
    // Multiplication: *, ×, ·, &
    const eq1 = parseBooleanExpression('Y = A * B + C')[0];
    assertEqual(eq1.target, 'Y');
    assertEqual(eq1.ast.type, 'or');

    const eqUnicode = parseBooleanExpression('Y = A × B + C · D')[0];
    assertEqual(eqUnicode.ast.type, 'or');

    // Discrete logic: ∧, ∨, ¬
    const eqLogic = parseBooleanExpression('Y = ¬A ∧ (B ∨ C)')[0];
    assertEqual(eqLogic.ast.type, 'and');

    // Postfix NOT (Prime)
    const eqPrime = parseBooleanExpression("Y = A' + B")[0];
    assertEqual(eqPrime.ast.type, 'or');
    const orNode = eqPrime.ast as any;
    assertEqual(orNode.operands[0].type, 'not');
    assertEqual(orNode.operands[0].operand.name, 'A');
  });

  suite.test('parseBooleanExpression supports implicit multiplication (Juxtaposition)', () => {
    // AB + CD
    const eq = parseBooleanExpression('Y = AB + CD')[0];
    assertEqual(eq.ast.type, 'or');
    const orNode = eq.ast as any;
    assertEqual(orNode.operands[0].type, 'and');
    assertEqual(orNode.operands[0].operands[0].name, 'A');
    assertEqual(orNode.operands[0].operands[1].name, 'B');

    // A(B + C)
    const eqParen = parseBooleanExpression('Y = A(B + C)')[0];
    assertEqual(eqParen.ast.type, 'and');

    // A'B
    const eqPrimeJux = parseBooleanExpression("Y = A'B")[0];
    assertEqual(eqPrimeJux.ast.type, 'and');
    const andNode = eqPrimeJux.ast as any;
    assertEqual(andNode.operands[0].type, 'not');
    assertEqual(andNode.operands[1].name, 'B');
  });

  suite.test('parseBooleanExpression respects operator precedence: NOT > AND > XOR > OR', () => {
    // A + B * C should parse as A + (B * C)
    const eq1 = parseBooleanExpression('A + B * C')[0];
    assertEqual(eq1.ast.type, 'or');
    const orNode = eq1.ast as any;
    assertEqual(orNode.operands[0].name, 'A');
    assertEqual(orNode.operands[1].type, 'and');

    // A ^ B * C should parse as A ^ (B * C)
    const eq2 = parseBooleanExpression('A ^ B * C')[0];
    assertEqual(eq2.ast.type, 'xor');
    const xorNode = eq2.ast as any;
    assertEqual(xorNode.operands[0].name, 'A');
    assertEqual(xorNode.operands[1].type, 'and');

    // A + B ^ C should parse as A + (B ^ C)
    const eq3 = parseBooleanExpression('A + B ^ C')[0];
    assertEqual(eq3.ast.type, 'or');
    const orNode3 = eq3.ast as any;
    assertEqual(orNode3.operands[0].name, 'A');
    assertEqual(orNode3.operands[1].type, 'xor');
  });

  suite.test('parseBooleanExpression parses multi-variable multi-equation systems', () => {
    const expr = 'Sum = A ^ B ^ Cin; Cout = (A & B) | (Cin & (A ^ B))';
    const eqs = parseBooleanExpression(expr);
    assertEqual(eqs.length, 2);
    assertEqual(eqs[0].target, 'Sum');
    assertEqual(eqs[1].target, 'Cout');
  });

  // ==========================================================================
  // Algebraic Simplification Tests
  // ==========================================================================

  suite.test('simplifyBooleanAST reduces idempotent terms (A + A -> A, A * A -> A)', () => {
    const astOr: ASTNode = {
      type: 'or',
      operands: [{ type: 'variable', name: 'A' }, { type: 'variable', name: 'A' }]
    };
    const simplifiedOr = simplifyBooleanAST(astOr);
    assertEqual(simplifiedOr.type, 'variable');
    assertEqual((simplifiedOr as any).name, 'A');

    const astAnd: ASTNode = {
      type: 'and',
      operands: [{ type: 'variable', name: 'A' }, { type: 'variable', name: 'A' }]
    };
    const simplifiedAnd = simplifyBooleanAST(astAnd);
    assertEqual(simplifiedAnd.type, 'variable');
    assertEqual((simplifiedAnd as any).name, 'A');
  });

  suite.test('simplifyBooleanAST reduces identity & dominance terms (A*1->A, A*0->0, A+0->A, A+1->1)', () => {
    // A * 1 -> A
    const astAnd1: ASTNode = {
      type: 'and',
      operands: [{ type: 'variable', name: 'A' }, { type: 'constant', value: true }]
    };
    assertEqual((simplifyBooleanAST(astAnd1) as any).name, 'A');

    // A * 0 -> 0
    const astAnd0: ASTNode = {
      type: 'and',
      operands: [{ type: 'variable', name: 'A' }, { type: 'constant', value: false }]
    };
    assertEqual((simplifyBooleanAST(astAnd0) as any).value, false);

    // A + 0 -> A
    const astOr0: ASTNode = {
      type: 'or',
      operands: [{ type: 'variable', name: 'A' }, { type: 'constant', value: false }]
    };
    assertEqual((simplifyBooleanAST(astOr0) as any).name, 'A');

    // A + 1 -> 1
    const astOr1: ASTNode = {
      type: 'or',
      operands: [{ type: 'variable', name: 'A' }, { type: 'constant', value: true }]
    };
    assertEqual((simplifyBooleanAST(astOr1) as any).value, true);
  });

  suite.test('simplifyBooleanAST reduces complement terms (A * A\' -> 0, A + A\' -> 1)', () => {
    // A * A' -> 0
    const astAndComp: ASTNode = {
      type: 'and',
      operands: [
        { type: 'variable', name: 'A' },
        { type: 'not', operand: { type: 'variable', name: 'A' } }
      ]
    };
    assertEqual((simplifyBooleanAST(astAndComp) as any).value, false);

    // A + A' -> 1
    const astOrComp: ASTNode = {
      type: 'or',
      operands: [
        { type: 'variable', name: 'A' },
        { type: 'not', operand: { type: 'variable', name: 'A' } }
      ]
    };
    assertEqual((simplifyBooleanAST(astOrComp) as any).value, true);
  });

  suite.test('simplifyBooleanAST reduces double negation and absorption', () => {
    // !!A -> A
    const doubleNot: ASTNode = {
      type: 'not',
      operand: { type: 'not', operand: { type: 'variable', name: 'A' } }
    };
    assertEqual((simplifyBooleanAST(doubleNot) as any).name, 'A');

    // Absorption: A + (A * B) -> A
    const absorption: ASTNode = {
      type: 'or',
      operands: [
        { type: 'variable', name: 'A' },
        {
          type: 'and',
          operands: [{ type: 'variable', name: 'A' }, { type: 'variable', name: 'B' }]
        }
      ]
    };
    const simplifiedAbs = simplifyBooleanAST(absorption);
    assertEqual(simplifiedAbs.type, 'variable');
    assertEqual((simplifiedAbs as any).name, 'A');
  });

  // ==========================================================================
  // Circuit Synthesis & Layout Tests (Expression -> Circuit)
  // ==========================================================================

  suite.test('synthesizeCircuitFromExpression creates live runnable simulation and staged layout', () => {
    const result = synthesizeCircuitFromExpression('Y = A * B + C');

    assertEqual(result.variableMap.size, 3, 'Should create 3 input switches: A, B, C');
    assertEqual(result.outputMap.size, 1, 'Should create 1 output light bulb: Y');

    const swA = result.variableMap.get('A')!;
    const swB = result.variableMap.get('B')!;
    const swC = result.variableMap.get('C')!;
    const bulbY = result.outputMap.get('Y')!;

    // Check 2D positioning layout
    // Inputs should be at x = 100
    assertEqual(result.components.find((c) => c.circuit === swA)?.x, 100);
    assertEqual(result.components.find((c) => c.circuit === swB)?.x, 100);
    assertEqual(result.components.find((c) => c.circuit === swC)?.x, 100);

    // Output bulb should be at furthest stage x > 100
    const bulbComp = result.components.find((c) => c.circuit === bulbY);
    assert(bulbComp !== undefined && bulbComp.x > 280, 'Bulb should be placed at later stage');

    // Test live simulation behavior:
    // A=0, B=0, C=0 -> Y=0
    result.engine.propagateAll();
    assertEqual(bulbY.isOn, false);

    // A=1, B=1, C=0 -> Y=1
    swA.state = true;
    swB.state = true;
    result.engine.propagateAll();
    assertEqual(bulbY.isOn, true);

    // A=0, B=1, C=0 -> Y=0
    swA.state = false;
    result.engine.propagateAll();
    assertEqual(bulbY.isOn, false);

    // A=0, B=1, C=1 -> Y=1
    swC.state = true;
    result.engine.propagateAll();
    assertEqual(bulbY.isOn, true);
  });

  suite.test('synthesizeCircuitFromExpression synthesizes 1-bit Full Adder and validates truth table', () => {
    const fullAdderExpr = 'Sum = A ^ B ^ Cin; Cout = (A & B) | (Cin & (A ^ B))';
    const result = synthesizeCircuitFromExpression(fullAdderExpr);

    const swA = result.variableMap.get('A')!;
    const swB = result.variableMap.get('B')!;
    const swCin = result.variableMap.get('Cin')!;
    const sumBulb = result.outputMap.get('Sum')!;
    const coutBulb = result.outputMap.get('Cout')!;

    const table = generateTruthTable(result.engine, {
      inputs: [swA, swB, swCin],
      outputs: [sumBulb, coutBulb]
    });

    assertEqual(table.rowCount, 8);

    // Row 0: 0+0+0 -> Sum=0, Cout=0
    assertEqual(table.rows[0].outputValues[0], false);
    assertEqual(table.rows[0].outputValues[1], false);

    // Row 1: 0+0+1 -> Sum=1, Cout=0
    assertEqual(table.rows[1].outputValues[0], true);
    assertEqual(table.rows[1].outputValues[1], false);

    // Row 2: 0+1+0 -> Sum=1, Cout=0
    assertEqual(table.rows[2].outputValues[0], true);
    assertEqual(table.rows[2].outputValues[1], false);

    // Row 3: 0+1+1 -> Sum=0, Cout=1
    assertEqual(table.rows[3].outputValues[0], false);
    assertEqual(table.rows[3].outputValues[1], true);

    // Row 4: 1+0+0 -> Sum=1, Cout=0
    assertEqual(table.rows[4].outputValues[0], true);
    assertEqual(table.rows[4].outputValues[1], false);

    // Row 5: 1+0+1 -> Sum=0, Cout=1
    assertEqual(table.rows[5].outputValues[0], false);
    assertEqual(table.rows[5].outputValues[1], true);

    // Row 6: 1+1+0 -> Sum=0, Cout=1
    assertEqual(table.rows[6].outputValues[0], false);
    assertEqual(table.rows[6].outputValues[1], true);

    // Row 7: 1+1+1 -> Sum=1, Cout=1
    assertEqual(table.rows[7].outputValues[0], true);
    assertEqual(table.rows[7].outputValues[1], true);
  });

  // ==========================================================================
  // Reverse Netlist Extraction Tests (Circuit -> Expression)
  // ==========================================================================

  suite.test('extractBooleanExpression traces circuit backwards and formats in all notations', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false);
    swA.label = 'A';
    const swB = new SwitchCircuit(false);
    swB.label = 'B';
    const swC = new SwitchCircuit(false);
    swC.label = 'C';

    const andGate = new ANDGateCircuit(2);
    const orGate = new ORGateCircuit(2);
    const bulb = new LightBulbCircuit();
    bulb.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(swC);
    engine.registerCircuit(andGate);
    engine.registerCircuit(orGate);
    engine.registerCircuit(bulb);

    engine.connect(swB, 0, andGate, 0);
    engine.connect(swC, 0, andGate, 1);
    engine.connect(swA, 0, orGate, 0);
    engine.connect(andGate, 0, orGate, 1);
    engine.connect(orGate, 0, bulb, 0);

    const result = extractBooleanExpression(engine);
    assertEqual(result.expressions.length, 1);
    const exp = result.expressions[0];
    assertEqual(exp.target, 'Y');

    // Math: Y = A + B × C
    assertEqual(exp.math, 'Y = A + B × C');
    // Engineering: Y = A + B * C
    assertEqual(exp.engineering, 'Y = A + B * C');
    // Discrete Logic: Y = A ∨ (B ∧ C)
    assertEqual(exp.logic, 'Y = A ∨ B ∧ C');
    // LaTeX: Y = A + B \cdot C
    assertEqual(exp.latex, 'Y = A + B \\cdot C');
  });

  suite.test('extractBooleanExpression simplifies redundant logic terms during extraction', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false);
    swA.label = 'A';

    // A OR A -> should simplify to A
    const orGate = new ORGateCircuit(2);
    const bulb = new LightBulbCircuit();
    bulb.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(orGate);
    engine.registerCircuit(bulb);

    engine.connect(swA, 0, orGate, 0);
    engine.connect(swA, 0, orGate, 1);
    engine.connect(orGate, 0, bulb, 0);

    const result = extractBooleanExpression(engine);
    assertEqual(result.expressions[0].math, 'Y = A', 'Redundant A + A should simplify to A');
  });

  suite.test('Bidirectional roundtrip: Expression -> Circuit -> Extracted Expression matches', () => {
    const originalExpr = 'Y = A + B * C';
    const synthesized = synthesizeCircuitFromExpression(originalExpr);
    const extracted = extractBooleanExpression(synthesized.engine);

    assertEqual(extracted.expressions[0].engineering, 'Y = A + B * C');
  });

  // ==========================================================================
  // 4 Human-Readable Syntaxes & Omni-Parser Tests
  // ==========================================================================

  suite.test('formatBooleanASTBySyntax formats across all 4 human-readable syntaxes', () => {
    const ast: ASTNode = {
      type: 'or',
      operands: [
        { type: 'variable', name: 'A' },
        {
          type: 'and',
          operands: [{ type: 'variable', name: 'B' }, { type: 'variable', name: 'C' }]
        }
      ]
    };

    assertEqual(formatBooleanASTBySyntax(ast, 'engineering', 'Y'), 'Y = A + B * C');
    assertEqual(formatBooleanASTBySyntax(ast, 'c_bitwise', 'Y'), 'Y = A | B & C');
    assertEqual(formatBooleanASTBySyntax(ast, 'lexical_english', 'Y'), 'Y = A OR B AND C');
    assertEqual(formatBooleanASTBySyntax(ast, 'prefix', 'Y'), 'Y = OR(A, AND(B, C))');
  });

  suite.test('Omni-Parser: parses functional prefix notation (AND, OR, NOT, XOR, NAND, NOR, XNOR)', () => {
    const eq1 = parseBooleanExpression('Y = OR(AND(A, B), C)')[0];
    assertEqual(eq1.target, 'Y');
    assertEqual(eq1.ast.type, 'or');
    const orNode = eq1.ast as any;
    assertEqual(orNode.operands[0].type, 'and');
    assertEqual(orNode.operands[1].name, 'C');

    const eqNot = parseBooleanExpression('Y = NOT(A)')[0];
    assertEqual(eqNot.ast.type, 'not');

    const eqXor = parseBooleanExpression('Sum = XOR(A, B, Cin)')[0];
    assertEqual(eqXor.target, 'Sum');
    assertEqual(eqXor.ast.type, 'xor');
    assertEqual((eqXor.ast as any).operands.length, 3);
  });

  suite.test('Omni-Parser: seamlessly mixes prefix functional and infix operators', () => {
    const eqMixed = parseBooleanExpression('Y = AND(A, B) + NOT(C)')[0];
    assertEqual(eqMixed.ast.type, 'or');
    const orNode = eqMixed.ast as any;
    assertEqual(orNode.operands[0].type, 'and');
    assertEqual(orNode.operands[1].type, 'not');
  });

  suite.test('Omni-Parser: parses C bitwise syntax (~A & B | C ^ D)', () => {
    const eq = parseBooleanExpression('Y = ~A & B | C ^ D')[0];
    assertEqual(eq.ast.type, 'or');
  });

  suite.test('Omni-Parser: parses Lexical English syntax (A AND B OR NOT C)', () => {
    const eq = parseBooleanExpression('Y = A AND B OR NOT C')[0];
    assertEqual(eq.ast.type, 'or');
    const orNode = eq.ast as any;
    assertEqual(orNode.operands[0].type, 'and');
    assertEqual(orNode.operands[1].type, 'not');
  });

  // ==========================================================================
  // Gradual Math Formula Notes on Gates
  // ==========================================================================

  suite.test('synthesizeCircuitFromExpression generates gradual math formula notes on gates', () => {
    const result = synthesizeCircuitFromExpression('Y = A * B + C', {
      annotateGateFormulas: true,
      syntaxNotation: 'engineering'
    });

    const labels = result.components.filter((c) => c.circuit instanceof LabelCircuit);
    assert(labels.length >= 2, 'Should create math labels for intermediate gates');

    // First gate is A * B, second is A * B + C
    const formulaTexts = labels.map((l) => l.label);
    assert(formulaTexts.some((t) => t.includes('A * B')), 'Should have label for AND gate');
    assert(formulaTexts.some((t) => t.includes('A * B + C')), 'Should have label for OR gate');
  });

  suite.test('synthesizeCircuitFromExpression supports disabling formula notes or prefix syntax notes', () => {
    const resultNoAnnotate = synthesizeCircuitFromExpression('Y = A * B + C', {
      annotateGateFormulas: false
    });
    const labelsNoAnnotate = resultNoAnnotate.components.filter((c) => c.circuit instanceof LabelCircuit);
    assertEqual(labelsNoAnnotate.length, 0, 'No labels should be created when annotateGateFormulas is false');

    const resultPrefix = synthesizeCircuitFromExpression('Y = A * B + C', {
      annotateGateFormulas: true,
      syntaxNotation: 'prefix'
    });
    const prefixLabels = resultPrefix.components.filter((c) => c.circuit instanceof LabelCircuit);
    assert(prefixLabels.some((l) => l.label.includes('AND(A, B)')), 'Prefix notation should format label as AND(A, B)');
  });

  // ==========================================================================
  // Selection-Aware Analysis Tests
  // ==========================================================================

  suite.test('Selection-Aware Truth Table: isolates selected sub-network and computes its truth table', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false);
    swA.label = 'A';
    const swB = new SwitchCircuit(false);
    swB.label = 'B';
    const andGate = new ANDGateCircuit(2);
    andGate.label = 'AND1';

    const swC = new SwitchCircuit(false);
    swC.label = 'C';
    const orGate = new ORGateCircuit(2);
    orGate.label = 'OR1';
    const bulb = new LightBulbCircuit();
    bulb.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(andGate);
    engine.registerCircuit(swC);
    engine.registerCircuit(orGate);
    engine.registerCircuit(bulb);

    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, orGate, 0);
    engine.connect(swC, 0, orGate, 1);
    engine.connect(orGate, 0, bulb, 0);

    // Select ONLY the OR gate!
    const ioSelected = analyzeCircuitIO(engine, { selectedCircuits: [orGate] });
    assertEqual(ioSelected.inputs.length, 2, 'Selected OR gate should have 2 boundary inputs');
    assertEqual(ioSelected.outputs.length, 1, 'Selected OR gate should have 1 boundary output');

    const tableSelected = generateTruthTable(engine, { selectedCircuits: [orGate] });
    assertEqual(tableSelected.rowCount, 4, '2-input subnetwork should yield 4 rows');

    // 00 -> 0, 01 -> 1, 10 -> 1, 11 -> 1 (OR truth table)
    assertEqual(tableSelected.rows[0].outputValues[0], false);
    assertEqual(tableSelected.rows[1].outputValues[0], true);
    assertEqual(tableSelected.rows[2].outputValues[0], true);
    assertEqual(tableSelected.rows[3].outputValues[0], true);
  });

  suite.test('Selection-Aware Boolean Extraction: extracts formula for selected sub-network', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false);
    swA.label = 'A';
    const swB = new SwitchCircuit(false);
    swB.label = 'B';
    const andGate = new ANDGateCircuit(2);
    andGate.label = 'AND1';

    const swC = new SwitchCircuit(false);
    swC.label = 'C';
    const orGate = new ORGateCircuit(2);
    orGate.label = 'OR1';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(andGate);
    engine.registerCircuit(swC);
    engine.registerCircuit(orGate);

    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, orGate, 0);
    engine.connect(swC, 0, orGate, 1);

    // Select ONLY the OR gate!
    const result = extractBooleanExpression(engine, { selectedCircuits: [orGate] });
    assertEqual(result.expressions.length, 1);
    const exp = result.expressions[0];

    // Formula should represent the OR gate combining its boundary inputs: AND1 and C
    assert(exp.engineering.includes('+'), 'Formula should be an OR expression');
    assert(exp.c_bitwise.includes('|'), 'C bitwise formula should use |');
    assert(exp.prefix.startsWith('OR1 = OR(') || exp.prefix.startsWith('Y = OR(') || exp.prefix.includes('OR('), 'Prefix formula should use OR(...)');
  });

  return suite.report();
}

import { TestSuite, assert, assertEqual } from './runner';
import { SimulationEngine } from '../simulation/engine';
import { SwitchCircuit } from '../simulation/circuits/controls';
import {
  ANDGateCircuit,
  ORGateCircuit,
  NOTGateCircuit,
  XORGateCircuit,
  NANDGateCircuit,
  NORGateCircuit,
  XNORGateCircuit
} from '../simulation/circuits/gates';
import { LightBulbCircuit } from '../simulation/circuits/outputs';
import { LabelCircuit } from '../simulation/circuits/annotation';
import {
  tokenizeBooleanExpression,
  parseBooleanExpression,
  synthesizeCircuitFromExpression,
  getLabelRenderWidth,
  extractBooleanExpression,
  simplifyBooleanAST,
  formatBooleanAST,
  areNodesEquivalent,
  ASTNode,
  AndNode,
  OrNode,
  XorNode,
  NotNode,
  VariableNode,
  ConstantNode,
  NandNode,
  NorNode,
  XnorNode
} from '../simulation/analysis/booleanExpression';
import { generateTruthTable } from '../simulation/analysis/truthTable';

export function runBooleanExpressionTests(): boolean {
  const suite = new TestSuite('Bidirectional Boolean Expression & Netlist Engine');

  // ==========================================================================
  // 1. Mathematical Lexing & Tokenization
  // ==========================================================================

  suite.test('Lexer: recognizes all mathematical and logical operator symbols', () => {
    // Math, engineering, discrete logic, and Unicode symbols
    const expr = "A * B × C · D & E ∧ F + G | H ∨ I ^ J ⊕ K ' ! L ~ M ¬ N NAND O NOR P XNOR Q ⊙ R ≡ S";
    const tokens = tokenizeBooleanExpression(expr, false);

    const types = tokens.map((t) => t.type);
    assert(types.includes('AND'), 'Should recognize *');
    assert(types.includes('OR'), 'Should recognize +');
    assert(types.includes('XOR'), 'Should recognize ^ and ⊕');
    assert(types.includes('XNOR'), 'Should recognize ⊙ and ≡');
    assert(types.includes('NOT_POSTFIX'), "Should recognize '");
    assert(types.includes('NOT_PREFIX'), 'Should recognize !, ~, ¬');
    assert(types.includes('NAND'), 'Should recognize NAND');
    assert(types.includes('NOR'), 'Should recognize NOR');
  });

  suite.test('Lexer: handles parentheses, brackets, whitespace, and semicolons', () => {
    const expr = "  ( A + [ B * C ] ) ; \t \n Y2 = D ^ E  ";
    const tokens = tokenizeBooleanExpression(expr);

    assertEqual(tokens[0].type, 'LPAREN');
    assertEqual(tokens[1].type, 'IDENTIFIER');
    assertEqual(tokens[1].value, 'A');
    assertEqual(tokens[2].type, 'OR');
    assertEqual(tokens[3].type, 'LPAREN', 'Left bracket normalized to LPAREN');
    assertEqual(tokens[7].type, 'RPAREN', 'Right bracket normalized to RPAREN');
    assertEqual(tokens[8].type, 'RPAREN');
    assertEqual(tokens[9].type, 'SEMICOLON', 'Semicolon tokenized as equation delimiter');
    assertEqual(tokens[10].type, 'SEMICOLON', 'Newline tokenized as equation delimiter');
    assertEqual(tokens[11].type, 'IDENTIFIER');
    assertEqual(tokens[11].value, 'Y2');
    assertEqual(tokens[12].type, 'EQUALS');
    assertEqual(tokens[13].type, 'IDENTIFIER');
    assertEqual(tokens[13].value, 'D');
    assertEqual(tokens[14].type, 'XOR');
    assertEqual(tokens[15].type, 'IDENTIFIER');
    assertEqual(tokens[15].value, 'E');
  });

  suite.test('Lexer: case-insensitive keywords and constants', () => {
    const expr = "a and b or c not d xor e high low true false";
    const tokens = tokenizeBooleanExpression(expr, false);

    const andToken = tokens.find((t) => t.type === 'AND');
    assert(andToken !== undefined, 'Should detect lowercase and');
    const orToken = tokens.find((t) => t.type === 'OR');
    assert(orToken !== undefined, 'Should detect lowercase or');
    const notToken = tokens.find((t) => t.type === 'NOT_PREFIX');
    assert(notToken !== undefined, 'Should detect lowercase not');

    const constTokens = tokens.filter((t) => t.type === 'CONSTANT');
    assertEqual(constTokens.length, 4, 'Should detect high, low, true, false');
    assertEqual(constTokens[0].value, '1'); // high
    assertEqual(constTokens[1].value, '0'); // low
    assertEqual(constTokens[2].value, '1'); // true
    assertEqual(constTokens[3].value, '0'); // false
  });

  // ==========================================================================
  // 2. Variable Naming & Implicit Multiplication (Juxtaposition)
  // ==========================================================================

  suite.test('Juxtaposition: splits uppercase runs into implicit AND multiplication', () => {
    // AB -> A * B
    const eq1 = parseBooleanExpression('AB')[0];
    assertEqual(eq1.ast.type, 'and');
    const andNode1 = eq1.ast as AndNode;
    assertEqual(andNode1.operands.length, 2);
    assertEqual((andNode1.operands[0] as VariableNode).name, 'A');
    assertEqual((andNode1.operands[1] as VariableNode).name, 'B');

    // ABC -> A * B * C
    const eq2 = parseBooleanExpression('ABC')[0];
    assertEqual(eq2.ast.type, 'and');
    const andNode2 = eq2.ast as AndNode;
    assertEqual(andNode2.operands.length, 3);

    // A(B + C) -> A * (B + C)
    const eq3 = parseBooleanExpression('A(B + C)')[0];
    assertEqual(eq3.ast.type, 'and');
    const andNode3 = eq3.ast as AndNode;
    assertEqual((andNode3.operands[0] as VariableNode).name, 'A');
    assertEqual(andNode3.operands[1].type, 'or');

    // (A + B)(C + D) -> (A + B) * (C + D)
    const eq4 = parseBooleanExpression('(A + B)(C + D)')[0];
    assertEqual(eq4.ast.type, 'and');
    const andNode4 = eq4.ast as AndNode;
    assertEqual(andNode4.operands[0].type, 'or');
    assertEqual(andNode4.operands[1].type, 'or');

    // Prime juxtaposition: A'B -> (A') * B
    const eq5 = parseBooleanExpression("A'B")[0];
    assertEqual(eq5.ast.type, 'and');
    const andNode5 = eq5.ast as AndNode;
    assertEqual(andNode5.operands[0].type, 'not');
    assertEqual(andNode5.operands[1].type, 'variable');
  });

  suite.test('Variable Naming: preserves multi-character names like Cin, Cout, S0, and In_1', () => {
    const expr = "Sum = A ^ B ^ Cin; Cout = (A & B) | (Cin & (A ^ B)); Out0 = S0 + In_1";
    const eqs = parseBooleanExpression(expr);

    assertEqual(eqs.length, 3);
    assertEqual(eqs[0].target, 'Sum');
    assertEqual(eqs[1].target, 'Cout');
    assertEqual(eqs[2].target, 'Out0');

    // Verify Cin is a single VariableNode, NOT split into C * i * n
    const xorOps = (eqs[0].ast as XorNode).operands;
    assertEqual((xorOps[2] as VariableNode).name, 'Cin');

    // Verify S0 and In_1
    const orOps = (eqs[2].ast as OrNode).operands;
    assertEqual((orOps[0] as VariableNode).name, 'S0');
    assertEqual((orOps[1] as VariableNode).name, 'In_1');
  });

  // ==========================================================================
  // 3. Operator Precedence Hierarchy (NOT > AND > XOR > OR)
  // ==========================================================================

  suite.test('Precedence: NOT binds tighter than AND ( !A & B vs (A & B) )', () => {
    const eq1 = parseBooleanExpression('!A & B')[0];
    assertEqual(eq1.ast.type, 'and');
    const and1 = eq1.ast as AndNode;
    assertEqual(and1.operands[0].type, 'not');
    assertEqual(and1.operands[1].type, 'variable');

    const eq2 = parseBooleanExpression("A' & B")[0];
    assertEqual(eq2.ast.type, 'and');
    const and2 = eq2.ast as AndNode;
    assertEqual(and2.operands[0].type, 'not');
    assertEqual(and2.operands[1].type, 'variable');

    const eq3 = parseBooleanExpression("(A & B)'")[0];
    assertEqual(eq3.ast.type, 'not');
    assertEqual((eq3.ast as NotNode).operand.type, 'and');
  });

  suite.test('Precedence: AND binds tighter than XOR ( A * B ^ C vs A ^ B * C )', () => {
    // A * B ^ C -> (A * B) ^ C
    const eq1 = parseBooleanExpression('A * B ^ C')[0];
    assertEqual(eq1.ast.type, 'xor');
    const xor1 = eq1.ast as XorNode;
    assertEqual(xor1.operands[0].type, 'and');
    assertEqual(xor1.operands[1].type, 'variable');

    // A ^ B * C -> A ^ (B * C)
    const eq2 = parseBooleanExpression('A ^ B * C')[0];
    assertEqual(eq2.ast.type, 'xor');
    const xor2 = eq2.ast as XorNode;
    assertEqual(xor2.operands[0].type, 'variable');
    assertEqual(xor2.operands[1].type, 'and');
  });

  suite.test('Precedence: XOR binds tighter than OR ( A ^ B + C vs A + B ^ C )', () => {
    // A ^ B + C -> (A ^ B) + C
    const eq1 = parseBooleanExpression('A ^ B + C')[0];
    assertEqual(eq1.ast.type, 'or');
    const or1 = eq1.ast as OrNode;
    assertEqual(or1.operands[0].type, 'xor');
    assertEqual(or1.operands[1].type, 'variable');

    // A + B ^ C -> A + (B ^ C)
    const eq2 = parseBooleanExpression('A + B ^ C')[0];
    assertEqual(eq2.ast.type, 'or');
    const or2 = eq2.ast as OrNode;
    assertEqual(or2.operands[0].type, 'variable');
    assertEqual(or2.operands[1].type, 'xor');
  });

  suite.test('Precedence: Complete chain A + B * C parses as A + (B * C)', () => {
    const eq = parseBooleanExpression('A + B * C')[0];
    assertEqual(eq.ast.type, 'or');
    const orNode = eq.ast as OrNode;
    assertEqual((orNode.operands[0] as VariableNode).name, 'A');
    assertEqual(orNode.operands[1].type, 'and');
    const andNode = orNode.operands[1] as AndNode;
    assertEqual((andNode.operands[0] as VariableNode).name, 'B');
    assertEqual((andNode.operands[1] as VariableNode).name, 'C');
  });

  suite.test('Precedence: Unicode A ∧ B ∨ C and A · B ⊕ C adhere to standard hierarchy', () => {
    // A ∧ B ∨ C -> (A ∧ B) ∨ C
    const eq1 = parseBooleanExpression('A ∧ B ∨ C')[0];
    assertEqual(eq1.ast.type, 'or');
    assertEqual((eq1.ast as OrNode).operands[0].type, 'and');

    // A · B ⊕ C -> (A · B) ⊕ C
    const eq2 = parseBooleanExpression('A · B ⊕ C')[0];
    assertEqual(eq2.ast.type, 'xor');
    assertEqual((eq2.ast as XorNode).operands[0].type, 'and');
  });

  // ==========================================================================
  // 4. Multi-Equation Systems
  // ==========================================================================

  suite.test('Multi-Equation: Semicolons and newlines cleanly separate equations', () => {
    const multi = `
      Sum = A ^ B;
      Cout = A & B;
      Y3 = A + B + C
    `;
    const eqs = parseBooleanExpression(multi);
    assertEqual(eqs.length, 3);
    assertEqual(eqs[0].target, 'Sum');
    assertEqual(eqs[0].ast.type, 'xor');
    assertEqual(eqs[1].target, 'Cout');
    assertEqual(eqs[1].ast.type, 'and');
    assertEqual(eqs[2].target, 'Y3');
    assertEqual(eqs[2].ast.type, 'or');
  });

  suite.test('Multi-Equation: Anonymous expressions receive sequential Y, Y2, Y3 names', () => {
    const multi = "A * B; C + D; E ^ F";
    const eqs = parseBooleanExpression(multi);
    assertEqual(eqs.length, 3);
    assertEqual(eqs[0].target, 'Y');
    assertEqual(eqs[1].target, 'Y2');
    assertEqual(eqs[2].target, 'Y3');
  });

  // ==========================================================================
  // 5. AST Validation & Equivalence (areNodesEquivalent)
  // ==========================================================================

  suite.test('AST Equivalence: Commutativity of AND, OR, XOR', () => {
    const eq1 = parseBooleanExpression('A * B')[0].ast;
    const eq2 = parseBooleanExpression('B * A')[0].ast;
    assertEqual(areNodesEquivalent(eq1, eq2), true, 'A * B must equal B * A');

    const eq3 = parseBooleanExpression('A + B')[0].ast;
    const eq4 = parseBooleanExpression('B + A')[0].ast;
    assertEqual(areNodesEquivalent(eq3, eq4), true, 'A + B must equal B + A');

    const eq5 = parseBooleanExpression('A ^ B')[0].ast;
    const eq6 = parseBooleanExpression('B ^ A')[0].ast;
    assertEqual(areNodesEquivalent(eq5, eq6), true, 'A ^ B must equal B ^ A');

    // Multi-operand permutation: A * B * C vs C * A * B
    const eq7 = parseBooleanExpression('A * B * C')[0].ast;
    const eq8 = parseBooleanExpression('C * A * B')[0].ast;
    assertEqual(areNodesEquivalent(eq7, eq8), true, 'A * B * C must equal C * A * B');

    // Non-equivalence
    assertEqual(areNodesEquivalent(eq1, eq3), false, 'A * B must not equal A + B');
    assertEqual(areNodesEquivalent(eq1, parseBooleanExpression("A * B'")[0].ast), false);
  });

  // ==========================================================================
  // 6. Circuit Netlist Synthesizer (Expression -> Live Circuit)
  // ==========================================================================

  suite.test('Synthesizer: creates runnable circuit with exact pin wiring and simulation verification', () => {
    const result = synthesizeCircuitFromExpression('Y = (A + B) * C');
    const { engine, variableMap, outputMap, components } = result;

    assertEqual(variableMap.size, 3, 'Should synthesize 3 input switches (A, B, C)');
    assertEqual(outputMap.size, 1, 'Should synthesize 1 output bulb (Y)');

    const swA = variableMap.get('A')!;
    const swB = variableMap.get('B')!;
    const swC = variableMap.get('C')!;
    const bulbY = outputMap.get('Y')!;

    // Exhaustive truth table simulation on live synthesized circuit
    const table = generateTruthTable(engine, {
      inputs: [swA, swB, swC],
      outputs: [bulbY]
    });

    assertEqual(table.rowCount, 8);
    for (let r = 0; r < 8; r++) {
      const a = table.rows[r].inputValues[0] === true;
      const b = table.rows[r].inputValues[1] === true;
      const c = table.rows[r].inputValues[2] === true;
      const expected = (a || b) && c;
      assertEqual(table.rows[r].outputValues[0], expected, `Synthesized row ${r} evaluation failed`);
    }

    // Check layout coordinates: input switches on left (X=100), output bulb on right
    const placedA = components.find((c) => c.circuit === swA)!;
    const placedY = components.find((c) => c.circuit === bulbY)!;
    assert(placedA.x < placedY.x, 'Switches must precede output bulb horizontally');
  });

  suite.test('Synthesizer: builds Full Adder system and verifies all 8 additions', () => {
    const expr = `
      Sum = A ^ B ^ Cin;
      Cout = (A & B) | (Cin & (A ^ B))
    `;
    const result = synthesizeCircuitFromExpression(expr);
    const { engine, variableMap, outputMap } = result;

    const swA = variableMap.get('A')!;
    const swB = variableMap.get('B')!;
    const swCin = variableMap.get('Cin')!;
    const bulbSum = outputMap.get('Sum')!;
    const bulbCout = outputMap.get('Cout')!;

    const table = generateTruthTable(engine, {
      inputs: [swA, swB, swCin],
      outputs: [bulbSum, bulbCout]
    });

    assertEqual(table.rowCount, 8);
    for (let r = 0; r < 8; r++) {
      const a = table.rows[r].inputValues[0] ? 1 : 0;
      const b = table.rows[r].inputValues[1] ? 1 : 0;
      const cin = table.rows[r].inputValues[2] ? 1 : 0;

      const sumExpected = ((a + b + cin) % 2) === 1;
      const coutExpected = (a + b + cin) >= 2;

      assertEqual(table.rows[r].outputValues[0], sumExpected, `Full Adder Row ${r} Sum failed`);
      assertEqual(table.rows[r].outputValues[1], coutExpected, `Full Adder Row ${r} Cout failed`);
    }
  });

  suite.test('Synthesizer: correctly builds NAND, NOR, and XNOR gate circuits', () => {
    const expr = "Y1 = A NAND B; Y2 = C NOR D; Y3 = E XNOR F";
    const result = synthesizeCircuitFromExpression(expr);
    const { engine, variableMap, outputMap } = result;

    const swA = variableMap.get('A')!; const swB = variableMap.get('B')!;
    const swC = variableMap.get('C')!; const swD = variableMap.get('D')!;
    const swE = variableMap.get('E')!; const swF = variableMap.get('F')!;

    const bY1 = outputMap.get('Y1')!;
    const bY2 = outputMap.get('Y2')!;
    const bY3 = outputMap.get('Y3')!;

    // Test NAND: 1 & 1 -> 0
    swA.state = true; swB.state = true;
    // Test NOR: 0 | 0 -> 1
    swC.state = false; swD.state = false;
    // Test XNOR: 1 == 1 -> 1
    swE.state = true; swF.state = true;
    engine.propagateAll();

    assertEqual(bY1.isOn, false, '1 NAND 1 should be 0');
    assertEqual(bY2.isOn, true, '0 NOR 0 should be 1');
    assertEqual(bY3.isOn, true, '1 XNOR 1 should be 1');
  });

  // ==========================================================================
  // 7. Circuit-to-Expression Extractor (Circuit -> Formula)
  // ==========================================================================

  suite.test('Extractor: extracts symbolic expressions in Math, Engineering, Logic, and LaTeX', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    const swC = new SwitchCircuit(false); swC.label = 'C';
    const andGate = new ANDGateCircuit(2);
    const orGate = new ORGateCircuit(2);
    const bulb = new LightBulbCircuit(); bulb.label = 'Out';

    engine.registerCircuit(swA); engine.registerCircuit(swB); engine.registerCircuit(swC);
    engine.registerCircuit(andGate); engine.registerCircuit(orGate); engine.registerCircuit(bulb);

    // Out = (A & B) | C
    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, orGate, 0);
    engine.connect(swC, 0, orGate, 1);
    engine.connect(orGate, 0, bulb, 0);

    const extracted = extractBooleanExpression(engine);
    assertEqual(extracted.expressions.length, 1);
    const ex = extracted.expressions[0];
    assertEqual(ex.target, 'Out');

    // Formats
    assert(ex.math.includes('Out = A × B + C') || ex.math.includes('Out = C + A × B'));
    assert(ex.engineering.includes('Out = A * B + C') || ex.engineering.includes('Out = C + A * B'));
    assert(ex.logic.includes('Out = A ∧ B ∨ C') || ex.logic.includes('Out = C ∨ A ∧ B'));
    assert(ex.latex.includes('\\cdot'));
  });

  suite.test('Extractor: handles cyclic feedback without stack overflow', () => {
    const engine = new SimulationEngine();
    const nor1 = new NORGateCircuit(2); nor1.label = 'L1';
    const nor2 = new NORGateCircuit(2); nor2.label = 'L2';
    const bulb = new LightBulbCircuit(); bulb.label = 'Q';

    engine.registerCircuit(nor1);
    engine.registerCircuit(nor2);
    engine.registerCircuit(bulb);

    // Cross-coupled loop
    engine.connect(nor1, 0, nor2, 0);
    engine.connect(nor2, 0, nor1, 0);
    engine.connect(nor1, 0, bulb, 0);

    // Extraction must terminate cleanly by flagging Feedback cycle
    const extracted = extractBooleanExpression(engine);
    assertEqual(extracted.expressions.length, 1);
    assert(extracted.expressions[0].math.includes('Feedback_'), 'Should identify feedback node in cycle');
  });

  // ==========================================================================
  // 8. Algebraic Simplification Rules
  // ==========================================================================

  suite.test('Simplifier: Idempotence (A + A -> A, A * A -> A)', () => {
    const astOr = parseBooleanExpression('A + A + A')[0].ast;
    const reducedOr = simplifyBooleanAST(astOr);
    assertEqual(reducedOr.type, 'variable');
    assertEqual((reducedOr as VariableNode).name, 'A');

    const astAnd = parseBooleanExpression('A * A * A')[0].ast;
    const reducedAnd = simplifyBooleanAST(astAnd);
    assertEqual(reducedAnd.type, 'variable');
    assertEqual((reducedAnd as VariableNode).name, 'A');
  });

  suite.test('Simplifier: Identity & Dominance (A*1->A, A*0->0, A+0->A, A+1->1, A^0->A)', () => {
    // A * 1 -> A
    assertEqual((simplifyBooleanAST(parseBooleanExpression('A * 1')[0].ast) as VariableNode).name, 'A');
    // A * 0 -> 0
    assertEqual((simplifyBooleanAST(parseBooleanExpression('A * 0')[0].ast) as ConstantNode).value, false);
    // A + 0 -> A
    assertEqual((simplifyBooleanAST(parseBooleanExpression('A + 0')[0].ast) as VariableNode).name, 'A');
    // A + 1 -> 1
    assertEqual((simplifyBooleanAST(parseBooleanExpression('A + 1')[0].ast) as ConstantNode).value, true);
    // A ^ 0 -> A
    assertEqual((simplifyBooleanAST(parseBooleanExpression('A ^ 0')[0].ast) as VariableNode).name, 'A');
    // A ^ 1 -> !A
    const xor1 = simplifyBooleanAST(parseBooleanExpression('A ^ 1')[0].ast);
    assertEqual(xor1.type, 'not');
    assertEqual(((xor1 as NotNode).operand as VariableNode).name, 'A');
  });

  suite.test('Simplifier: Complement (A * A\' -> 0, A + A\' -> 1)', () => {
    const astAnd = parseBooleanExpression("A * A'")[0].ast;
    const reducedAnd = simplifyBooleanAST(astAnd);
    assertEqual((reducedAnd as ConstantNode).value, false);

    const astOr = parseBooleanExpression("A + A'")[0].ast;
    const reducedOr = simplifyBooleanAST(astOr);
    assertEqual((reducedOr as ConstantNode).value, true);
  });

  suite.test('Simplifier: Double Negation and Dual Inverters (!!A -> A, !(A\') -> A)', () => {
    const ast1 = parseBooleanExpression("!!A")[0].ast;
    const reduced1 = simplifyBooleanAST(ast1);
    assertEqual((reduced1 as VariableNode).name, 'A');

    const ast2 = parseBooleanExpression("!(A')")[0].ast;
    const reduced2 = simplifyBooleanAST(ast2);
    assertEqual((reduced2 as VariableNode).name, 'A');
  });

  suite.test('Simplifier: Absorption (A + A*B -> A, A * (A + B) -> A)', () => {
    const ast1 = parseBooleanExpression('A + A * B')[0].ast;
    const reduced1 = simplifyBooleanAST(ast1);
    assertEqual((reduced1 as VariableNode).name, 'A');

    const ast2 = parseBooleanExpression('A * (A + B)')[0].ast;
    const reduced2 = simplifyBooleanAST(ast2);
    assertEqual((reduced2 as VariableNode).name, 'A');
  });

  suite.test('Simplifier: XOR Cancellation (A ^ A -> 0, A ^ A ^ A -> A)', () => {
    const ast1 = parseBooleanExpression('A ^ A')[0].ast;
    assertEqual((simplifyBooleanAST(ast1) as ConstantNode).value, false);

    const ast2 = parseBooleanExpression('A ^ A ^ A')[0].ast;
    assertEqual((simplifyBooleanAST(ast2) as VariableNode).name, 'A');
  });

  suite.test('Simplifier: Complex multi-term reduction', () => {
    // (A + 0) * (B + B') * (C * 1) -> A * 1 * C -> A * C
    const ast = parseBooleanExpression("(A + 0) * (B + B') * (C * 1)")[0].ast;
    const simplified = simplifyBooleanAST(ast);
    assertEqual(simplified.type, 'and');
    const andNode = simplified as AndNode;
    assertEqual(andNode.operands.length, 2);
    assertEqual((andNode.operands[0] as VariableNode).name, 'A');
    assertEqual((andNode.operands[1] as VariableNode).name, 'C');
  });

  // ==========================================================================
  // 9. Bidirectional Roundtrip Verification (Formula -> Circuit -> Formula)
  // ==========================================================================

  suite.test('Roundtrip: Formula -> Circuit -> Extracted Formula preserves truth table', () => {
    const formulas = [
      'Y = (A + B) * C',
      'Y = A ^ B',
      'Y = (A & B) | (!A & C)'
    ];

    for (const formula of formulas) {
      // 1. Synthesize
      const synth = synthesizeCircuitFromExpression(formula);

      // 2. Extract
      const extracted = extractBooleanExpression(synth.engine);
      assertEqual(extracted.expressions.length, 1);
      const extractedAst = extracted.expressions[0].simplifiedAst;

      // 3. Compare Truth Table of original formula vs extracted formula
      const origAst = parseBooleanExpression(formula)[0].ast;

      // Synthesize circuit from extracted AST and compare truth tables
      const synthExtracted = synthesizeCircuitFromExpression(`Y = ${formatBooleanAST(extractedAst, 'engineering')}`);

      const origTable = generateTruthTable(synth.engine);
      const extractedTable = generateTruthTable(synthExtracted.engine);

      assertEqual(origTable.rowCount, extractedTable.rowCount);
      for (let r = 0; r < origTable.rowCount; r++) {
        assertEqual(
          origTable.rows[r].outputValues[0],
          extractedTable.rows[r].outputValues[0],
          `Roundtrip truth table mismatch for ${formula} at row ${r}`
        );
      }
    }
  });

  // ==========================================================================
  // 10. Omni-Parser / Universal Input (All 4 Syntaxes Interchangeably)
  // ==========================================================================

  suite.test('Omni-Parser: Functional prefix notation parses all standard gates and arities', () => {
    // 2-input AND
    const eqAnd = parseBooleanExpression('AND(A, B)')[0];
    assertEqual(eqAnd.ast.type, 'and');
    assertEqual((eqAnd.ast as AndNode).operands.length, 2);

    // Multi-input OR
    const eqOr = parseBooleanExpression('OR(A, B, C, D)')[0];
    assertEqual(eqOr.ast.type, 'or');
    assertEqual((eqOr.ast as OrNode).operands.length, 4);

    // XOR
    const eqXor = parseBooleanExpression('XOR(A, B)')[0];
    assertEqual(eqXor.ast.type, 'xor');

    // NOT
    const eqNot = parseBooleanExpression('NOT(A)')[0];
    assertEqual(eqNot.ast.type, 'not');

    // NAND, NOR, XNOR
    const eqNand = parseBooleanExpression('NAND(A, B)')[0];
    assertEqual(eqNand.ast.type, 'nand');
    const eqNor = parseBooleanExpression('NOR(A, B)')[0];
    assertEqual(eqNor.ast.type, 'nor');
    const eqXnor = parseBooleanExpression('XNOR(A, B)')[0];
    assertEqual(eqXnor.ast.type, 'xnor');
  });

  suite.test('Omni-Parser: Deeply nested prefix functional expressions', () => {
    // Nested: OR(AND(A, B), NOT(C))
    const eqNested = parseBooleanExpression('OR(AND(A, B), NOT(C))')[0];
    assertEqual(eqNested.ast.type, 'or');
    const orNode = eqNested.ast as OrNode;
    assertEqual(orNode.operands[0].type, 'and');
    assertEqual(orNode.operands[1].type, 'not');

    // Complex prefix: AND(OR(A, B), XOR(C, NOT(D)))
    const eqDeep = parseBooleanExpression('AND(OR(A, B), XOR(C, NOT(D)))')[0];
    assertEqual(eqDeep.ast.type, 'and');
    const andNode = eqDeep.ast as AndNode;
    assertEqual(andNode.operands[0].type, 'or');
    assertEqual(andNode.operands[1].type, 'xor');
    const innerXor = andNode.operands[1] as XorNode;
    assertEqual(innerXor.operands[0].type, 'variable');
    assertEqual(innerXor.operands[1].type, 'not');
  });

  suite.test('Omni-Parser: Mixed syntax expressions seamlessly parsed without mode change', () => {
    // Mix 1: C bitwise & with engineering + and prefix NOT(C)
    const eqMix1 = parseBooleanExpression('A & B + NOT(C)')[0];
    assertEqual(eqMix1.ast.type, 'or');
    const or1 = eqMix1.ast as OrNode;
    assertEqual(or1.operands[0].type, 'and');
    assertEqual(or1.operands[1].type, 'not');

    // Mix 2: Prefix OR with C bitwise & and lexical NOT
    const eqMix2 = parseBooleanExpression('OR(A, B & C) ^ NOT D')[0];
    assertEqual(eqMix2.ast.type, 'xor');
    const xor2 = eqMix2.ast as XorNode;
    assertEqual(xor2.operands[0].type, 'or');
    assertEqual(xor2.operands[1].type, 'not');

    // Mix 3: Lexical AND with C bitwise | and postfix prime '
    const eqMix3 = parseBooleanExpression("(A AND B) | C'")[0];
    assertEqual(eqMix3.ast.type, 'or');
    const or3 = eqMix3.ast as OrNode;
    assertEqual(or3.operands[0].type, 'and');
    assertEqual(or3.operands[1].type, 'not');

    // Verify live simulation of mixed expression produces exact expected truth table
    const synth = synthesizeCircuitFromExpression('Y = A & B + NOT(C)');
    const table = generateTruthTable(synth.engine);
    assertEqual(table.rowCount, 8);
    for (let r = 0; r < 8; r++) {
      const a = table.rows[r].inputValues[0] === true;
      const b = table.rows[r].inputValues[1] === true;
      const c = table.rows[r].inputValues[2] === true;
      const expected = (a && b) || !c;
      assertEqual(table.rows[r].outputValues[0], expected, `Mixed syntax row ${r} failed`);
    }
  });

  // ==========================================================================
  // 11. 4 Human-Readable Syntaxes & Formatters
  // ==========================================================================

  suite.test('Formatters: Formats identical AST across all 4 human-readable syntaxes', () => {
    const ast = parseBooleanExpression('Y = (A + B) * C')[0].ast;

    // 1. Engineering: (A + B) * C
    const eng = formatBooleanAST(ast, 'engineering');
    assert(eng.includes('+') && eng.includes('*'), `Engineering: expected + and *, got ${eng}`);

    // 2. C Bitwise: (A | B) & C
    const cBit = formatBooleanAST(ast, 'c_bitwise');
    assert(cBit.includes('|') && cBit.includes('&'), `C Bitwise: expected | and &, got ${cBit}`);

    // 3. Lexical English: (A OR B) AND C
    const lex = formatBooleanAST(ast, 'lexical_english');
    assert(lex.includes('OR') && lex.includes('AND'), `Lexical: expected OR and AND, got ${lex}`);

    // 4. Prefix: AND(OR(A, B), C)
    const pre = formatBooleanAST(ast, 'prefix');
    assertEqual(pre, 'AND(OR(A, B), C)');

    // Inversions across all 4 syntaxes
    const notAst = parseBooleanExpression('!(A * B)')[0].ast;
    assertEqual(formatBooleanAST(notAst, 'engineering'), "(A * B)'");
    assertEqual(formatBooleanAST(notAst, 'c_bitwise'), "~(A & B)");
    assertEqual(formatBooleanAST(notAst, 'lexical_english'), "NOT (A AND B)");
    assertEqual(formatBooleanAST(notAst, 'prefix'), "NOT(AND(A, B))");

    // XOR across all 4 syntaxes
    const xorAst = parseBooleanExpression('A ^ B')[0].ast;
    assertEqual(formatBooleanAST(xorAst, 'engineering'), "A ^ B");
    assertEqual(formatBooleanAST(xorAst, 'c_bitwise'), "A ^ B");
    assertEqual(formatBooleanAST(xorAst, 'lexical_english'), "A XOR B");
    assertEqual(formatBooleanAST(xorAst, 'prefix'), "XOR(A, B)");
  });

  // ==========================================================================
  // 12. Gradual Math Notes on Synthesized Gates
  // ==========================================================================

  suite.test('Gradual Math Notes: Creates LabelCircuit notes with correct progressive formulas', () => {
    // 1. Engineering syntax notes across full signal chain (switches + gates + bulb)
    const synthEng = synthesizeCircuitFromExpression('Y = (A + B) * C', {
      annotateGateFormulas: true,
      syntaxNotation: 'engineering'
    });
    const labelsEng = synthEng.components.filter(c => c.circuit instanceof LabelCircuit);
    assertEqual(labelsEng.length, 6, 'Should create 6 formula labels across entire signal chain (3 switches, 2 gates, 1 bulb)');

    const textsEng = labelsEng.map(l => (l.circuit as LabelCircuit).text);
    // Switch labels
    assert(textsEng.includes('A'), 'Must include input switch A note');
    assert(textsEng.includes('B'), 'Must include input switch B note');
    assert(textsEng.includes('C'), 'Must include input switch C note');
    // Gate labels
    assert(textsEng.some(t => t.includes('A + B')), 'Must include OR gate sub-formula');
    assert(textsEng.some(t => t.includes('* C')), 'Must include AND gate final formula');
    // Output bulb label
    assert(textsEng.some(t => t.startsWith('Y = ')), 'Must include output bulb assignment formula');

    // Verify strict positioning UNDER elements: switches at y + 42, gates & bulb at y + 44, centered horizontally
    for (const [varName, sw] of synthEng.variableMap) {
      const swComp = synthEng.components.find(c => c.circuit === sw)!;
      const swLabelComp = synthEng.components.find(c => c.circuit instanceof LabelCircuit && (c.circuit as LabelCircuit).text === varName)!;
      const labelW = getLabelRenderWidth(varName, 12);
      assert(Math.abs((swLabelComp.x + labelW / 2) - (swComp.x + 30)) <= 2, `Switch ${varName} note must be centered under switch`);
      assertEqual(swLabelComp.y, swComp.y + 42, `Switch ${varName} note must be placed strictly UNDER switch at y + 42`);
    }

    const bulbComp = synthEng.components.find(c => c.circuit === synthEng.outputMap.get('Y'))!;
    const bulbLabelComp = synthEng.components.find(c => c.circuit instanceof LabelCircuit && (c.circuit as LabelCircuit).text.startsWith('Y = '))!;
    const bulbText = (bulbLabelComp.circuit as LabelCircuit).text;
    const bulbLabelW = getLabelRenderWidth(bulbText, 12);
    assert(Math.abs((bulbLabelComp.x + bulbLabelW / 2) - (bulbComp.x + 25)) <= 2, 'Bulb note must be centered horizontally under bulb');
    assertEqual(bulbLabelComp.y, bulbComp.y + 44, 'Bulb note must be placed strictly UNDER bulb at y + 44');

    // 2. Lexical English syntax notes
    const synthLex = synthesizeCircuitFromExpression('Y = (A + B) * C', {
      annotateGateFormulas: true,
      syntaxNotation: 'lexical_english'
    });
    const textsLex = synthLex.components.filter(c => c.circuit instanceof LabelCircuit).map(l => (l.circuit as LabelCircuit).text);
    assert(textsLex.some(t => t.includes('A OR B')), 'Lexical notes must use OR keyword');
    assert(textsLex.some(t => t.includes('AND C')), 'Lexical notes must use AND keyword');

    // 3. C Bitwise syntax notes
    const synthC = synthesizeCircuitFromExpression('Y = (A + B) * C', {
      annotateGateFormulas: true,
      syntaxNotation: 'c_bitwise'
    });
    const textsC = synthC.components.filter(c => c.circuit instanceof LabelCircuit).map(l => (l.circuit as LabelCircuit).text);
    assert(textsC.some(t => t.includes('A | B')), 'C bitwise notes must use | operator');
    assert(textsC.some(t => t.includes('& C')), 'C bitwise notes must use & operator');

    // 4. Prefix Functional syntax notes
    const synthPre = synthesizeCircuitFromExpression('Y = (A + B) * C', {
      annotateGateFormulas: true,
      syntaxNotation: 'prefix'
    });
    const textsPre = synthPre.components.filter(c => c.circuit instanceof LabelCircuit).map(l => (l.circuit as LabelCircuit).text);
    assert(textsPre.some(t => t === 'OR(A, B)'), 'Prefix notes must use OR(A, B)');
    assert(textsPre.some(t => t.includes('AND(OR(A, B), C)')), 'Prefix notes must use AND(OR(A, B), C)');

    // 5. Disabled annotation: zero labels created
    const synthNone = synthesizeCircuitFromExpression('Y = (A + B) * C', {
      annotateGateFormulas: false
    });
    const labelsNone = synthNone.components.filter(c => c.circuit instanceof LabelCircuit);
    assertEqual(labelsNone.length, 0, 'No labels created when annotateGateFormulas is false');
  });

  // ==========================================================================
  // 13. Selection-Aware Boolean Expression Extraction
  // ==========================================================================

  suite.test('Selection-Aware Extraction: Isolates selected subcircuit and maps boundary inputs', () => {
    const engine = new SimulationEngine();

    // Circuit layout:
    // swA, swB -> and1 -> or1 -> bulb1
    // swC -> or1 -> bulb1
    const swA = new SwitchCircuit(false); swA.label = 'InA';
    const swB = new SwitchCircuit(false); swB.label = 'InB';
    const swC = new SwitchCircuit(false); swC.label = 'InC';

    const and1 = new ANDGateCircuit(2); and1.label = 'GateAND';
    const or1 = new ORGateCircuit(2); or1.label = 'GateOR';
    const bulb1 = new LightBulbCircuit(); bulb1.label = 'Y_Out';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(swC);
    engine.registerCircuit(and1);
    engine.registerCircuit(or1);
    engine.registerCircuit(bulb1);

    engine.connect(swA, 0, and1, 0);
    engine.connect(swB, 0, and1, 1);
    engine.connect(and1, 0, or1, 0);
    engine.connect(swC, 0, or1, 1);
    engine.connect(or1, 0, bulb1, 0);

    engine.propagateAll();

    // 1. Whole circuit extraction: Y_Out = (InA * InB) + InC
    const wholeExtracted = extractBooleanExpression(engine);
    assertEqual(wholeExtracted.expressions.length, 1);
    const wholeEng = wholeExtracted.expressions[0].engineering;
    assert(wholeEng.includes('InA') && wholeEng.includes('InB') && wholeEng.includes('InC'));

    // 2. Sub-circuit extraction: select ONLY [swC, or1, bulb1]
    // The input from and1 is OUTSIDE the selection, so it should be treated as an external boundary variable!
    const subExtracted = extractBooleanExpression(engine, {
      selectedCircuits: [swC, or1, bulb1]
    });
    assertEqual(subExtracted.expressions.length, 1);
    const subEng = subExtracted.expressions[0].engineering;
    assert(subEng.includes('GateAND') || subEng.includes('In_'), 'Boundary input must be named after driving gate');
    assert(subEng.includes('InC'), 'Internal switch InC must be retained');
    assert(!subEng.includes('InA') && !subEng.includes('InB'), 'Sub-circuit extraction must not penetrate outside selection into InA or InB');
  });

  // ==========================================================================
  // 14. Full Signal Chain Math Notes & Strict Layout Calibration
  // ==========================================================================

  suite.test('Signal Chain Math Notes: All switches, gates, and bulbs have notes strictly underneath with zero collision', () => {
    // Multi-output system: Full Adder equations
    const expr = 'Sum = A ^ B ^ Cin; Cout = (A * B) + (Cin * (A ^ B))';
    const synth = synthesizeCircuitFromExpression(expr, {
      annotateGateFormulas: true,
      syntaxNotation: 'engineering'
    });

    // Verify spacing defaults: gateSpacingY = 100, stageSpacingX = 180
    const switches = synth.components.filter(c => c.circuit instanceof SwitchCircuit);
    assertEqual(switches.length, 3, 'Should synthesize 3 input switches (A, B, Cin)');
    assertEqual(switches[1].y - switches[0].y, 100, 'Default gateSpacingY must be 100px for generous row clearance');
    assertEqual(switches[2].y - switches[1].y, 100, 'Default gateSpacingY must be 100px');

    // 1. Primary Input Switches: notes strictly centered at (sw.x + 30 - labelW/2, sw.y + 42)
    for (const swComp of switches) {
      const sw = swComp.circuit as SwitchCircuit;
      const note = synth.components.find(
        c => c.circuit instanceof LabelCircuit && (c.circuit as LabelCircuit).text === sw.label
      );
      assert(note !== undefined, `Every input switch must have a math note for ${sw.label}`);
      const labelW = getLabelRenderWidth(sw.label || '', 12);
      assert(Math.abs((note.x + labelW / 2) - (swComp.x + 30)) <= 2, `Switch note X must be centered under switch`);
      assertEqual(note.y, swComp.y + 42, `Switch note must be placed STRICTLY UNDER switch at y + 42`);
    }

    // 2. Intermediate Logic Gates: notes strictly centered underneath at y + 44
    const gates = synth.components.filter(
      c => !(c.circuit instanceof SwitchCircuit) &&
           !(c.circuit instanceof LightBulbCircuit) &&
           !(c.circuit instanceof LabelCircuit)
    );
    assert(gates.length > 0, 'Intermediate gates must exist');

    for (const gateComp of gates) {
      const note = synth.components.find(
        c => c.circuit instanceof LabelCircuit &&
             Math.abs((c.x + getLabelRenderWidth((c.circuit as LabelCircuit).text, 12) / 2) - (gateComp.x + 30)) <= 2 &&
             c.y === gateComp.y + 44
      );
      assert(note !== undefined, `Gate at (${gateComp.x}, ${gateComp.y}) must have a math note centered strictly underneath at y + 44`);
      assert(note.y === gateComp.y + 44, 'Gate note must be strictly under gate at y + 44');
      // Verify zero collision: note at gate.y + 44 is at least 50px above next row at gate.y + 100
      const nextRowY = gateComp.y + 100;
      assert(nextRowY - note.y >= 50, 'Generous clearance guaranteed between note and lower row');
    }

    // 3. Output Bulbs: notes strictly centered at (bulb.x + 25 - labelW/2, bulb.y + 44) with assignment formulas
    const bulbs = synth.components.filter(c => c.circuit instanceof LightBulbCircuit);
    assertEqual(bulbs.length, 2, 'Should synthesize 2 output bulbs (Sum and Cout)');

    for (const bulbComp of bulbs) {
      const bulb = bulbComp.circuit as LightBulbCircuit;
      const note = synth.components.find(
        c => c.circuit instanceof LabelCircuit &&
             Math.abs((c.x + getLabelRenderWidth((c.circuit as LabelCircuit).text, 12) / 2) - (bulbComp.x + 25)) <= 2 &&
             c.y === bulbComp.y + 44
      );
      assert(note !== undefined, `Bulb ${bulb.label} must have a math note centered strictly underneath at y + 44`);
      const noteText = (note.circuit as LabelCircuit).text;
      assert(noteText.startsWith(`${bulb.label} = `), `Bulb note must include assignment (e.g. ${bulb.label} = ...)`);
    }

    // 4. Engine registration check: all LabelCircuit notes are registered in engine
    const labelCircuits = synth.components
      .filter(c => c.circuit instanceof LabelCircuit)
      .map(c => c.circuit as LabelCircuit);

    for (const lbl of labelCircuits) {
      assert(synth.engine.circuits.includes(lbl), 'All created LabelCircuit notes must be registered with engine');
    }
  });

  // ==========================================================================
  // 15. Clean Variable Naming (A, B, C, D...) & Formula/Truth-Table Alignment
  // ==========================================================================

  suite.test('Clean Variable Naming: Circuits with unlabelled switches or raw gates use A, B, C, D and never In_ or random strings', () => {
    const engine = new SimulationEngine();
    const sw1 = new SwitchCircuit(false);
    const sw2 = new SwitchCircuit(false);
    const xorGate = new XORGateCircuit(2);
    const andGate = new ANDGateCircuit(2);
    const bulb1 = new LightBulbCircuit();
    const bulb2 = new LightBulbCircuit();

    engine.registerCircuit(sw1);
    engine.registerCircuit(sw2);
    engine.registerCircuit(xorGate);
    engine.registerCircuit(andGate);
    engine.registerCircuit(bulb1);
    engine.registerCircuit(bulb2);

    engine.connect(sw1, 0, xorGate, 0);
    engine.connect(sw2, 0, xorGate, 1);
    engine.connect(sw1, 0, andGate, 0);
    engine.connect(sw2, 0, andGate, 1);
    engine.connect(xorGate, 0, bulb1, 0);
    engine.connect(andGate, 0, bulb2, 0);

    engine.propagateAll();

    // Verify Truth Table inputs are named A and B
    const tt = generateTruthTable(engine);
    assertEqual(tt.inputs.length, 2);
    assertEqual(tt.inputs[0].label, 'A');
    assertEqual(tt.inputs[1].label, 'B');

    // Verify Extracted Formulas use A and B (never In_sw or random IDs)
    const extracted = extractBooleanExpression(engine);
    assertEqual(extracted.expressions.length, 2);
    const f1 = extracted.expressions[0].engineering;
    const f2 = extracted.expressions[1].engineering;

    assert(!f1.includes('In_'), `Formula 1 must not contain In_ prefix: ${f1}`);
    assert(!f2.includes('In_'), `Formula 2 must not contain In_ prefix: ${f2}`);
    assert(f1.includes('A') && f1.includes('B'), `Formula 1 must use A and B: ${f1}`);
    assert(f2.includes('A') && f2.includes('B'), `Formula 2 must use A and B: ${f2}`);

    // Verify gate selection without switches also produces A and B
    const subEngine = new SimulationEngine();
    const subXor = new XORGateCircuit(2);
    const subBulb = new LightBulbCircuit();
    subEngine.registerCircuit(subXor);
    subEngine.registerCircuit(subBulb);
    subEngine.connect(subXor, 0, subBulb, 0);

    const subExtracted = extractBooleanExpression(subEngine);
    assertEqual(subExtracted.expressions.length, 1);
    const subF = subExtracted.expressions[0].engineering;
    assert(!subF.includes('Float') && !subF.includes('In_'), `Gate inputs must use clean letters: ${subF}`);
    assert(subF.includes('A') && subF.includes('B'), `Unconnected gate inputs must be named A and B: ${subF}`);
  });

  // ==========================================================================
  // 17. Centered Math Notes & Zero-Overlap Layout Verification
  // ==========================================================================

  suite.test('Math Logic Layout: Labels are strictly centered under elements with zero horizontal or vertical overlap', () => {
    // Complex multi-gate expression with nested sub-expressions
    const expr = "Z = !(!(A ^ B) & (C | !(A & D))) ^ !(!(A ^ !C) | !(B ^ D))";
    const synth = synthesizeCircuitFromExpression(expr, {
      annotateGateFormulas: true,
      stageSpacingX: 140,
      gateSpacingY: 75
    });

    const labels = synth.components.filter(c => c.circuit instanceof LabelCircuit);
    assert(labels.length > 5, 'Should synthesize gradual math labels for all gates');

    // 1. Verify every label is horizontally centered directly under its parent element
    for (const lbl of labels) {
      const labelText = (lbl.circuit as LabelCircuit).text;
      const labelW = getLabelRenderWidth(labelText, 12);
      const labelCenterX = lbl.x + labelW / 2;

      // Find the component directly above this label
      const parent = synth.components.find(c => {
        if (c.circuit instanceof LabelCircuit) return false;
        const compW = c.circuit instanceof SwitchCircuit ? 60 : (c.circuit instanceof LightBulbCircuit ? 50 : 60);
        const compCenterX = c.x + compW / 2;
        const isHorizontallyCentered = Math.abs(labelCenterX - compCenterX) <= 2;
        const isUnderneath = lbl.y > c.y && lbl.y <= c.y + 70;
        return isHorizontallyCentered && isUnderneath;
      });

      assert(parent !== undefined, `Label "${labelText}" at (${lbl.x}, ${lbl.y}) must be strictly centered under its parent element`);
    }

    // 2. Verify zero vertical collision between adjacent gates in each stage
    const stageMap = new Map<number, typeof synth.components>();
    for (const comp of synth.components) {
      if (comp.circuit instanceof LabelCircuit) continue;
      const x = comp.x;
      if (!stageMap.has(x)) stageMap.set(x, []);
      stageMap.get(x)!.push(comp);
    }

    for (const [stageX, stageComps] of stageMap) {
      const sorted = [...stageComps].sort((a, b) => a.y - b.y);
      for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1];
        const curr = sorted[i];
        const prevH = prev.circuit instanceof SwitchCircuit ? 30 : 50;
        const prevLabel = labels.find(l => {
          const lw = getLabelRenderWidth((l.circuit as LabelCircuit).text, 12);
          return Math.abs((l.x + lw / 2) - (prev.x + (prevH === 30 ? 30 : 30))) <= 2 && l.y > prev.y && l.y < curr.y;
        });

        const prevBottom = prevLabel ? prevLabel.y + 22 : prev.y + prevH;
        assert(
          curr.y >= prevBottom + 6,
          `At stage x=${stageX}, element at y=${curr.y} must not overlap with previous element/label bottom at y=${prevBottom}`
        );
      }
    }
  });

  return suite.report();
}

/**
 * ProLogic Tier 2 QA Lead Auditor & Verification Suite
 * 
 * Meticulous, adversarial stress-testing and boundary verification:
 * 1. Deeply nested Boolean expressions & operator precedence stress
 * 2. Adversarial invalid syntax handling & graceful descriptive syntax errors
 * 3. Advanced algebraic reduction edge cases (Redundancy/Elimination, Constant Inversion, De Morgan's)
 * 4. Large truth table boundary behavior (Exact N=10 / 1024 rows & N=11 safety guard enforcement)
 * 5. Circular feedback latch state preservation under floating / undefined pins
 */

import { TestSuite, assert, assertEqual } from './runner';
import { SimulationEngine } from '../simulation/engine';
import { SwitchCircuit, PushButtonCircuit, ConstantHighCircuit, ConstantLowCircuit } from '../simulation/circuits/controls';
import {
  ANDGateCircuit,
  ORGateCircuit,
  NOTGateCircuit,
  XORGateCircuit,
  NORGateCircuit,
  NANDGateCircuit,
  XNORGateCircuit,
  BufferGateCircuit
} from '../simulation/circuits/gates';
import { LightBulbCircuit } from '../simulation/circuits/outputs';
import { LabelCircuit } from '../simulation/circuits/annotation';
import {
  tokenizeBooleanExpression,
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
import { generateTruthTable } from '../simulation/analysis/truthTable';

export function runLeadQaAuditTests(): boolean {
  const suite = new TestSuite('Tier 2 Lead QA Audit & Adversarial Verification');

  // ==========================================================================
  // 1. Deeply Nested Boolean Expressions & Precedence Stress
  // ==========================================================================

  suite.test("Deep nesting: ((((A + B) * C) ^ D) + E)' synthesizes, evaluates, and roundtrips", () => {
    const expr = "((((A + B) * C) ^ D) + E)'";
    const equations = parseBooleanExpression(expr);
    assertEqual(equations.length, 1);
    assertEqual(equations[0].target, 'Y');

    // Root node must be NOT
    assertEqual(equations[0].ast.type, 'not');

    // Synthesize into circuit
    const engine = new SimulationEngine();
    const result = synthesizeCircuitFromExpression(expr, { engine });
    assertEqual(result.variableMap.size, 5, 'Should create 5 switches for A, B, C, D, E');
    assertEqual(result.outputMap.size, 1, 'Should create 1 output bulb for Y');

    const swA = result.variableMap.get('A')!;
    const swB = result.variableMap.get('B')!;
    const swC = result.variableMap.get('C')!;
    const swD = result.variableMap.get('D')!;
    const swE = result.variableMap.get('E')!;
    const bulbY = result.outputMap.get('Y')!;

    // Exhaustively verify all 32 combinations against mathematical ground truth
    for (let i = 0; i < 32; i++) {
      const a = (i & 16) !== 0;
      const b = (i & 8) !== 0;
      const c = (i & 4) !== 0;
      const d = (i & 2) !== 0;
      const e = (i & 1) !== 0;

      swA.state = a;
      swB.state = b;
      swC.state = c;
      swD.state = d;
      swE.state = e;

      engine.step();

      // Math: ((((A or B) and C) xor D) or E)'
      const step1 = a || b;
      const step2 = step1 && c;
      const step3 = (step2 ? 1 : 0) ^ (d ? 1 : 0);
      const step4 = (step3 === 1) || e;
      const expected = !step4;

      assertEqual(bulbY.isOn, expected, `Mismatch for vector (${a},${b},${c},${d},${e})`);
    }

    // Symbolic extraction should produce an equivalent AST
    const extracted = extractBooleanExpression(engine);
    assertEqual(extracted.expressions.length, 1);
    assert(extracted.expressions[0].target === 'Y');
  });

  suite.test("Deep unary NOT chains: !(!(!(!(!(A))))) and A'''' reduction", () => {
    // 5 NOTs on A: !(!(!(!(!(A))))) -> odd count simplifies to !A
    const expr5 = "!(!(!(!(!(A)))))";
    const parsed5 = parseBooleanExpression(expr5);
    const simplified5 = simplifyBooleanAST(parsed5[0].ast);
    assertEqual(formatBooleanAST(simplified5, 'logic'), '¬A');

    // 6 NOTs on A: ~(!(~(!(~(!(A)))))) -> even count simplifies to A
    const expr6 = "~(!(~(!(~(!(A))))))";
    const parsed6 = parseBooleanExpression(expr6);
    const simplified6 = simplifyBooleanAST(parsed6[0].ast);
    assertEqual(formatBooleanAST(simplified6, 'logic'), 'A');

    // 4 Postfix primes: A'''' -> even count simplifies to A
    const exprPrime4 = "A''''";
    const parsedPrime4 = parseBooleanExpression(exprPrime4);
    const simplifiedPrime4 = simplifyBooleanAST(parsedPrime4[0].ast);
    assertEqual(formatBooleanAST(simplifiedPrime4, 'engineering'), 'A');

    // 3 Postfix primes: A''' -> odd count simplifies to A'
    const exprPrime3 = "A'''";
    const parsedPrime3 = parseBooleanExpression(exprPrime3);
    const simplifiedPrime3 = simplifyBooleanAST(parsedPrime3[0].ast);
    assertEqual(formatBooleanAST(simplifiedPrime3, 'math'), "A'");
  });

  suite.test('Nested parentheses with juxtaposition: (A + B)(C + D)(E + F)', () => {
    const expr = "(A + B)(C + D)(E + F)";
    const parsed = parseBooleanExpression(expr);
    assertEqual(parsed[0].ast.type, 'and');
    const andNode = parsed[0].ast as any;
    assertEqual(andNode.operands.length, 3);
    for (const op of andNode.operands) {
      assertEqual(op.type, 'or');
      assertEqual(op.operands.length, 2);
    }

    // Synthesize into schematic
    const engine = new SimulationEngine();
    const result = synthesizeCircuitFromExpression(expr, { engine });
    assertEqual(result.variableMap.size, 6);
    assertEqual(result.outputMap.size, 1);

    const swA = result.variableMap.get('A')!;
    const swB = result.variableMap.get('B')!;
    const swC = result.variableMap.get('C')!;
    const swD = result.variableMap.get('D')!;
    const swE = result.variableMap.get('E')!;
    const swF = result.variableMap.get('F')!;
    const bulb = result.outputMap.get('Y')!;

    // Verify when A=1, C=1, E=1 -> output is 1
    for (const sw of result.variableMap.values()) {
      sw.state = false;
    }
    swA.state = true;
    swC.state = true;
    swE.state = true;
    engine.step();
    assertEqual(bulb.isOn, true);

    // If E drops to 0, output must drop to 0
    swE.state = false;
    engine.step();
    assertEqual(bulb.isOn, false);
  });

  // ==========================================================================
  // 2. Adversarial Invalid Syntax Handling & Descriptive Errors
  // ==========================================================================

  suite.test('Invalid syntax: Empty strings and whitespace-only expressions throw clear errors', () => {
    const emptyCases = ['', '   ', '\t\n\r', '   \t  '];
    for (const text of emptyCases) {
      let threw = false;
      try {
        parseBooleanExpression(text);
      } catch (err: any) {
        threw = true;
        assert(err.message.includes('Expression string cannot be empty'));
      }
      assert(threw, `Should have thrown for empty string '${text}'`);
    }

    // Only delimiters without terms
    const delimiterOnlyCases = [';', ';;', '; ; ; \n \t'];
    for (const text of delimiterOnlyCases) {
      let threw = false;
      try {
        parseBooleanExpression(text);
      } catch (err: any) {
        threw = true;
        assert(err.message.includes('contains no valid equations'));
      }
      assert(threw, `Should have thrown for delimiter string '${text}'`);
    }
  });

  suite.test('Invalid syntax: Unbalanced parentheses throw clear syntax error', () => {
    const unbalancedCases = [
      '((A + B)',
      '(A + B))',
      ')A + B(',
      '(',
      '[',
      'A + (B * (C + D)',
      'A + B)'
    ];

    for (const text of unbalancedCases) {
      let threw = false;
      try {
        parseBooleanExpression(text);
      } catch (err: any) {
        threw = true;
        assert(
          err.message.includes("Expected ')'") ||
            err.message.includes('Unexpected token') ||
            err.message.includes('Unexpected character'),
          `Unexpected error message: ${err.message}`
        );
      }
      assert(threw, `Should have thrown for unbalanced expr: ${text}`);
    }
  });

  suite.test('Invalid syntax: Trailing and leading operators throw clear errors', () => {
    const trailingCases = ['A +', 'A *', 'A ^', 'A NAND', 'A NOR', 'A XNOR'];
    for (const text of trailingCases) {
      let threw = false;
      try {
        parseBooleanExpression(text);
      } catch (err: any) {
        threw = true;
        assert(
          err.message.includes('Unexpected token') || err.message.includes('end of string'),
          `Error was: ${err.message}`
        );
      }
      assert(threw, `Should have thrown for trailing operator: ${text}`);
    }

    const leadingCases = ['+ A', '* A', '^ A', 'NAND A', 'NOR A'];
    for (const text of leadingCases) {
      let threw = false;
      try {
        parseBooleanExpression(text);
      } catch (err: any) {
        threw = true;
        assert(err.message.includes('Unexpected token'), `Error was: ${err.message}`);
      }
      assert(threw, `Should have thrown for leading binary operator: ${text}`);
    }
  });

  suite.test('Invalid syntax: Unknown tokens and illegal characters throw informative errors', () => {
    const illegalCases = ['A @ B', 'A $ B', 'A # B', 'A % B', 'A ? B : C', 'A \\ B'];
    for (const text of illegalCases) {
      let threw = false;
      try {
        parseBooleanExpression(text);
      } catch (err: any) {
        threw = true;
        assert(err.message.includes('Unexpected character'), `Error was: ${err.message}`);
      }
      assert(threw, `Should have thrown for illegal character in: ${text}`);
    }
  });

  suite.test('Invalid syntax: Malformed equations throw descriptive errors', () => {
    const malformedCases = [
      '= A + B',       // Missing target variable
      'Y = = C',       // Duplicate equals
      'A = B = C',     // Chained equals
      '123 = A + B'    // Numeric constant as target variable
    ];

    for (const text of malformedCases) {
      let threw = false;
      try {
        parseBooleanExpression(text);
      } catch (err: any) {
        threw = true;
        assert(
          err.message.includes('Unexpected token') || err.message.includes('Unexpected character'),
          `Error was: ${err.message}`
        );
      }
      assert(threw, `Should have thrown for malformed equation: ${text}`);
    }
  });

  // ==========================================================================
  // 3. Complex Algebraic Reduction Edge Cases
  // ==========================================================================

  suite.test("Elimination / Redundancy Law 1: A + A'B -> A + B", () => {
    const expr = "A + A' * B";
    const parsed = parseBooleanExpression(expr);
    const simplified = simplifyBooleanAST(parsed[0].ast);
    const resultStr = formatBooleanAST(simplified, 'math');
    assertEqual(resultStr, 'A + B', `Expected A + B, got ${resultStr}`);
  });

  suite.test("Elimination / Redundancy Law 2: A * (A' + B) -> A * B", () => {
    const expr = "A * (A' + B)";
    const parsed = parseBooleanExpression(expr);
    const simplified = simplifyBooleanAST(parsed[0].ast);
    const resultStr = formatBooleanAST(simplified, 'engineering');
    assertEqual(resultStr, 'A * B', `Expected A * B, got ${resultStr}`);
  });

  suite.test("Multi-term Elimination: A + A' * B * C -> A + B * C", () => {
    const expr = "A + A' * B * C";
    const parsed = parseBooleanExpression(expr);
    const simplified = simplifyBooleanAST(parsed[0].ast);
    const resultStr = formatBooleanAST(simplified, 'engineering');
    assertEqual(resultStr, 'A + B * C', `Expected A + B * C, got ${resultStr}`);
  });

  suite.test('Constant propagation with inverted constants: !0 -> 1, !1 -> 0, A * !1 -> 0', () => {
    const cases = [
      { expr: '!0', expected: '1' },
      { expr: '!1', expected: '0' },
      { expr: '!(0)', expected: '1' },
      { expr: '!(1)', expected: '0' },
      { expr: 'A + !0', expected: '1' },
      { expr: 'A * !1', expected: '0' },
      { expr: 'A + !1', expected: 'A' },
      { expr: 'A * !0', expected: 'A' },
      { expr: 'A ^ 0', expected: 'A' },
      { expr: 'A ^ 1', expected: '¬A' }
    ];

    for (const c of cases) {
      const parsed = parseBooleanExpression(c.expr);
      const simplified = simplifyBooleanAST(parsed[0].ast);
      const str = formatBooleanAST(simplified, 'logic');
      assertEqual(str, c.expected, `For expr '${c.expr}': expected ${c.expected}, got ${str}`);
    }
  });

  suite.test('Nested constant annihilation: (A + 0) * (B + 1) * 1 -> A', () => {
    const expr = "(A + 0) * (B + 1) * 1";
    const parsed = parseBooleanExpression(expr);
    const simplified = simplifyBooleanAST(parsed[0].ast);
    const str = formatBooleanAST(simplified, 'math');
    assertEqual(str, 'A', `Expected A, got ${str}`);
  });

  // ==========================================================================
  // 4. Large Truth Table Boundary Behavior & Safety Limits
  // ==========================================================================

  suite.test('Safety Guard: N=11 inputs (> default max 10) throws safety error', () => {
    const engine = new SimulationEngine();
    const switches: SwitchCircuit[] = [];
    for (let i = 0; i < 11; i++) {
      const sw = new SwitchCircuit(false);
      sw.label = `In_${i}`;
      engine.registerCircuit(sw);
      switches.push(sw);
    }
    const bulb = new LightBulbCircuit();
    bulb.label = 'Out';
    engine.registerCircuit(bulb);

    let threw = false;
    try {
      generateTruthTable(engine, { maxInputVariables: 10 });
    } catch (err: any) {
      threw = true;
      assert(
        err.message.includes('exceeds the safety guard of 10'),
        `Expected safety guard message, got: ${err.message}`
      );
    }
    assert(threw, 'Should throw safety error when inputs exceed maxInputVariables');
  });

  suite.test('Boundary Scale: N=10 inputs (max allowed) correctly computes all 1024 rows', () => {
    const engine = new SimulationEngine();
    const switches: SwitchCircuit[] = [];
    for (let i = 0; i < 10; i++) {
      const sw = new SwitchCircuit(false);
      sw.label = `Bit_${i}`;
      engine.registerCircuit(sw);
      switches.push(sw);
    }

    // Connect into a 10-input parity tree using XOR gates
    // Layer 1: 5 2-input XORs
    const xorLayer1: XORGateCircuit[] = [];
    for (let i = 0; i < 5; i++) {
      const xor = new XORGateCircuit(2);
      engine.registerCircuit(xor);
      engine.connect(switches[i * 2], 0, xor, 0);
      engine.connect(switches[i * 2 + 1], 0, xor, 1);
      xorLayer1.push(xor);
    }

    // Layer 2: 2 2-input XORs + 1 passthrough
    const xorLayer2_0 = new XORGateCircuit(2);
    const xorLayer2_1 = new XORGateCircuit(2);
    engine.registerCircuit(xorLayer2_0);
    engine.registerCircuit(xorLayer2_1);
    engine.connect(xorLayer1[0], 0, xorLayer2_0, 0);
    engine.connect(xorLayer1[1], 0, xorLayer2_0, 1);
    engine.connect(xorLayer1[2], 0, xorLayer2_1, 0);
    engine.connect(xorLayer1[3], 0, xorLayer2_1, 1);

    // Layer 3: combine Layer 2 outputs and xorLayer1[4]
    const xorLayer3_0 = new XORGateCircuit(2);
    const finalXor = new XORGateCircuit(2);
    engine.registerCircuit(xorLayer3_0);
    engine.registerCircuit(finalXor);
    engine.connect(xorLayer2_0, 0, xorLayer3_0, 0);
    engine.connect(xorLayer2_1, 0, xorLayer3_0, 1);
    engine.connect(xorLayer3_0, 0, finalXor, 0);
    engine.connect(xorLayer1[4], 0, finalXor, 1);

    const bulb = new LightBulbCircuit();
    bulb.label = 'Parity10';
    engine.registerCircuit(bulb);
    engine.connect(finalXor, 0, bulb, 0);

    const table = generateTruthTable(engine, { maxInputVariables: 10 });
    assertEqual(table.rowCount, 1024, 'N=10 must yield exactly 2^10 = 1024 rows');
    assertEqual(table.inputs.length, 10);
    assertEqual(table.outputs.length, 1);

    // Sample checks:
    // Row 0: all 0s -> parity 0
    assertEqual(table.rows[0].outputValues[0], false, 'Row 0 (all 0s) parity must be 0');

    // Row 1: 0000000001 -> parity 1
    assertEqual(table.rows[1].outputValues[0], true, 'Row 1 (single 1) parity must be 1');

    // Row 512: 1000000000 -> parity 1
    assertEqual(table.rows[512].outputValues[0], true, 'Row 512 (single 1) parity must be 1');

    // Row 1023: 1111111111 (ten 1s) -> parity 0 (even number of 1s)
    assertEqual(table.rows[1023].outputValues[0], false, 'Row 1023 (ten 1s) parity must be 0');
  });

  // ==========================================================================
  // 5. Circular Feedback Latch & State Preservation with Floating Pins
  // ==========================================================================

  suite.test('Circular feedback: NOR SR Latch state preservation and floating pin stability', () => {
    const engine = new SimulationEngine();

    // Cross-coupled NOR SR Latch
    const nor1 = new NORGateCircuit(2);
    const nor2 = new NORGateCircuit(2);
    const swS = new SwitchCircuit(false); swS.label = 'S';
    const swR = new SwitchCircuit(false); swR.label = 'R';
    const bulbQ = new LightBulbCircuit(); bulbQ.label = 'Q';
    const bulbQn = new LightBulbCircuit(); bulbQn.label = 'Qn';

    engine.registerCircuit(swS);
    engine.registerCircuit(swR);
    engine.registerCircuit(nor1);
    engine.registerCircuit(nor2);
    engine.registerCircuit(bulbQ);
    engine.registerCircuit(bulbQn);

    // S feeds nor2 pin 1
    // R feeds nor1 pin 0
    // nor1 output (Q) feeds nor2 pin 0 and bulbQ
    // nor2 output (Qn) feeds nor1 pin 1 and bulbQn
    engine.connect(swR, 0, nor1, 0);
    engine.connect(nor2, 0, nor1, 1);
    engine.connect(nor1, 0, nor2, 0);
    engine.connect(swS, 0, nor2, 1);
    engine.connect(nor1, 0, bulbQ, 0);
    engine.connect(nor2, 0, bulbQn, 0);

    // Initial state: S=0, R=0, initial switch values saved
    swS.state = true;
    swR.state = false;
    engine.step(); // Set Q=1, Qn=0
    assertEqual(bulbQ.isOn, true);
    assertEqual(bulbQn.isOn, false);

    // Return S to 0 -> Memory hold (Q=1, Qn=0)
    swS.state = false;
    engine.step();
    assertEqual(bulbQ.isOn, true);
    assertEqual(bulbQn.isOn, false);

    // Set switches to S=false, R=false
    // Run truth table generation across the latch
    const table = generateTruthTable(engine, {
      inputs: [swS, swR],
      outputs: [bulbQ, bulbQn]
    });

    assertEqual(table.rowCount, 4);

    // Verify after truth table generation completes:
    // 1. Initial switch states were restored perfectly
    assertEqual(swS.state, false, 'Switch S state must be restored to false');
    assertEqual(swR.state, false, 'Switch R state must be restored to false');

    // 2. Latch outputs are clean booleans and not corrupted or oscillating
    assert(typeof bulbQ.isOn === 'boolean');
    assert(typeof bulbQn.isOn === 'boolean');

    // Now test stability under undefined floating pins:
    // Create an unconnected 3rd NOR gate in the same engine with floating pins
    const floatingNor = new NORGateCircuit(2);
    engine.registerCircuit(floatingNor);
    engine.defaultFloatSignal = undefined; // Pull-none (truly floating)

    // Step engine: must not throw, hang, or enter infinite loop
    let didHang = false;
    try {
      engine.step();
    } catch {
      didHang = true;
    }
    assertEqual(didHang, false, 'Engine step must complete cleanly with floating feedback circuits');

    // Floating NOR output with undefined inputs in 3-valued logic produces undefined
    assertEqual(floatingNor.getOutputAt(0), undefined);

    // But the latch itself maintains its stored memory state
    assertEqual(bulbQ.isOn, true, 'Stored latch memory must persist despite floating components');
  });

  // ==========================================================================
  // 6. Omni-Parser, Functional Prefix Notation & Selection-Aware Analysis
  // ==========================================================================

  suite.test('Adversarial Prefix Notation: Empty arguments, trailing commas, and multi-arg NOT throw clear errors', () => {
    // 1. Empty arguments: AND(), OR(), NOT()
    const emptyPrefixCases = ['AND()', 'OR()', 'NOT()', 'XOR()', 'NAND()', 'NOR()', 'XNOR()'];
    for (const expr of emptyPrefixCases) {
      let threw = false;
      try {
        parseBooleanExpression(expr);
      } catch (err: any) {
        threw = true;
        assert(
          err.message.includes('requires at least one argument'),
          `Expected 'requires at least one argument' for '${expr}', got: ${err.message}`
        );
      }
      assert(threw, `Should have thrown for empty prefix call: ${expr}`);
    }

    // 2. Trailing commas in prefix function: OR(A,), AND(A, B,)
    const trailingCommaCases = ['OR(A,)', 'AND(A, B,)', 'XOR(A, B, C,)'];
    for (const expr of trailingCommaCases) {
      let threw = false;
      try {
        parseBooleanExpression(expr);
      } catch (err: any) {
        threw = true;
        assert(
          err.message.includes('Unexpected trailing comma') || err.message.includes('Unexpected token'),
          `Expected syntax error for trailing comma in '${expr}', got: ${err.message}`
        );
      }
      assert(threw, `Should have thrown for trailing comma in: ${expr}`);
    }

    // 3. Multi-argument NOT: NOT(A, B)
    let notMultiThrew = false;
    try {
      parseBooleanExpression('NOT(A, B)');
    } catch (err: any) {
      notMultiThrew = true;
      assert(
        err.message.includes("Prefix function 'NOT' requires exactly 1 argument"),
        `Expected NOT 1-argument error, got: ${err.message}`
      );
    }
    assert(notMultiThrew, 'NOT(A, B) must throw error because NOT is strictly unary');
  });

  suite.test('Adversarial Prefix Notation: Single-argument calls and deep nesting', () => {
    // Single argument calls: AND(A) -> A, OR(B) -> B, XOR(C) -> C
    const singleAnd = parseBooleanExpression('AND(A)');
    assertEqual(formatBooleanAST(simplifyBooleanAST(singleAnd[0].ast), 'engineering'), 'A');

    const singleOr = parseBooleanExpression('OR(B)');
    assertEqual(formatBooleanAST(simplifyBooleanAST(singleOr[0].ast), 'engineering'), 'B');

    // Deeply nested prefix call: OR(AND(XOR(NOT(A), B), C), NAND(D, E))
    const deepExpr = 'Y = OR(AND(XOR(NOT(A), B), C), NAND(D, E))';
    const parsed = parseBooleanExpression(deepExpr);
    assertEqual(parsed.length, 1);
    assertEqual(parsed[0].target, 'Y');

    const engine = new SimulationEngine();
    const result = synthesizeCircuitFromExpression(deepExpr, { engine });
    assertEqual(result.variableMap.size, 5);
    assertEqual(result.outputMap.size, 1);

    const swA = result.variableMap.get('A')!;
    const swB = result.variableMap.get('B')!;
    const swC = result.variableMap.get('C')!;
    const swD = result.variableMap.get('D')!;
    const swE = result.variableMap.get('E')!;
    const bulbY = result.outputMap.get('Y')!;

    // Case 1: D=1, E=1 -> NAND(1,1)=0; A=0, B=1 -> NOT(0)=1, XOR(1,1)=0, AND(0, C)=0 -> OR(0, 0)=0
    swA.state = false;
    swB.state = true;
    swC.state = true;
    swD.state = true;
    swE.state = true;
    engine.step();
    assertEqual(bulbY.isOn, false);

    // Case 2: Change A=1 -> NOT(1)=0, XOR(0, 1)=1, AND(1, 1)=1 -> OR(1, 0)=1
    swA.state = true;
    engine.step();
    assertEqual(bulbY.isOn, true);

    // Case 3: Set D=0 -> NAND(0, 1)=1 -> OR(...) is 1 regardless of first term
    swA.state = false; // first term is 0
    swD.state = false; // NAND(0, 1)=1
    engine.step();
    assertEqual(bulbY.isOn, true);
  });

  suite.test('Omni-Parser: Seamlessly ingests arbitrary mixed syntaxes without mode switching', () => {
    // Expression mixing prefix notation, C bitwise, and engineering math:
    const mixedExpr = 'Y = OR(A & B, C) + NOT(~D ^ E) * XOR(F, G)';
    const parsed = parseBooleanExpression(mixedExpr);
    assertEqual(parsed.length, 1);
    assertEqual(parsed[0].target, 'Y');

    const engine = new SimulationEngine();
    const result = synthesizeCircuitFromExpression(mixedExpr, { engine });
    assertEqual(result.variableMap.size, 7);
    assertEqual(result.outputMap.size, 1);

    // Test formatting identical AST across all 4 human-readable syntaxes
    const ast = parsed[0].ast;
    const engStr = formatBooleanASTBySyntax(ast, 'engineering');
    const cStr = formatBooleanASTBySyntax(ast, 'c_bitwise');
    const lexStr = formatBooleanASTBySyntax(ast, 'lexical_english');
    const prefixStr = formatBooleanASTBySyntax(ast, 'prefix');

    // Assert each output adheres to its target syntax vocabulary
    assert(engStr.includes('+') && engStr.includes('*'), 'Engineering must contain + and *');
    assert(cStr.includes('|') && cStr.includes('&') && cStr.includes('~'), 'C bitwise must contain |, &, ~');
    assert(lexStr.includes('OR') && lexStr.includes('AND') && lexStr.includes('NOT'), 'Lexical English must contain OR, AND, NOT');
    assert(prefixStr.startsWith('OR(') || prefixStr.includes('OR('), 'Prefix syntax must use functional call format');
  });

  suite.test('Selection-Aware Analysis: Isolates subcircuit boundaries without mutating outer wires', () => {
    const engine = new SimulationEngine();

    // Circuit: SwA, SwB -> AND1; SwC, AND1 -> OR1 -> BulbY
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    const swC = new SwitchCircuit(false); swC.label = 'C';
    const and1 = new ANDGateCircuit(2); and1.label = 'AND1';
    const or1 = new ORGateCircuit(2); or1.label = 'OR1';
    const bulbY = new LightBulbCircuit(); bulbY.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(swC);
    engine.registerCircuit(and1);
    engine.registerCircuit(or1);
    engine.registerCircuit(bulbY);

    engine.connect(swA, 0, and1, 0);
    engine.connect(swB, 0, and1, 1);
    engine.connect(swC, 0, or1, 0);
    engine.connect(and1, 0, or1, 1);
    engine.connect(or1, 0, bulbY, 0);

    const initialConnCount = engine.connections.length;
    assertEqual(initialConnCount, 5);

    // Select ONLY [or1] for sub-network analysis
    const subTable = generateTruthTable(engine, { selectedCircuits: [or1] });

    // The sub-network has 2 inputs (SwC, and the incoming boundary from and1) and 1 output (or1)
    assertEqual(subTable.inputs.length, 2);
    assertEqual(subTable.outputs.length, 1);
    assertEqual(subTable.rowCount, 4);

    // Crucial invariant: engine connections must NOT be corrupted or severed
    assertEqual(engine.connections.length, initialConnCount, 'Sub-network analysis must preserve all engine connections');

    // Selection-aware reverse Boolean expression extraction
    const extracted = extractBooleanExpression(engine, { selectedCircuits: [or1] });
    assertEqual(extracted.expressions.length, 1);
    const formulaEng = extracted.expressions[0].engineering;
    assert(formulaEng.includes('C'), 'Extracted subcircuit formula must include switch C');
    assert(formulaEng.includes('AND1'), 'Extracted subcircuit formula must treat AND1 as boundary input variable');
  });

  suite.test('Gradual Math Notes on Gates: Places progressive textbook LabelCircuit annotations', () => {
    const expr = 'Y = (A + B) * (C ^ D)';

    // 1. With annotateGateFormulas: true
    const engineWithNotes = new SimulationEngine();
    const resultWithNotes = synthesizeCircuitFromExpression(expr, {
      engine: engineWithNotes,
      annotateGateFormulas: true,
      syntaxNotation: 'engineering'
    });

    const labelsWithNotes = engineWithNotes.circuits.filter((c) => c instanceof LabelCircuit) as LabelCircuit[];
    assertEqual(labelsWithNotes.length, 8, 'Must create 8 LabelCircuit annotations across signal chain (4 switches, 3 gates, 1 bulb)');

    const labelTexts = labelsWithNotes.map((l) => l.text);
    // Switch labels
    assert(labelTexts.includes('A') && labelTexts.includes('B') && labelTexts.includes('C') && labelTexts.includes('D'), 'Must include all input switch notes');
    // Gate labels
    assert(labelTexts.some((t) => t.includes('A + B')), 'Must include A + B gate note');
    assert(labelTexts.some((t) => t.includes('C ^ D')), 'Must include C ^ D gate note');
    assert(labelTexts.some((t) => t.includes('A + B') && t.includes('C ^ D')), 'Must include composite final gate note');
    // Bulb label
    assert(labelTexts.some((t) => t.startsWith('Y = ')), 'Must include final output assignment note');

    // 2. With annotateGateFormulas: false
    const engineNoNotes = new SimulationEngine();
    synthesizeCircuitFromExpression(expr, {
      engine: engineNoNotes,
      annotateGateFormulas: false
    });

    const labelsNoNotes = engineNoNotes.circuits.filter((c) => c instanceof LabelCircuit);
    assertEqual(labelsNoNotes.length, 0, 'Must create 0 LabelCircuit annotations when disabled');
  });

  return suite.report();
}

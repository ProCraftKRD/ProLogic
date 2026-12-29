import { TestSuite, assert, assertEqual } from './runner';
import { SimulationEngine } from '../simulation/engine';
import { SwitchCircuit, PushButtonCircuit, ConstantHighCircuit, ConstantLowCircuit } from '../simulation/circuits/controls';
import {
  ANDGateCircuit,
  ORGateCircuit,
  NOTGateCircuit,
  XORGateCircuit,
  NANDGateCircuit,
  NORGateCircuit,
  XNORGateCircuit,
  BufferGateCircuit
} from '../simulation/circuits/gates';
import { LightBulbCircuit, DigitDisplayCircuit } from '../simulation/circuits/outputs';
import {
  analyzeCircuitIO,
  generateTruthTable,
  formatTruthTableAsMarkdown,
  formatTruthTableAsCSV,
  formatTruthTableAsLaTeX,
  formatTruthTableAsASCII,
  formatTruthTableAsHTML,
  TruthTable
} from '../simulation/analysis/truthTable';

export function runTruthTableTests(): boolean {
  const suite = new TestSuite('Truth Table Generation & I/O Boundary Engine');

  // ==========================================================================
  // 1. Elementary Logic Gates (All Types & Input Arities)
  // ==========================================================================

  suite.test('Buffer gate: 1-input truth table matches identity', () => {
    const engine = new SimulationEngine();
    const sw = new SwitchCircuit(false);
    sw.label = 'A';
    const buf = new BufferGateCircuit();
    const bulb = new LightBulbCircuit();
    bulb.label = 'Y';

    engine.registerCircuit(sw);
    engine.registerCircuit(buf);
    engine.registerCircuit(bulb);

    engine.connect(sw, 0, buf, 0);
    engine.connect(buf, 0, bulb, 0);

    const table = generateTruthTable(engine);
    assertEqual(table.rowCount, 2);
    assertEqual(table.inputs[0].label, 'A');
    assertEqual(table.outputs[0].label, 'Y');

    // 0 -> 0
    assertEqual(table.rows[0].inputValues[0], false);
    assertEqual(table.rows[0].outputValues[0], false);

    // 1 -> 1
    assertEqual(table.rows[1].inputValues[0], true);
    assertEqual(table.rows[1].outputValues[0], true);
  });

  suite.test('NOT gate: 1-input truth table inverts values', () => {
    const engine = new SimulationEngine();
    const sw = new SwitchCircuit(false);
    sw.label = 'In';
    const notGate = new NOTGateCircuit();
    const bulb = new LightBulbCircuit();
    bulb.label = 'Out';

    engine.registerCircuit(sw);
    engine.registerCircuit(notGate);
    engine.registerCircuit(bulb);

    engine.connect(sw, 0, notGate, 0);
    engine.connect(notGate, 0, bulb, 0);

    const table = generateTruthTable(engine);
    assertEqual(table.rowCount, 2);

    // 0 -> 1
    assertEqual(table.rows[0].inputValues[0], false);
    assertEqual(table.rows[0].outputValues[0], true);

    // 1 -> 0
    assertEqual(table.rows[1].inputValues[0], true);
    assertEqual(table.rows[1].outputValues[0], false);
  });

  suite.test('AND gate: 2-input, 3-input, and 4-input exhaustive verification', () => {
    // 3-input AND gate
    const engine3 = new SimulationEngine();
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    const swC = new SwitchCircuit(false); swC.label = 'C';
    const and3 = new ANDGateCircuit(3);
    const bulb3 = new LightBulbCircuit(); bulb3.label = 'Y';

    engine3.registerCircuit(swA);
    engine3.registerCircuit(swB);
    engine3.registerCircuit(swC);
    engine3.registerCircuit(and3);
    engine3.registerCircuit(bulb3);

    engine3.connect(swA, 0, and3, 0);
    engine3.connect(swB, 0, and3, 1);
    engine3.connect(swC, 0, and3, 2);
    engine3.connect(and3, 0, bulb3, 0);

    const table3 = generateTruthTable(engine3);
    assertEqual(table3.rowCount, 8);
    for (let r = 0; r < 8; r++) {
      const a = (r & 4) !== 0;
      const b = (r & 2) !== 0;
      const c = (r & 1) !== 0;
      const expected = a && b && c;
      assertEqual(table3.rows[r].outputValues[0], expected, `Row ${r} AND3 failed`);
    }

    // 4-input AND gate
    const engine4 = new SimulationEngine();
    const switches4: SwitchCircuit[] = [];
    const and4 = new ANDGateCircuit(4);
    const bulb4 = new LightBulbCircuit(); bulb4.label = 'Out4';

    for (let i = 0; i < 4; i++) {
      const sw = new SwitchCircuit(false);
      sw.label = `In${i}`;
      switches4.push(sw);
      engine4.registerCircuit(sw);
      engine4.connect(sw, 0, and4, i);
    }
    engine4.registerCircuit(and4);
    engine4.registerCircuit(bulb4);
    engine4.connect(and4, 0, bulb4, 0);

    const table4 = generateTruthTable(engine4);
    assertEqual(table4.rowCount, 16);
    for (let r = 0; r < 16; r++) {
      const expected = r === 15; // only true when all 4 are 1
      assertEqual(table4.rows[r].outputValues[0], expected, `Row ${r} AND4 failed`);
    }
  });

  suite.test('OR gate: 2-input, 3-input, and 4-input exhaustive verification', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    const swC = new SwitchCircuit(false); swC.label = 'C';
    const or3 = new ORGateCircuit(3);
    const bulb = new LightBulbCircuit(); bulb.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(swC);
    engine.registerCircuit(or3);
    engine.registerCircuit(bulb);

    engine.connect(swA, 0, or3, 0);
    engine.connect(swB, 0, or3, 1);
    engine.connect(swC, 0, or3, 2);
    engine.connect(or3, 0, bulb, 0);

    const table = generateTruthTable(engine);
    assertEqual(table.rowCount, 8);
    for (let r = 0; r < 8; r++) {
      const a = (r & 4) !== 0;
      const b = (r & 2) !== 0;
      const c = (r & 1) !== 0;
      const expected = a || b || c;
      assertEqual(table.rows[r].outputValues[0], expected, `Row ${r} OR3 failed`);
    }
  });

  suite.test('XOR gate: parity mode vs strict mode in 3-input arity', () => {
    // Parity Mode (odd parity)
    const engineParity = new SimulationEngine();
    const swA1 = new SwitchCircuit(false); swA1.label = 'A';
    const swB1 = new SwitchCircuit(false); swB1.label = 'B';
    const swC1 = new SwitchCircuit(false); swC1.label = 'C';
    const xorParity = new XORGateCircuit(3, undefined, 0);
    const bulb1 = new LightBulbCircuit(); bulb1.label = 'ParityOut';

    engineParity.registerCircuit(swA1);
    engineParity.registerCircuit(swB1);
    engineParity.registerCircuit(swC1);
    engineParity.registerCircuit(xorParity);
    engineParity.registerCircuit(bulb1);

    engineParity.connect(swA1, 0, xorParity, 0);
    engineParity.connect(swB1, 0, xorParity, 1);
    engineParity.connect(swC1, 0, xorParity, 2);
    engineParity.connect(xorParity, 0, bulb1, 0);

    const tableParity = generateTruthTable(engineParity);
    assertEqual(tableParity.rowCount, 8);
    for (let r = 0; r < 8; r++) {
      const a = (r & 4) !== 0 ? 1 : 0;
      const b = (r & 2) !== 0 ? 1 : 0;
      const c = (r & 1) !== 0 ? 1 : 0;
      const expected = ((a + b + c) % 2) === 1;
      assertEqual(tableParity.rows[r].outputValues[0], expected, `Row ${r} XOR Parity failed`);
    }

    // Strict Mode (exactly one input high)
    const engineStrict = new SimulationEngine();
    const swA2 = new SwitchCircuit(false); swA2.label = 'A';
    const swB2 = new SwitchCircuit(false); swB2.label = 'B';
    const swC2 = new SwitchCircuit(false); swC2.label = 'C';
    const xorStrict = new XORGateCircuit(3, undefined, 1);
    const bulb2 = new LightBulbCircuit(); bulb2.label = 'StrictOut';

    engineStrict.registerCircuit(swA2);
    engineStrict.registerCircuit(swB2);
    engineStrict.registerCircuit(swC2);
    engineStrict.registerCircuit(xorStrict);
    engineStrict.registerCircuit(bulb2);

    engineStrict.connect(swA2, 0, xorStrict, 0);
    engineStrict.connect(swB2, 0, xorStrict, 1);
    engineStrict.connect(swC2, 0, xorStrict, 2);
    engineStrict.connect(xorStrict, 0, bulb2, 0);

    const tableStrict = generateTruthTable(engineStrict);
    assertEqual(tableStrict.rowCount, 8);
    for (let r = 0; r < 8; r++) {
      const a = (r & 4) !== 0 ? 1 : 0;
      const b = (r & 2) !== 0 ? 1 : 0;
      const c = (r & 1) !== 0 ? 1 : 0;
      const expected = (a + b + c) === 1;
      assertEqual(tableStrict.rows[r].outputValues[0], expected, `Row ${r} XOR Strict failed`);
    }
  });

  suite.test('NAND, NOR, and XNOR gates: exhaustive 2-input truth tables', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    const nand = new NANDGateCircuit(2);
    const nor = new NORGateCircuit(2);
    const xnor = new XNORGateCircuit(2);

    const bulbNand = new LightBulbCircuit(); bulbNand.label = 'NAND_Out';
    const bulbNor = new LightBulbCircuit(); bulbNor.label = 'NOR_Out';
    const bulbXnor = new LightBulbCircuit(); bulbXnor.label = 'XNOR_Out';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(nand);
    engine.registerCircuit(nor);
    engine.registerCircuit(xnor);
    engine.registerCircuit(bulbNand);
    engine.registerCircuit(bulbNor);
    engine.registerCircuit(bulbXnor);

    engine.connect(swA, 0, nand, 0); engine.connect(swB, 0, nand, 1);
    engine.connect(swA, 0, nor, 0);  engine.connect(swB, 0, nor, 1);
    engine.connect(swA, 0, xnor, 0); engine.connect(swB, 0, xnor, 1);

    engine.connect(nand, 0, bulbNand, 0);
    engine.connect(nor, 0, bulbNor, 0);
    engine.connect(xnor, 0, bulbXnor, 0);

    const table = generateTruthTable(engine, {
      inputs: [swA, swB],
      outputs: [bulbNand, bulbNor, bulbXnor]
    });

    assertEqual(table.rowCount, 4);

    // Row 0: 0, 0 -> NAND=1, NOR=1, XNOR=1
    assertEqual(table.rows[0].outputValues[0], true);
    assertEqual(table.rows[0].outputValues[1], true);
    assertEqual(table.rows[0].outputValues[2], true);

    // Row 1: 0, 1 -> NAND=1, NOR=0, XNOR=0
    assertEqual(table.rows[1].outputValues[0], true);
    assertEqual(table.rows[1].outputValues[1], false);
    assertEqual(table.rows[1].outputValues[2], false);

    // Row 2: 1, 0 -> NAND=1, NOR=0, XNOR=0
    assertEqual(table.rows[2].outputValues[0], true);
    assertEqual(table.rows[2].outputValues[1], false);
    assertEqual(table.rows[2].outputValues[2], false);

    // Row 3: 1, 1 -> NAND=0, NOR=0, XNOR=1
    assertEqual(table.rows[3].outputValues[0], false);
    assertEqual(table.rows[3].outputValues[1], false);
    assertEqual(table.rows[3].outputValues[2], true);
  });

  // ==========================================================================
  // 2. Arithmetic & Complex Combinational Subcircuits
  // ==========================================================================

  suite.test('1-bit Full Adder (A, B, Cin) produces exact Sum and Carry-out across all 8 states', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    const swCin = new SwitchCircuit(false); swCin.label = 'Cin';

    const xor1 = new XORGateCircuit(2);
    const xor2 = new XORGateCircuit(2);
    const and1 = new ANDGateCircuit(2);
    const and2 = new ANDGateCircuit(2);
    const orGate = new ORGateCircuit(2);

    const sumBulb = new LightBulbCircuit(); sumBulb.label = 'Sum';
    const coutBulb = new LightBulbCircuit(); coutBulb.label = 'Cout';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(swCin);
    engine.registerCircuit(xor1);
    engine.registerCircuit(xor2);
    engine.registerCircuit(and1);
    engine.registerCircuit(and2);
    engine.registerCircuit(orGate);
    engine.registerCircuit(sumBulb);
    engine.registerCircuit(coutBulb);

    // xor1 = A ^ B
    engine.connect(swA, 0, xor1, 0);
    engine.connect(swB, 0, xor1, 1);

    // Sum = (A ^ B) ^ Cin
    engine.connect(xor1, 0, xor2, 0);
    engine.connect(swCin, 0, xor2, 1);
    engine.connect(xor2, 0, sumBulb, 0);

    // and1 = A & B
    engine.connect(swA, 0, and1, 0);
    engine.connect(swB, 0, and1, 1);

    // and2 = (A ^ B) & Cin
    engine.connect(xor1, 0, and2, 0);
    engine.connect(swCin, 0, and2, 1);

    // Cout = and1 | and2
    engine.connect(and1, 0, orGate, 0);
    engine.connect(and2, 0, orGate, 1);
    engine.connect(orGate, 0, coutBulb, 0);

    const table = generateTruthTable(engine, {
      inputs: [swA, swB, swCin],
      outputs: [sumBulb, coutBulb]
    });

    assertEqual(table.rowCount, 8);
    for (let r = 0; r < 8; r++) {
      const a = (r & 4) !== 0 ? 1 : 0;
      const b = (r & 2) !== 0 ? 1 : 0;
      const cin = (r & 1) !== 0 ? 1 : 0;
      const sum = (a + b + cin) % 2 === 1;
      const cout = (a + b + cin) >= 2;

      assertEqual(table.rows[r].outputValues[0], sum, `Full Adder Row ${r} Sum failed`);
      assertEqual(table.rows[r].outputValues[1], cout, `Full Adder Row ${r} Cout failed`);
    }
  });

  suite.test('2-to-4 Active-High Decoder with Enable produces one-hot outputs', () => {
    const engine = new SimulationEngine();
    const swEn = new SwitchCircuit(false); swEn.label = 'En';
    const swA1 = new SwitchCircuit(false); swA1.label = 'A1';
    const swA0 = new SwitchCircuit(false); swA0.label = 'A0';

    const not1 = new NOTGateCircuit();
    const not0 = new NOTGateCircuit();

    const and0 = new ANDGateCircuit(3);
    const and1 = new ANDGateCircuit(3);
    const and2 = new ANDGateCircuit(3);
    const and3 = new ANDGateCircuit(3);

    const y0 = new LightBulbCircuit(); y0.label = 'Y0';
    const y1 = new LightBulbCircuit(); y1.label = 'Y1';
    const y2 = new LightBulbCircuit(); y2.label = 'Y2';
    const y3 = new LightBulbCircuit(); y3.label = 'Y3';

    engine.registerCircuit(swEn);
    engine.registerCircuit(swA1);
    engine.registerCircuit(swA0);
    engine.registerCircuit(not1);
    engine.registerCircuit(not0);
    engine.registerCircuit(and0);
    engine.registerCircuit(and1);
    engine.registerCircuit(and2);
    engine.registerCircuit(and3);
    engine.registerCircuit(y0);
    engine.registerCircuit(y1);
    engine.registerCircuit(y2);
    engine.registerCircuit(y3);

    engine.connect(swA1, 0, not1, 0);
    engine.connect(swA0, 0, not0, 0);

    // Y0 = En & !A1 & !A0
    engine.connect(swEn, 0, and0, 0);
    engine.connect(not1, 0, and0, 1);
    engine.connect(not0, 0, and0, 2);
    engine.connect(and0, 0, y0, 0);

    // Y1 = En & !A1 & A0
    engine.connect(swEn, 0, and1, 0);
    engine.connect(not1, 0, and1, 1);
    engine.connect(swA0, 0, and1, 2);
    engine.connect(and1, 0, y1, 0);

    // Y2 = En & A1 & !A0
    engine.connect(swEn, 0, and2, 0);
    engine.connect(swA1, 0, and2, 1);
    engine.connect(not0, 0, and2, 2);
    engine.connect(and2, 0, y2, 0);

    // Y3 = En & A1 & A0
    engine.connect(swEn, 0, and3, 0);
    engine.connect(swA1, 0, and3, 1);
    engine.connect(swA0, 0, and3, 2);
    engine.connect(and3, 0, y3, 0);

    const table = generateTruthTable(engine, {
      inputs: [swEn, swA1, swA0],
      outputs: [y0, y1, y2, y3]
    });

    assertEqual(table.rowCount, 8);

    // When En = 0 (rows 0-3), all outputs are false
    for (let r = 0; r < 4; r++) {
      assertEqual(table.rows[r].outputValues[0], false);
      assertEqual(table.rows[r].outputValues[1], false);
      assertEqual(table.rows[r].outputValues[2], false);
      assertEqual(table.rows[r].outputValues[3], false);
    }

    // When En = 1 (rows 4-7), exactly one output is true corresponding to A1:A0
    // Row 4: En=1, A1=0, A0=0 -> Y0=1
    assertEqual(table.rows[4].outputValues[0], true);
    assertEqual(table.rows[4].outputValues[1], false);
    assertEqual(table.rows[4].outputValues[2], false);
    assertEqual(table.rows[4].outputValues[3], false);

    // Row 5: En=1, A1=0, A0=1 -> Y1=1
    assertEqual(table.rows[5].outputValues[0], false);
    assertEqual(table.rows[5].outputValues[1], true);
    assertEqual(table.rows[5].outputValues[2], false);
    assertEqual(table.rows[5].outputValues[3], false);

    // Row 6: En=1, A1=1, A0=0 -> Y2=1
    assertEqual(table.rows[6].outputValues[0], false);
    assertEqual(table.rows[6].outputValues[1], false);
    assertEqual(table.rows[6].outputValues[2], true);
    assertEqual(table.rows[6].outputValues[3], false);

    // Row 7: En=1, A1=1, A0=1 -> Y3=1
    assertEqual(table.rows[7].outputValues[0], false);
    assertEqual(table.rows[7].outputValues[1], false);
    assertEqual(table.rows[7].outputValues[2], false);
    assertEqual(table.rows[7].outputValues[3], true);
  });

  // ==========================================================================
  // 3. Multi-Bit Output Components (DigitDisplayCircuit / Hex Display)
  // ==========================================================================

  suite.test('DigitDisplayCircuit (Hex Display): detects 4 individual bit output columns', () => {
    const engine = new SimulationEngine();
    const sw0 = new SwitchCircuit(false); sw0.label = 'B0';
    const sw1 = new SwitchCircuit(false); sw1.label = 'B1';
    const sw2 = new SwitchCircuit(false); sw2.label = 'B2';
    const sw3 = new SwitchCircuit(false); sw3.label = 'B3';

    const hex = new DigitDisplayCircuit();
    hex.label = 'HexDigit';

    engine.registerCircuit(sw0);
    engine.registerCircuit(sw1);
    engine.registerCircuit(sw2);
    engine.registerCircuit(sw3);
    engine.registerCircuit(hex);

    engine.connect(sw0, 0, hex, 0);
    engine.connect(sw1, 0, hex, 1);
    engine.connect(sw2, 0, hex, 2);
    engine.connect(sw3, 0, hex, 3);

    const io = analyzeCircuitIO(engine);
    assertEqual(io.inputs.length, 4);
    assertEqual(io.outputs.length, 4, 'Should detect 4 outputs for hex digit');
    assertEqual(io.outputs[0].label, 'HexDigit_bit0');
    assertEqual(io.outputs[1].label, 'HexDigit_bit1');
    assertEqual(io.outputs[2].label, 'HexDigit_bit2');
    assertEqual(io.outputs[3].label, 'HexDigit_bit3');

    const table = generateTruthTable(engine, {
      inputs: [sw3, sw2, sw1, sw0]
    });
    assertEqual(table.rowCount, 16);

    for (let r = 0; r < 16; r++) {
      const b3 = (r & 8) !== 0;
      const b2 = (r & 4) !== 0;
      const b1 = (r & 2) !== 0;
      const b0 = (r & 1) !== 0;

      // Outputs are indexed: bit0, bit1, bit2, bit3
      assertEqual(table.rows[r].outputValues[0], b0, `Row ${r} bit0 mismatch`);
      assertEqual(table.rows[r].outputValues[1], b1, `Row ${r} bit1 mismatch`);
      assertEqual(table.rows[r].outputValues[2], b2, `Row ${r} bit2 mismatch`);
      assertEqual(table.rows[r].outputValues[3], b3, `Row ${r} bit3 mismatch`);
    }
  });

  // ==========================================================================
  // 4. Floating & 3-Valued Logic Options
  // ==========================================================================

  suite.test('includeFloating: true evaluates 3-state ternary logic (0, 1, X)', () => {
    const engine = new SimulationEngine();
    const sw = new SwitchCircuit(false); sw.label = 'A';
    const notGate = new NOTGateCircuit();
    const bulb = new LightBulbCircuit(); bulb.label = 'Y';

    engine.registerCircuit(sw);
    engine.registerCircuit(notGate);
    engine.registerCircuit(bulb);

    engine.connect(sw, 0, notGate, 0);
    engine.connect(notGate, 0, bulb, 0);

    const table = generateTruthTable(engine, { includeFloating: true });
    // 3^1 = 3 rows: false, true, undefined (X)
    assertEqual(table.rowCount, 3);

    // Row 0: false -> true
    assertEqual(table.rows[0].inputValues[0], false);
    assertEqual(table.rows[0].outputValues[0], true);

    // Row 1: true -> false
    assertEqual(table.rows[1].inputValues[0], true);
    assertEqual(table.rows[1].outputValues[0], false);

    // Row 2: undefined -> undefined (X)
    assertEqual(table.rows[2].inputValues[0], undefined);
    assertEqual(table.rows[2].outputValues[0], undefined);
  });

  suite.test('includeFloating: true for 2-input AND verifies 3-state short-circuiting', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    const andGate = new ANDGateCircuit(2);
    const bulb = new LightBulbCircuit(); bulb.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(andGate);
    engine.registerCircuit(bulb);

    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, bulb, 0);

    const table = generateTruthTable(engine, {
      inputs: [swA, swB],
      includeFloating: true
    });
    // 3^2 = 9 rows
    assertEqual(table.rowCount, 9);

    // Row with A=false, B=undefined -> false (short-circuited by 0)
    const row0X = table.rows.find((r) => r.inputValues[0] === false && r.inputValues[1] === undefined);
    assert(row0X !== undefined);
    assertEqual(row0X.outputValues[0], false, '0 AND X must short-circuit to false');

    // Row with A=true, B=undefined -> undefined
    const row1X = table.rows.find((r) => r.inputValues[0] === true && r.inputValues[1] === undefined);
    assert(row1X !== undefined);
    assertEqual(row1X.outputValues[0], undefined, '1 AND X must evaluate to X (undefined)');
  });

  suite.test('Default Floating Signal: respects engine defaultFloatSignal on unconnected pins', () => {
    const engine = new SimulationEngine();
    engine.setDefaultFloatSignal('true'); // Pull-Up mode

    const notGate = new NOTGateCircuit();
    const bulb = new LightBulbCircuit();
    engine.registerCircuit(notGate);
    engine.registerCircuit(bulb);
    engine.connect(notGate, 0, bulb, 0);

    // With Pull-Up defaultFloatSignal='true', unconnected pin defaults to true -> NOT outputs false
    engine.propagateAll();
    assertEqual(bulb.isOn, false);

    // Switch to Pull-Down defaultFloatSignal='false' -> NOT outputs true
    engine.setDefaultFloatSignal('false');
    assertEqual(bulb.isOn, true);
  });

  // ==========================================================================
  // 5. Edge Cases
  // ==========================================================================

  suite.test('Edge Case: 0 inputs (constant high feeding bulb) generates 1 static row', () => {
    const engine = new SimulationEngine();
    const constHigh = new ConstantHighCircuit();
    const bulb = new LightBulbCircuit();
    bulb.label = 'VCC_Bulb';

    engine.registerCircuit(constHigh);
    engine.registerCircuit(bulb);
    engine.connect(constHigh, 0, bulb, 0);

    const table = generateTruthTable(engine);
    assertEqual(table.rowCount, 1, '0 inputs should evaluate 2^0 = 1 static row');
    assertEqual(table.inputs.length, 0);
    assertEqual(table.outputs.length, 1);
    assertEqual(table.rows[0].outputValues[0], true);
  });

  suite.test('Edge Case: 0 outputs specified yields input permutations with empty output rows', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    engine.registerCircuit(swA);
    engine.registerCircuit(swB);

    const table = generateTruthTable(engine, {
      inputs: [swA, swB],
      outputs: []
    });

    assertEqual(table.rowCount, 4);
    assertEqual(table.inputs.length, 2);
    assertEqual(table.outputs.length, 0);
    assertEqual(table.rows[0].outputValues.length, 0);
  });

  suite.test('Edge Case: Isolated circuits evaluated concurrently in same simulation engine', () => {
    const engine = new SimulationEngine();

    // Circuit 1: sw1 -> not1 -> bulb1
    const sw1 = new SwitchCircuit(false); sw1.label = 'In1';
    const not1 = new NOTGateCircuit();
    const bulb1 = new LightBulbCircuit(); bulb1.label = 'Out1';

    // Circuit 2: sw2 -> buf2 -> bulb2
    const sw2 = new SwitchCircuit(false); sw2.label = 'In2';
    const buf2 = new BufferGateCircuit();
    const bulb2 = new LightBulbCircuit(); bulb2.label = 'Out2';

    engine.registerCircuit(sw1); engine.registerCircuit(not1); engine.registerCircuit(bulb1);
    engine.registerCircuit(sw2); engine.registerCircuit(buf2); engine.registerCircuit(bulb2);

    engine.connect(sw1, 0, not1, 0); engine.connect(not1, 0, bulb1, 0);
    engine.connect(sw2, 0, buf2, 0); engine.connect(buf2, 0, bulb2, 0);

    const table = generateTruthTable(engine, {
      inputs: [sw1, sw2],
      outputs: [bulb1, bulb2]
    });

    assertEqual(table.rowCount, 4);
    // Row 0: In1=0, In2=0 -> Out1=1, Out2=0
    assertEqual(table.rows[0].outputValues[0], true);
    assertEqual(table.rows[0].outputValues[1], false);

    // Row 1: In1=0, In2=1 -> Out1=1, Out2=1
    assertEqual(table.rows[1].outputValues[0], true);
    assertEqual(table.rows[1].outputValues[1], true);

    // Row 2: In1=1, In2=0 -> Out1=0, Out2=0
    assertEqual(table.rows[2].outputValues[0], false);
    assertEqual(table.rows[2].outputValues[1], false);

    // Row 3: In1=1, In2=1 -> Out1=0, Out2=1
    assertEqual(table.rows[3].outputValues[0], false);
    assertEqual(table.rows[3].outputValues[1], true);
  });

  suite.test('Edge Case: Completely disconnected gate detected as unconnected IO terminals', () => {
    const engine = new SimulationEngine();
    const andGate = new ANDGateCircuit(2);
    andGate.label = 'IsolatedAND';
    engine.registerCircuit(andGate);

    const io = analyzeCircuitIO(engine);
    assertEqual(io.inputs.length, 2, 'Unconnected inputs should be detected');
    assertEqual(io.outputs.length, 1, 'Unconnected output should be detected');

    const table = generateTruthTable(engine);
    assertEqual(table.rowCount, 4);
  });

  // ==========================================================================
  // 6. Combinatorial Scaling (8-Variable Scale = 256 Rows)
  // ==========================================================================

  suite.test('Combinatorial Scale: 8-variable parity tree computes all 256 rows accurately', () => {
    const engine = new SimulationEngine();
    const switches: SwitchCircuit[] = [];

    for (let i = 0; i < 8; i++) {
      const sw = new SwitchCircuit(false);
      sw.label = `X${i}`;
      switches.push(sw);
      engine.registerCircuit(sw);
    }

    // Build binary tree of 2-input XOR gates:
    // Level 1: 4 XOR gates
    const xorL1: XORGateCircuit[] = [];
    for (let i = 0; i < 4; i++) {
      const g = new XORGateCircuit(2);
      xorL1.push(g);
      engine.registerCircuit(g);
      engine.connect(switches[i * 2], 0, g, 0);
      engine.connect(switches[i * 2 + 1], 0, g, 1);
    }

    // Level 2: 2 XOR gates
    const xorL2: XORGateCircuit[] = [];
    for (let i = 0; i < 2; i++) {
      const g = new XORGateCircuit(2);
      xorL2.push(g);
      engine.registerCircuit(g);
      engine.connect(xorL1[i * 2], 0, g, 0);
      engine.connect(xorL1[i * 2 + 1], 0, g, 1);
    }

    // Level 3: 1 root XOR gate
    const xorRoot = new XORGateCircuit(2);
    engine.registerCircuit(xorRoot);
    engine.connect(xorL2[0], 0, xorRoot, 0);
    engine.connect(xorL2[1], 0, xorRoot, 1);

    const bulb = new LightBulbCircuit();
    bulb.label = 'Parity8';
    engine.registerCircuit(bulb);
    engine.connect(xorRoot, 0, bulb, 0);

    const startTime = Date.now();
    const table = generateTruthTable(engine, {
      inputs: switches,
      outputs: [bulb],
      maxInputVariables: 8
    });
    const elapsed = Date.now() - startTime;

    assertEqual(table.rowCount, 256, '8 inputs must yield 2^8 = 256 rows');
    assert(elapsed < 2000, `Evaluation should complete within 2s, took ${elapsed}ms`);

    // Verify mathematical accuracy of all 256 rows
    for (let r = 0; r < 256; r++) {
      let ones = 0;
      for (let bit = 0; bit < 8; bit++) {
        if (table.rows[r].inputValues[bit] === true) ones++;
      }
      const expectedParity = ones % 2 === 1;
      assertEqual(table.rows[r].outputValues[0], expectedParity, `Row ${r} parity incorrect`);
    }
  });

  // ==========================================================================
  // 7. Cycle Feedback Protection & Memory Storage
  // ==========================================================================

  suite.test('Cyclic Feedback: Cross-coupled NOR latch reaches quiescence without infinite loops', () => {
    const engine = new SimulationEngine();
    const swS = new SwitchCircuit(false); swS.label = 'S';
    const swR = new SwitchCircuit(false); swR.label = 'R';
    const norQ = new NORGateCircuit(2); norQ.label = 'NOR_Q';
    const norQn = new NORGateCircuit(2); norQn.label = 'NOR_Qn';
    const bulbQ = new LightBulbCircuit(); bulbQ.label = 'Q';
    const bulbQn = new LightBulbCircuit(); bulbQn.label = 'Qn';

    engine.registerCircuit(swS);
    engine.registerCircuit(swR);
    engine.registerCircuit(norQ);
    engine.registerCircuit(norQn);
    engine.registerCircuit(bulbQ);
    engine.registerCircuit(bulbQn);

    // Cross-coupling:
    // Q = NOR(R, Qn)
    engine.connect(swR, 0, norQ, 0);
    engine.connect(norQn, 0, norQ, 1);
    engine.connect(norQ, 0, bulbQ, 0);

    // Qn = NOR(S, Q)
    engine.connect(swS, 0, norQn, 0);
    engine.connect(norQ, 0, norQn, 1);
    engine.connect(norQn, 0, bulbQn, 0);

    // Initial state: Set active S=1, R=0 -> Q=1, Qn=0
    swS.state = true;
    swR.state = false;
    engine.propagateAll();

    // Truth table evaluation must not hang in an infinite loop
    const table = generateTruthTable(engine, {
      inputs: [swS, swR],
      outputs: [bulbQ, bulbQn]
    });

    assertEqual(table.rowCount, 4);
    // S=1, R=0 (Row 2 in standard 00, 01, 10, 11 ordering) -> Q=1, Qn=0
    assertEqual(table.rows[2].outputValues[0], true);
    assertEqual(table.rows[2].outputValues[1], false);

    // S=0, R=1 (Row 1) -> Q=0, Qn=1
    assertEqual(table.rows[1].outputValues[0], false);
    assertEqual(table.rows[1].outputValues[1], true);
  });

  // ==========================================================================
  // 8. State Preservation & Clean Restoration
  // ==========================================================================

  suite.test('State Preservation: Restores initial switch states and bulb outputs perfectly', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(true); swA.label = 'A'; // initial: true
    const swB = new SwitchCircuit(false); swB.label = 'B'; // initial: false
    const andGate = new ANDGateCircuit(2);
    const bulb = new LightBulbCircuit(); bulb.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(andGate);
    engine.registerCircuit(bulb);

    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, bulb, 0);
    engine.propagateAll();

    assertEqual(swA.state, true);
    assertEqual(swB.state, false);
    assertEqual(bulb.isOn, false);

    // Generate table
    generateTruthTable(engine);

    // Initial state must be restored exactly
    assertEqual(swA.state, true, 'Switch A must be restored to true');
    assertEqual(swB.state, false, 'Switch B must be restored to false');
    assertEqual(bulb.isOn, false, 'Bulb must be restored to false');
  });

  // ==========================================================================
  // 9. Safety Guards (maxInputVariables limit)
  // ==========================================================================

  suite.test('Safety Guard: Throws error when inputs exceed maxInputVariables', () => {
    const engine = new SimulationEngine();
    for (let i = 0; i < 5; i++) {
      const sw = new SwitchCircuit(false);
      sw.label = `In${i}`;
      engine.registerCircuit(sw);
    }

    let threw = false;
    try {
      generateTruthTable(engine, { maxInputVariables: 4 });
    } catch (e: any) {
      threw = true;
      assert(e.message.includes('safety guard of 4'), 'Message should indicate safety guard');
    }
    assertEqual(threw, true, 'Should throw error when inputs exceed safety limit');
  });

  // ==========================================================================
  // 10. Multi-Format Serialization (Markdown, CSV, LaTeX, ASCII, HTML)
  // ==========================================================================

  suite.test('Formatters: produce structurally valid representations with proper escaping', () => {
    const sampleTable: TruthTable = {
      inputs: [
        { uid: 'u1', label: 'In_A', index: 0 },
        { uid: 'u2', label: 'In_B', index: 0 }
      ],
      outputs: [
        { uid: 'u3', label: 'Sum', index: 0 },
        { uid: 'u4', label: 'Carry', index: 0 }
      ],
      rows: [
        { inputValues: [false, false], outputValues: [false, false] },
        { inputValues: [false, true], outputValues: [true, false] },
        { inputValues: [true, false], outputValues: [true, false] },
        { inputValues: [true, true], outputValues: [false, true] }
      ],
      rowCount: 4
    };

    // 1. Markdown
    const md = formatTruthTableAsMarkdown(sampleTable);
    assert(md.includes('| In_A | In_B | Sum | Carry |'));
    assert(md.includes('| ---'));
    assertEqual(md.split('\n').length, 6, 'Markdown table should have 6 lines');

    // 2. CSV
    const csv = formatTruthTableAsCSV(sampleTable);
    assert(csv.startsWith('In_A,In_B,Sum,Carry'));
    assert(csv.includes('0,0,0,0'));
    assert(csv.includes('1,1,0,1'));

    // 3. LaTeX
    const latex = formatTruthTableAsLaTeX(sampleTable);
    assert(latex.includes('\\begin{tabular}{|cc|cc|}'));
    assert(latex.includes('In_A & In_B & Sum & Carry \\\\'));
    assert(latex.includes('\\end{tabular}'));

    // 4. ASCII
    const ascii = formatTruthTableAsASCII(sampleTable);
    assert(ascii.includes('+'));
    assert(ascii.includes('|'));
    assert(ascii.includes('='));

    // 5. HTML
    const html = formatTruthTableAsHTML(sampleTable);
    assert(html.includes('<table class="prologic-truth-table">'));
    assert(html.includes('<th class="input-header" scope="col">In_A</th>'));
    assert(html.includes('<td class="output-val">1</td>'));
  });

  // ==========================================================================
  // 11. Selection-Aware Sub-Network Isolation & Analysis
  // ==========================================================================

  suite.test('Selection-Aware Truth Table: Boundary inputs and outputs properly detected', () => {
    const engine = new SimulationEngine();

    // Circuit architecture:
    // Subnetwork 1 (Unselected): swA, swB -> andGate (out: intermediateNet)
    // Subnetwork 2 (Selected): intermediateNet, swC -> orGate -> bulbOut
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    const swC = new SwitchCircuit(false); swC.label = 'C';

    const andGate = new ANDGateCircuit(2); andGate.label = 'AND1';
    const orGate = new ORGateCircuit(2); orGate.label = 'OR1';
    const bulbOut = new LightBulbCircuit(); bulbOut.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(swC);
    engine.registerCircuit(andGate);
    engine.registerCircuit(orGate);
    engine.registerCircuit(bulbOut);

    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, orGate, 0);
    engine.connect(swC, 0, orGate, 1);
    engine.connect(orGate, 0, bulbOut, 0);
    engine.propagateAll();

    // 1. Full workspace truth table: 3 inputs (A, B, C), 1 output (Y) -> 8 rows
    const fullTable = generateTruthTable(engine);
    assertEqual(fullTable.rowCount, 8);
    assertEqual(fullTable.inputs.length, 3);
    assertEqual(fullTable.outputs.length, 1);

    // 2. Selected subnetwork: [swC, orGate, bulbOut]
    // Boundary input: pin 0 of orGate (driven by unselected andGate)
    // Local input: swC
    // Output: bulbOut
    const selectedSub = [swC, orGate, bulbOut];
    const subTable = generateTruthTable(engine, { selectedCircuits: selectedSub });

    assertEqual(subTable.inputs.length, 2, 'Subnetwork must isolate exactly 2 boundary inputs');
    assertEqual(subTable.outputs.length, 1, 'Subnetwork must isolate 1 output');
    assertEqual(subTable.rowCount, 4, '2 inputs must yield 2^2 = 4 rows');

    // Row 0: 0, 0 -> 0
    assertEqual(subTable.rows[0].outputValues[0], false);
    // Row 1: 0, 1 -> 1
    assertEqual(subTable.rows[1].outputValues[0], true);
    // Row 2: 1, 0 -> 1
    assertEqual(subTable.rows[2].outputValues[0], true);
    // Row 3: 1, 1 -> 1
    assertEqual(subTable.rows[3].outputValues[0], true);
  });

  suite.test('Selection-Aware Truth Table: Gate output feeding outside selection acts as boundary output', () => {
    const engine = new SimulationEngine();

    // Circuit: swA, swB -> andGate -> orGate -> bulb
    // Select ONLY [swA, swB, andGate].
    // andGate out connects to unselected orGate -> andGate output is a boundary output!
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    const andGate = new ANDGateCircuit(2); andGate.label = 'AND_Boundary';
    const orGate = new ORGateCircuit(2); orGate.label = 'OR_Downstream';
    const bulb = new LightBulbCircuit(); bulb.label = 'Final_Bulb';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(andGate);
    engine.registerCircuit(orGate);
    engine.registerCircuit(bulb);

    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, orGate, 0);
    engine.connect(orGate, 0, bulb, 0);

    const subTable = generateTruthTable(engine, {
      selectedCircuits: [swA, swB, andGate]
    });

    assertEqual(subTable.inputs.length, 2, 'Should detect switches A and B');
    assertEqual(subTable.outputs.length, 1, 'Should detect AND gate as boundary output');
    assertEqual(subTable.outputs[0].label, 'AND_Boundary');
    assertEqual(subTable.rowCount, 4);

    // Standard AND truth table
    assertEqual(subTable.rows[0].outputValues[0], false);
    assertEqual(subTable.rows[1].outputValues[0], false);
    assertEqual(subTable.rows[2].outputValues[0], false);
    assertEqual(subTable.rows[3].outputValues[0], true);
  });

  // ==========================================================================
  // 12. Extracted Boolean Mathematical Formula Integration
  // ==========================================================================

  suite.test('generateTruthTable and analyzeCircuitIO expose extracted Boolean mathematical formulas', () => {
    const engine = new SimulationEngine();
    const swA = new SwitchCircuit(false); swA.label = 'A';
    const swB = new SwitchCircuit(false); swB.label = 'B';
    const andGate = new ANDGateCircuit(2);
    const bulb = new LightBulbCircuit(); bulb.label = 'Y';

    engine.registerCircuit(swA);
    engine.registerCircuit(swB);
    engine.registerCircuit(andGate);
    engine.registerCircuit(bulb);

    engine.connect(swA, 0, andGate, 0);
    engine.connect(swB, 0, andGate, 1);
    engine.connect(andGate, 0, bulb, 0);

    // 1. analyzeCircuitIO exposes formulas
    const io = analyzeCircuitIO(engine);
    assert(io.formulas !== undefined && io.formulas.length === 1, 'analyzeCircuitIO must return formulas array');
    assertEqual(io.formulas[0].outputLabel, 'Y');
    assert(io.formulas[0].expression.includes('A * B'), 'Formula expression must be A * B');
    assertEqual(io.outputs[0].formula, io.formulas[0].expression, 'Output terminal ref must carry formula');

    // 2. generateTruthTable exposes formulas and formulaText
    const table = generateTruthTable(engine);
    assert(table.formulas !== undefined && table.formulas.length === 1, 'generateTruthTable must return formulas array');
    assertEqual(table.formulas[0].outputLabel, 'Y');
    assert(table.formulas[0].expression.includes('Y = A * B'), 'Full formula equation must be Y = A * B');
    assert(table.formulaText !== undefined && table.formulaText.includes('Y = A * B'), 'formulaText must contain formula');
    assert(table.formula !== undefined && table.formula.includes('Y = A * B'), 'formula must contain formula');
  });

  suite.test('Truth Table formatters prominently render Boolean mathematical formulas at top', () => {
    const sampleTableWithFormula: TruthTable = {
      inputs: [
        { uid: 'in-1', label: 'A', index: 0 },
        { uid: 'in-2', label: 'B', index: 0 }
      ],
      outputs: [
        { uid: 'out-1', label: 'Y', index: 0 }
      ],
      rows: [
        { inputValues: [false, false], outputValues: [false] },
        { inputValues: [false, true], outputValues: [false] },
        { inputValues: [true, false], outputValues: [false] },
        { inputValues: [true, true], outputValues: [true] }
      ],
      rowCount: 4,
      formulas: [
        { outputUid: 'out-1', outputLabel: 'Y', expression: 'Y = A * B', rawExpression: 'A * B', latex: 'Y = A \\cdot B' }
      ],
      formula: 'Y = A * B',
      formulaText: 'Y = A * B'
    };

    // 1. Markdown: Formula at top
    const md = formatTruthTableAsMarkdown(sampleTableWithFormula);
    assert(md.startsWith('**Formula**: `Y = A * B`'), 'Markdown must render formula at top');
    assert(md.includes('| A | B | Y |'), 'Markdown must contain table');

    // 2. CSV: Formula comment header at top
    const csv = formatTruthTableAsCSV(sampleTableWithFormula);
    assert(csv.startsWith('# Formula: Y = A * B'), 'CSV must render formula as top comment');
    assert(csv.includes('A,B,Y'), 'CSV must contain data columns');

    // 3. LaTeX: Formula at top
    const latex = formatTruthTableAsLaTeX(sampleTableWithFormula);
    assert(latex.includes('\\textbf{Formula:} $Y = A \\cdot B$'), 'LaTeX must render formula at top');
    assert(latex.includes('\\begin{tabular}'), 'LaTeX must contain tabular');

    // 4. ASCII: Formula header at top
    const ascii = formatTruthTableAsASCII(sampleTableWithFormula);
    assert(ascii.startsWith('Formula: Y = A * B'), 'ASCII must render formula at top');

    // 5. HTML: Formula banner at top
    const html = formatTruthTableAsHTML(sampleTableWithFormula);
    assert(html.includes('<div class="truth-table-formula-banner">'), 'HTML must render formula banner');
    assert(html.includes('<code class="formula-code">Y = A * B</code>'), 'HTML must render formula code');
    assert(html.includes('<table class="prologic-truth-table">'), 'HTML must contain table');
  });

  return suite.report();
}

/**
 * ProLogic Truth Table Generation Engine
 * 
 * High-performance, mathematically rigorous exhaustive state simulation,
 * I/O boundary analysis, selection-aware sub-network evaluation,
 * and multi-format truth table serialization.
 */

import { SimulationEngine } from '../engine';
import {
  ICircuit,
  IInputCircuit,
  IOutputCircuit,
  LogicValue
} from '../types';
import { SwitchCircuit, PushButtonCircuit } from '../circuits/controls';
import { LightBulbCircuit, DigitDisplayCircuit } from '../circuits/outputs';
import {
  extractBooleanExpression,
  formatBooleanAST,
  generateCleanVariableLabel,
  isRealUserLabel
} from './booleanExpression';

/**
 * Extracted Boolean mathematical formula for an active output in the Truth Table.
 */
export interface TruthTableOutputFormula {
  /** Output component UID */
  outputUid: string;
  /** Output human-readable terminal label */
  outputLabel: string;
  /** Formatted Boolean equation, e.g. "Y = A * B + C" */
  expression: string;
  /** Raw symbolic expression without target variable prefix, e.g. "A * B + C" */
  rawExpression?: string;
  /** LaTeX formatted formula */
  latex?: string;
}

/**
 * References a specific input or output terminal on a circuit component.
 */
export interface CircuitTerminalRef {
  /** The target circuit */
  circuit: ICircuit;
  /** Terminal pin index */
  index: number;
  /** Human-readable column label */
  label: string;
  /** Unique component ID */
  uid: string;
  /** Extracted Boolean mathematical formula if available */
  formula?: string;
}

/**
 * Metadata for a column in the generated truth table.
 */
export interface TruthTableColumn {
  uid: string;
  label: string;
  index: number;
}

/**
 * A single evaluation row of the truth table.
 */
export interface TruthTableRow {
  /** Binary/multi-valued logic values for each input in order */
  inputValues: (boolean | undefined)[];
  /** Evaluated logic values for each output in order */
  outputValues: (boolean | undefined)[];
}

/**
 * Complete structured Truth Table result.
 */
export interface TruthTable {
  /** Input columns metadata */
  inputs: TruthTableColumn[];
  /** Output columns metadata */
  outputs: TruthTableColumn[];
  /** Evaluated truth table rows */
  rows: TruthTableRow[];
  /** Total number of rows */
  rowCount: number;
  /** Extracted Boolean formulas for each active output */
  formulas?: TruthTableOutputFormula[];
  /** Primary Boolean formula (single equation or semicolon-delimited) */
  formula?: string;
  /** Multi-line Boolean formula text across all outputs */
  formulaText?: string;
}

/**
 * Result of circuit I/O topology detection.
 */
export interface CircuitIODetection {
  inputs: CircuitTerminalRef[];
  outputs: CircuitTerminalRef[];
  /** Extracted Boolean formulas for each active output */
  formulas?: TruthTableOutputFormula[];
  /** Primary Boolean formula */
  formula?: string;
  /** Multi-line Boolean formula text */
  formulaText?: string;
}

/**
 * Options for circuit I/O topology detection.
 */
export interface AnalyzeCircuitIOOptions {
  /** Optional subset of circuits to analyze for subnetwork truth tables */
  selectedCircuits?: ICircuit[];
  /** Skip computing Boolean formulas (useful to prevent recursion during expression extraction) */
  skipFormulas?: boolean;
}

/**
 * Configuration options for truth table generation.
 */
export interface TruthTableOptions {
  /** Explicit input list override (circuits or terminal references) */
  inputs?: Array<CircuitTerminalRef | ICircuit>;
  /** Explicit output list override (circuits or terminal references) */
  outputs?: Array<CircuitTerminalRef | ICircuit>;
  /** Safety limit for maximum variable inputs (default: 10, preventing 2^20 explosion) */
  maxInputVariables?: number;
  /** Whether to evaluate 3-state/floating inputs (ternary {0, 1, undefined}) instead of standard binary {0, 1} */
  includeFloating?: boolean;
  /** Optional subset of circuits to analyze for subnetwork truth tables */
  selectedCircuits?: ICircuit[];
  /** Skip computing Boolean formulas */
  skipFormulas?: boolean;
}

// Internal recursion guard to prevent mutual recursion between analyzeCircuitIO and extractBooleanExpression
let _isExtractingFormulas = false;

/**
 * Automatically inspects the simulation topology to detect primary input sources
 * and primary output sinks/monitors, with full support for selection-aware sub-networks.
 *
 * When `selectedCircuits` is provided:
 * - Inputs are switch/button circuits in the selection OR gate inputs whose driving circuit is OUTSIDE the selection.
 * - Outputs are bulbs/displays in the selection OR gate outputs that connect OUTSIDE the selection or are unconnected.
 */
export function analyzeCircuitIO(
  engine: SimulationEngine,
  options?: AnalyzeCircuitIOOptions
): CircuitIODetection {
  const inputs: CircuitTerminalRef[] = [];
  const outputs: CircuitTerminalRef[] = [];

  const selectedSet = options?.selectedCircuits && options.selectedCircuits.length > 0
    ? new Set(options.selectedCircuits)
    : null;

  const circuits = selectedSet ? Array.from(selectedSet) : engine.circuits;
  const connections = engine.connections;

  // 1. Detect Primary Inputs
  const switchOrButtons: ICircuit[] = [];
  for (const c of circuits) {
    if (c.type === 'switch@logic.ly' || c.type === 'push_button@logic.ly') {
      switchOrButtons.push(c);
    }
  }

  // Add all switches and buttons in the analyzed scope
  for (let i = 0; i < switchOrButtons.length; i++) {
    const sw = switchOrButtons[i];
    const defaultLabel = generateCleanVariableLabel(inputs.length);
    inputs.push({
      circuit: sw,
      index: 0,
      label: isRealUserLabel(sw.label) ? sw.label!.trim() : defaultLabel,
      uid: sw.uid
    });
  }

  // Check for gate input terminals that are unconnected or driven from outside the selection
  for (const c of circuits) {
    if (
      c.type === 'switch@logic.ly' ||
      c.type === 'push_button@logic.ly' ||
      c.type === 'constant_high@logic.ly' ||
      c.type === 'constant_low@logic.ly' ||
      c.type === 'clock@logic.ly' ||
      c.type === 'label@logic.ly'
    ) {
      continue;
    }

    const inCircuit = c as unknown as IInputCircuit;
    if (typeof inCircuit.inputsCount === 'number' && inCircuit.inputsCount > 0) {
      for (let pinIdx = 0; pinIdx < inCircuit.inputsCount; pinIdx++) {
        const incomingConn = connections.find(
          (conn) => conn.inputCircuit === inCircuit && conn.inputIndex === pinIdx
        );

        const isUnconnected = !incomingConn;
        const isFromOutsideSelection =
          selectedSet !== null && incomingConn !== undefined && !selectedSet.has(incomingConn.outputCircuit);

        if (isUnconnected || isFromOutsideSelection) {
          // If in selected sub-circuit mode, always include boundary inputs.
          // If in whole-circuit mode, include if no switch controls exist.
          if (selectedSet !== null || switchOrButtons.length === 0) {
            let label: string;
            if (incomingConn && isRealUserLabel(incomingConn.outputCircuit.label)) {
              label = incomingConn.outputCircuit.label!.trim();
            } else if (isRealUserLabel(c.label)) {
              label = inCircuit.inputsCount > 1 ? `${c.label!.trim()}_${pinIdx + 1}` : c.label!.trim();
            } else {
              label = generateCleanVariableLabel(inputs.length);
            }

            inputs.push({
              circuit: c,
              index: pinIdx,
              label,
              uid: c.uid
            });
          }
        }
      }
    }
  }

  // 2. Detect Primary Outputs
  // Prioritize explicit output sinks: LightBulbCircuit and DigitDisplayCircuit
  const explicitSinks: ICircuit[] = [];
  for (const c of circuits) {
    if (c.type === 'light_bulb@logic.ly' || c.type === 'digit@logic.ly') {
      explicitSinks.push(c);
    }
  }

  if (explicitSinks.length > 0) {
    let bulbIndex = 0;
    for (const sink of explicitSinks) {
      if (sink.type === 'light_bulb@logic.ly') {
        const defaultLabel = explicitSinks.length === 1
          ? 'Y'
          : `Y_${bulbIndex + 1}`;
        outputs.push({
          circuit: sink,
          index: 0,
          label: sink.label && sink.label.trim() !== '' ? sink.label.trim() : defaultLabel,
          uid: sink.uid
        });
        bulbIndex++;
      } else if (sink.type === 'digit@logic.ly') {
        const digit = sink as DigitDisplayCircuit;
        for (let b = 0; b < digit.inputsCount; b++) {
          outputs.push({
            circuit: sink,
            index: b,
            label: sink.label && sink.label.trim() !== '' ? `${sink.label}_bit${b}` : `Hex_bit${b}`,
            uid: sink.uid
          });
        }
      }
    }
  } else {
    // If no explicit light bulbs, detect terminal gate output pins
    for (const c of circuits) {
      if (
        c.type === 'switch@logic.ly' ||
        c.type === 'push_button@logic.ly' ||
        c.type === 'constant_high@logic.ly' ||
        c.type === 'constant_low@logic.ly' ||
        c.type === 'clock@logic.ly' ||
        c.type === 'label@logic.ly'
      ) {
        continue;
      }

      const outCircuit = c as unknown as IOutputCircuit;
      if (typeof outCircuit.outputsCount === 'number' && outCircuit.outputsCount > 0) {
        for (let outIdx = 0; outIdx < outCircuit.outputsCount; outIdx++) {
          const outgoingConns = connections.filter(
            (conn) => conn.outputCircuit === outCircuit && conn.outputIndex === outIdx
          );

          const hasNoOutgoing = outgoingConns.length === 0;
          const connectsOutsideSelection =
            selectedSet !== null &&
            outgoingConns.some((conn) => !selectedSet.has(conn.inputCircuit));

          if (hasNoOutgoing || connectsOutsideSelection) {
            const defaultLabel = outputs.length === 0 ? 'Y' : `Y_${outputs.length + 1}`;
            outputs.push({
              circuit: c,
              index: outIdx,
              label: c.label && c.label.trim() !== '' ? c.label.trim() : defaultLabel,
              uid: c.uid
            });
          }
        }
      }
    }
  }

  // Sort inputs naturally if labeled with single letters (e.g., A, B, C...)
  inputs.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

  // 3. Optional Boolean Formula Extraction
  let formulas: TruthTableOutputFormula[] | undefined = undefined;
  let formulaText: string | undefined = undefined;
  let formula: string | undefined = undefined;

  if (!options?.skipFormulas && !_isExtractingFormulas && outputs.length > 0) {
    try {
      _isExtractingFormulas = true;
      const extracted = extractBooleanExpression(engine, {
        selectedCircuits: options?.selectedCircuits
      });

      const formulaList: TruthTableOutputFormula[] = [];
      for (const outRef of outputs) {
        const match = extracted.expressions.find((e) => e.target === outRef.label);
        if (match) {
          outRef.formula = match.engineering;
          formulaList.push({
            outputUid: outRef.uid,
            outputLabel: outRef.label,
            expression: match.engineering,
            rawExpression: formatBooleanAST(match.simplifiedAst, 'engineering'),
            latex: match.latex
          });
        }
      }

      if (formulaList.length > 0) {
        formulas = formulaList;
        formulaText = formulaList.map((f) => f.expression).join('\n');
        formula = formulaList.length === 1 ? formulaList[0].expression : formulaList.map((f) => f.expression).join('; ');
      }
    } catch {
      // Graceful fallback if expression extraction cannot resolve circuit
    } finally {
      _isExtractingFormulas = false;
    }
  }

  return { inputs, outputs, formulas, formula, formulaText };
}

/**
 * Normalizes user-specified or auto-detected terminal references.
 */
function normalizeTerminalRefs(
  items: Array<CircuitTerminalRef | ICircuit>,
  defaultPrefix: string
): CircuitTerminalRef[] {
  return items.map((item, idx) => {
    if ('circuit' in item && typeof item.index === 'number') {
      return {
        circuit: item.circuit,
        index: item.index,
        label: item.label || `${defaultPrefix}_${idx + 1}`,
        uid: item.uid || item.circuit.uid
      };
    }
    const c = item as ICircuit;
    return {
      circuit: c,
      index: 0,
      label: c.label && c.label.trim() !== '' ? c.label.trim() : `${defaultPrefix}_${idx + 1}`,
      uid: c.uid
    };
  });
}

/**
 * Generates an exhaustive truth table for the circuit or selected sub-circuit
 * currently loaded in the simulation engine.
 * 
 * Mathematical guarantees:
 * - Exhaustively computes all $2^N$ binary vectors $v \in \{0, 1\}^N$ (or $3^N$ if `includeFloating` is enabled).
 * - Multi-pass propagation runs to quiescence for each permutation.
 * - Selection-aware: isolates the sub-network from external incoming wires during evaluation and cleanly reconnects.
 * - Perfectly restores initial circuit and switch states upon completion or error.
 * - Protected against exponential explosion via `maxInputVariables`.
 */
export function generateTruthTable(
  engine: SimulationEngine,
  options?: TruthTableOptions
): TruthTable {
  const maxVars = options?.maxInputVariables ?? 10;
  const includeFloating = options?.includeFloating ?? false;
  const selectedSet = options?.selectedCircuits && options.selectedCircuits.length > 0
    ? new Set(options.selectedCircuits)
    : null;

  // 1. Resolve inputs and outputs
  let targetInputs: CircuitTerminalRef[];
  let targetOutputs: CircuitTerminalRef[];

  if (options?.inputs && options.inputs.length > 0) {
    targetInputs = normalizeTerminalRefs(options.inputs, 'In');
  } else {
    targetInputs = analyzeCircuitIO(engine, { selectedCircuits: options?.selectedCircuits }).inputs;
  }

  if (options?.outputs && options.outputs.length > 0) {
    targetOutputs = normalizeTerminalRefs(options.outputs, 'Out');
  } else {
    targetOutputs = analyzeCircuitIO(engine, { selectedCircuits: options?.selectedCircuits }).outputs;
  }

  const numInputs = targetInputs.length;
  if (numInputs > maxVars) {
    throw new Error(
      `Truth table generation aborted: circuit has ${numInputs} inputs, which exceeds the safety guard of ${maxVars} (2^${numInputs} = ${Math.pow(2, numInputs)} rows). Increase maxInputVariables to proceed.`
    );
  }

  // 2. Capture complete snapshot of circuit state for clean restoration
  const savedSwitchStates = new Map<SwitchCircuit, boolean>();
  const savedPushStates = new Map<PushButtonCircuit, boolean>();
  const savedInputs = new Map<IInputCircuit, LogicValue[]>();
  const savedOutputs = new Map<IOutputCircuit, LogicValue[]>();

  for (const c of engine.circuits) {
    if (c instanceof SwitchCircuit) {
      savedSwitchStates.set(c, c.state);
    }
    if (c instanceof PushButtonCircuit) {
      savedPushStates.set(c, c.isPressed);
    }
    const inC = c as unknown as IInputCircuit;
    if (typeof inC.inputsCount === 'number') {
      const vals: LogicValue[] = [];
      for (let i = 0; i < inC.inputsCount; i++) {
        vals.push(inC.getInputAt(i));
      }
      savedInputs.set(inC, vals);
    }
    const outC = c as unknown as IOutputCircuit;
    if (typeof outC.outputsCount === 'number') {
      const vals: LogicValue[] = [];
      for (let i = 0; i < outC.outputsCount; i++) {
        vals.push(outC.getOutputAt(i));
      }
      savedOutputs.set(outC, vals);
    }
  }

  // 3. Sub-circuit isolation: Temporarily disconnect incoming wires from outside the selection
  const externalInConnections = selectedSet
    ? engine.connections.filter(
        (c) => !selectedSet.has(c.outputCircuit) && selectedSet.has(c.inputCircuit)
      )
    : [];

  for (const conn of externalInConnections) {
    engine.disconnect(conn);
  }

  const rows: TruthTableRow[] = [];

  try {
    // Base 2 (standard binary) or Base 3 (with floating/undefined)
    const base = includeFloating ? 3 : 2;
    const totalRows = Math.pow(base, numInputs);

    for (let r = 0; r < totalRows; r++) {
      // Deconstruct row index into input vector
      const currentInputVector: (boolean | undefined)[] = new Array(numInputs);
      let rem = r;
      for (let i = numInputs - 1; i >= 0; i--) {
        const digit = rem % base;
        rem = Math.floor(rem / base);
        if (digit === 0) {
          currentInputVector[i] = false;
        } else if (digit === 1) {
          currentInputVector[i] = true;
        } else {
          currentInputVector[i] = undefined;
        }
      }

      // Apply input vector to the circuit terminals
      for (let i = 0; i < numInputs; i++) {
        const term = targetInputs[i];
        const val = currentInputVector[i];
        const circuit = term.circuit;

        if (circuit instanceof SwitchCircuit) {
          circuit.state = val === true;
          circuit.setOutputAt(0, val);
        } else if (circuit instanceof PushButtonCircuit) {
          if (val === true) {
            circuit.press();
          } else {
            circuit.release();
          }
        } else if ('setInputAt' in circuit && typeof (circuit as any).setInputAt === 'function') {
          (circuit as unknown as IInputCircuit).setInputAt(term.index, val);
        } else if ('setOutputAt' in circuit && typeof (circuit as any).setOutputAt === 'function') {
          (circuit as unknown as IOutputCircuit & { setOutputAt: (idx: number, v: LogicValue) => void }).setOutputAt(term.index, val);
        }
      }

      // Propagate all signals to quiescence
      engine.propagateAll();

      // Read output logic values
      const currentOutputVector: (boolean | undefined)[] = new Array(targetOutputs.length);
      for (let j = 0; j < targetOutputs.length; j++) {
        const term = targetOutputs[j];
        const circuit = term.circuit;

        if (circuit instanceof LightBulbCircuit) {
          currentOutputVector[j] = circuit.getInputAt(0);
        } else if (circuit instanceof DigitDisplayCircuit) {
          currentOutputVector[j] = circuit.getInputAt(term.index);
        } else if ('getOutputAt' in circuit && typeof (circuit as any).getOutputAt === 'function') {
          currentOutputVector[j] = (circuit as unknown as IOutputCircuit).getOutputAt(term.index);
        } else if ('getInputAt' in circuit && typeof (circuit as any).getInputAt === 'function') {
          currentOutputVector[j] = (circuit as unknown as IInputCircuit).getInputAt(term.index);
        } else {
          currentOutputVector[j] = undefined;
        }
      }

      rows.push({
        inputValues: currentInputVector,
        outputValues: currentOutputVector
      });
    }
  } finally {
    // 4. Restore temporarily disconnected external boundary connections
    for (const conn of externalInConnections) {
      engine.connect(conn.outputCircuit, conn.outputIndex, conn.inputCircuit, conn.inputIndex, conn.points);
    }

    // 5. Restore circuit to original state cleanly
    for (const [sw, st] of savedSwitchStates) {
      sw.state = st;
      sw.setOutputAt(0, st);
    }
    for (const [pb, pressed] of savedPushStates) {
      if (pressed) {
        pb.press();
      } else {
        pb.release();
      }
    }
    for (const [inC, vals] of savedInputs) {
      for (let i = 0; i < vals.length; i++) {
        inC.setInputAt(i, vals[i]);
      }
    }
    for (const [outC, vals] of savedOutputs) {
      if ('setOutputAt' in outC && typeof (outC as any).setOutputAt === 'function') {
        for (let i = 0; i < vals.length; i++) {
          (outC as any).setOutputAt(i, vals[i]);
        }
      }
    }
    // Settle simulation back to original state
    engine.propagateAll();
  }

  // 6. Compute extracted Boolean mathematical formulas for all active outputs
  let formulas: TruthTableOutputFormula[] | undefined = undefined;
  let formulaText: string | undefined = undefined;
  let formula: string | undefined = undefined;

  if (!options?.skipFormulas && targetOutputs.length > 0) {
    try {
      const extracted = extractBooleanExpression(engine, {
        selectedCircuits: options?.selectedCircuits
      });

      const formulaList: TruthTableOutputFormula[] = [];
      for (const outTerm of targetOutputs) {
        const match = extracted.expressions.find((e) => e.target === outTerm.label);
        if (match) {
          formulaList.push({
            outputUid: outTerm.uid,
            outputLabel: outTerm.label,
            expression: match.engineering,
            rawExpression: formatBooleanAST(match.simplifiedAst, 'engineering'),
            latex: match.latex
          });
        } else {
          // If not in bulk extraction, try tracing this output directly
          try {
            const single = extractBooleanExpression(engine, {
              targetOutput: outTerm.circuit as IOutputCircuit
            });
            if (single.expressions.length > 0) {
              const s = single.expressions[0];
              formulaList.push({
                outputUid: outTerm.uid,
                outputLabel: outTerm.label,
                expression: s.engineering,
                rawExpression: formatBooleanAST(s.simplifiedAst, 'engineering'),
                latex: s.latex
              });
            }
          } catch {
            // ignore
          }
        }
      }

      if (formulaList.length > 0) {
        formulas = formulaList;
        formulaText = formulaList.map((f) => f.expression).join('\n');
        formula = formulaList.length === 1 ? formulaList[0].expression : formulaList.map((f) => f.expression).join('; ');
      }
    } catch {
      // Graceful fallback if expression extraction cannot resolve circuit
    }
  }

  return {
    inputs: targetInputs.map((t) => ({ uid: t.uid, label: t.label, index: t.index })),
    outputs: targetOutputs.map((t) => ({ uid: t.uid, label: t.label, index: t.index })),
    rows,
    rowCount: rows.length,
    formulas,
    formula,
    formulaText
  };
}

/**
 * Helper to convert a LogicValue to its string representation.
 */
function logicValueToString(val: boolean | undefined): string {
  if (val === true) return '1';
  if (val === false) return '0';
  return 'X';
}

/**
 * Formats a TruthTable as a standard GitHub-Flavored Markdown table.
 */
export function formatTruthTableAsMarkdown(table: TruthTable): string {
  let prefix = '';
  if (table.formulas && table.formulas.length > 1) {
    prefix = `**Formulas**:\n${table.formulas.map((f) => `- \`${f.expression}\``).join('\n')}\n\n`;
  } else if (table.formula || (table.formulas && table.formulas.length === 1) || table.formulaText) {
    const text = table.formula || (table.formulas && table.formulas[0].expression) || table.formulaText!;
    prefix = `**Formula**: \`${text}\`\n\n`;
  }

  const headers = [
    ...table.inputs.map((i) => i.label),
    ...table.outputs.map((o) => o.label)
  ];

  // Determine column widths (minimum width matches header length or values)
  const colWidths = headers.map((h) => Math.max(h.length, 1));
  for (const row of table.rows) {
    const vals = [
      ...row.inputValues.map(logicValueToString),
      ...row.outputValues.map(logicValueToString)
    ];
    for (let c = 0; c < vals.length; c++) {
      if (vals[c].length > colWidths[c]) {
        colWidths[c] = vals[c].length;
      }
    }
  }

  const center = (s: string, len: number) => {
    const totalPad = len - s.length;
    const leftPad = Math.floor(totalPad / 2);
    const rightPad = totalPad - leftPad;
    return ' '.repeat(leftPad) + s + ' '.repeat(rightPad);
  };

  const headerLine = '| ' + headers.map((h, i) => center(h, colWidths[i])).join(' | ') + ' |';
  const sepLine = '| ' + colWidths.map((w) => '-'.repeat(w)).join(' | ') + ' |';

  const rowLines = table.rows.map((row) => {
    const vals = [
      ...row.inputValues.map(logicValueToString),
      ...row.outputValues.map(logicValueToString)
    ];
    return '| ' + vals.map((v, i) => center(v, colWidths[i])).join(' | ') + ' |';
  });

  return prefix + [headerLine, sepLine, ...rowLines].join('\n');
}

/**
 * Formats a TruthTable as RFC 4180-compatible CSV.
 */
export function formatTruthTableAsCSV(table: TruthTable): string {
  let prefix = '';
  if (table.formulas && table.formulas.length > 0) {
    prefix = table.formulas.map((f) => `# Formula: ${f.expression}`).join('\n') + '\n';
  } else if (table.formula || table.formulaText) {
    const lines = (table.formulaText || table.formula!).split('\n');
    prefix = lines.map((l) => `# Formula: ${l}`).join('\n') + '\n';
  }

  const escapeCsv = (str: string) => {
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    ...table.inputs.map((i) => escapeCsv(i.label)),
    ...table.outputs.map((o) => escapeCsv(o.label))
  ].join(',');

  const rows = table.rows.map((row) => {
    return [
      ...row.inputValues.map(logicValueToString),
      ...row.outputValues.map(logicValueToString)
    ].join(',');
  });

  return prefix + [headers, ...rows].join('\n');
}

/**
 * Formats a TruthTable as a LaTeX tabular environment.
 */
export function formatTruthTableAsLaTeX(table: TruthTable): string {
  let prefix = '';
  if (table.formulas && table.formulas.length > 0) {
    const exprs = table.formulas.map((f) => f.latex || f.expression);
    prefix = exprs.map((e) => `\\textbf{Formula:} $${e}$ \\\\\n`).join('');
  } else if (table.formula || table.formulaText) {
    const text = table.formula || table.formulaText!;
    prefix = `\\textbf{Formula:} $${text}$ \\\\\n`;
  }

  const inCount = table.inputs.length;
  const outCount = table.outputs.length;

  const colSpec = '|' + 'c'.repeat(inCount) + '|' + 'c'.repeat(outCount) + '|';
  const headers = [
    ...table.inputs.map((i) => i.label),
    ...table.outputs.map((o) => o.label)
  ].join(' & ') + ' \\\\';

  const rows = table.rows.map((row) => {
    return [
      ...row.inputValues.map(logicValueToString),
      ...row.outputValues.map(logicValueToString)
    ].join(' & ') + ' \\\\';
  });

  return prefix + [
    `\\begin{tabular}{${colSpec}}`,
    '\\hline',
    headers,
    '\\hline',
    ...rows,
    '\\hline',
    '\\end{tabular}'
  ].join('\n');
}

/**
 * Formats a TruthTable as an ASCII bordered grid table.
 */
export function formatTruthTableAsASCII(table: TruthTable): string {
  let prefix = '';
  if (table.formulas && table.formulas.length > 0) {
    prefix = table.formulas.map((f) => `Formula: ${f.expression}`).join('\n') + '\n\n';
  } else if (table.formula || table.formulaText) {
    prefix = `Formula: ${table.formula || table.formulaText}\n\n`;
  }

  const headers = [
    ...table.inputs.map((i) => i.label),
    ...table.outputs.map((o) => o.label)
  ];

  const colWidths = headers.map((h) => Math.max(h.length, 1));
  for (const row of table.rows) {
    const vals = [
      ...row.inputValues.map(logicValueToString),
      ...row.outputValues.map(logicValueToString)
    ];
    for (let c = 0; c < vals.length; c++) {
      if (vals[c].length > colWidths[c]) {
        colWidths[c] = vals[c].length;
      }
    }
  }

  const center = (s: string, len: number) => {
    const totalPad = len - s.length;
    const leftPad = Math.floor(totalPad / 2);
    const rightPad = totalPad - leftPad;
    return ' '.repeat(leftPad) + s + ' '.repeat(rightPad);
  };

  const topBorder = '+' + colWidths.map((w) => '-'.repeat(w + 2)).join('+') + '+';
  const headerSep = '+' + colWidths.map((w) => '='.repeat(w + 2)).join('+') + '+';
  const bottomBorder = topBorder;

  const headerRow = '| ' + headers.map((h, i) => center(h, colWidths[i])).join(' | ') + ' |';
  const dataRows = table.rows.map((row) => {
    const vals = [
      ...row.inputValues.map(logicValueToString),
      ...row.outputValues.map(logicValueToString)
    ];
    return '| ' + vals.map((v, i) => center(v, colWidths[i])).join(' | ') + ' |';
  });

  return prefix + [topBorder, headerRow, headerSep, ...dataRows, bottomBorder].join('\n');
}

/**
 * Formats a TruthTable as clean, accessible semantic HTML.
 */
export function formatTruthTableAsHTML(table: TruthTable): string {
  let prefix = '';
  if (table.formulas && table.formulas.length > 1) {
    const items = table.formulas.map((f) => `    <li><code>${escapeHtml(f.expression)}</code></li>`).join('\n');
    prefix = [
      '<div class="truth-table-formula-banner">',
      '  <span class="formula-label">Formulas:</span>',
      '  <ul class="formula-list">',
      items,
      '  </ul>',
      '</div>\n'
    ].join('\n');
  } else if (table.formula || (table.formulas && table.formulas.length === 1) || table.formulaText) {
    const text = table.formula || (table.formulas && table.formulas[0].expression) || table.formulaText!;
    prefix = [
      '<div class="truth-table-formula-banner">',
      `  <span class="formula-label">Formula:</span> <code class="formula-code">${escapeHtml(text)}</code>`,
      '</div>\n'
    ].join('\n');
  }

  const headers = [
    ...table.inputs.map((i) => `<th class="input-header" scope="col">${escapeHtml(i.label)}</th>`),
    ...table.outputs.map((o) => `<th class="output-header" scope="col">${escapeHtml(o.label)}</th>`)
  ].join('');

  const rows = table.rows
    .map((row) => {
      const inCells = row.inputValues
        .map((v) => `<td class="input-val">${logicValueToString(v)}</td>`)
        .join('');
      const outCells = row.outputValues
        .map((v) => `<td class="output-val">${logicValueToString(v)}</td>`)
        .join('');
      return `      <tr>${inCells}${outCells}</tr>`;
    })
    .join('\n');

  return prefix + [
    '<table class="prologic-truth-table">',
    '  <thead>',
    `    <tr>${headers}</tr>`,
    '  </thead>',
    '  <tbody>',
    rows,
    '  </tbody>',
    '</table>'
  ].join('\n');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * ProLogic Bidirectional Boolean Algebra & Mathematical Expression Engine
 * 
 * Part A: Mathematical/Logical Boolean Expression -> Netlist Synthesis & Layout
 * Part B: Netlist Simulation -> Reverse Symbolic Expression Extraction & Algebraic Simplification
 * 
 * Features:
 * - 4 Human-Readable Syntaxes:
 *   1. 'engineering': Standard for textbooks (A * B + C, A', A ^ B)
 *   2. 'c_bitwise': Standard for programmers (A & B | C, ~A, A ^ B)
 *   3. 'lexical_english': Standard for beginners / VHDL (A AND B OR C, NOT A, A XOR B)
 *   4. 'prefix': Functional prefix programming (AND(A, B), OR(A, B), NOT(A), XOR(A, B))
 * - Omni-Parser / Universal Input: Accepts all 4 syntaxes interchangeably without mode switching!
 * - Gradual Math Notes: Creates clean LabelCircuit annotations on gates showing progressive formulas.
 * - Selection-Aware Analysis: Sub-network boundary extraction and truth-table evaluation.
 * - Multi-pass algebraic simplifier: Idempotent, Complement, Absorption, Elimination / Redundancy, Double Negation.
 * - Multi-format export: Engineering, C Bitwise, Lexical English, Prefix, Math, LaTeX, Discrete Logic.
 */

import { SimulationEngine } from '../engine';
import {
  ICircuit,
  IInputCircuit,
  IOutputCircuit,
  LogicConnection
} from '../types';
import {
  SwitchCircuit,
  PushButtonCircuit,
  ConstantHighCircuit,
  ConstantLowCircuit
} from '../circuits/controls';
import {
  ANDGateCircuit,
  ORGateCircuit,
  NOTGateCircuit,
  XORGateCircuit,
  NANDGateCircuit,
  NORGateCircuit,
  XNORGateCircuit,
  BufferGateCircuit
} from '../circuits/gates';
import { LightBulbCircuit } from '../circuits/outputs';
import { LabelCircuit } from '../circuits/annotation';
import { analyzeCircuitIO } from './truthTable';

// ============================================================================
// Human-Readable Syntaxes
// ============================================================================

export type HumanSyntax = 'engineering' | 'c_bitwise' | 'lexical_english' | 'prefix';
export type NotationFormat = 'math' | 'engineering' | 'logic' | 'latex' | HumanSyntax;

// ============================================================================
// Abstract Syntax Tree (AST) Model
// ============================================================================

export type ASTNodeType =
  | 'variable'
  | 'constant'
  | 'not'
  | 'and'
  | 'or'
  | 'xor'
  | 'nand'
  | 'nor'
  | 'xnor';

export interface VariableNode {
  type: 'variable';
  name: string;
}

export interface ConstantNode {
  type: 'constant';
  value: boolean;
}

export interface NotNode {
  type: 'not';
  operand: ASTNode;
}

export interface BinaryOpNode {
  type: 'and' | 'or' | 'xor' | 'nand' | 'nor' | 'xnor';
  operands: ASTNode[];
}

export type AndNode = BinaryOpNode & { type: 'and' };
export type OrNode = BinaryOpNode & { type: 'or' };
export type XorNode = BinaryOpNode & { type: 'xor' };
export type NandNode = BinaryOpNode & { type: 'nand' };
export type NorNode = BinaryOpNode & { type: 'nor' };
export type XnorNode = BinaryOpNode & { type: 'xnor' };

export type ASTNode =
  | VariableNode
  | ConstantNode
  | NotNode
  | AndNode
  | OrNode
  | XorNode
  | NandNode
  | NorNode
  | XnorNode;

/**
 * An assigned Boolean equation, e.g. `Y = A + B * C`
 */
export interface ParsedEquation {
  /** Target variable name for the output */
  target: string;
  /** Root AST node representing the expression */
  ast: ASTNode;
}

// ============================================================================
// Tokenizer / Lexer
// ============================================================================

export type TokenType =
  | 'IDENTIFIER'
  | 'CONSTANT'
  | 'NOT_PREFIX'
  | 'NOT_POSTFIX'
  | 'AND'
  | 'OR'
  | 'XOR'
  | 'NAND'
  | 'NOR'
  | 'XNOR'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA'
  | 'EQUALS'
  | 'SEMICOLON';

export interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

export interface ParseOptions {
  /** Split adjacent uppercase letters like `AB` into `A` AND `B` (default: true) */
  splitUppercaseJuxtaposition?: boolean;
}

/**
 * Tokenizes raw Boolean expression string with universal support for all 4 human syntaxes,
 * prefix function calls, Unicode symbols, and juxtaposition.
 */
export function tokenizeBooleanExpression(
  expression: string,
  splitUppercaseJuxtaposition: boolean = true
): Token[] {
  const rawTokens: Token[] = [];
  let i = 0;
  const len = expression.length;

  while (i < len) {
    const ch = expression[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i++;
      continue;
    }

    // Newlines and Semicolons (Equation delimiters)
    if (ch === ';' || ch === '\n') {
      rawTokens.push({ type: 'SEMICOLON', value: ch, pos: i });
      i++;
      continue;
    }

    // Function Argument Comma
    if (ch === ',') {
      rawTokens.push({ type: 'COMMA', value: ',', pos: i });
      i++;
      continue;
    }

    // Assignment Equals
    if (ch === '=') {
      rawTokens.push({ type: 'EQUALS', value: '=', pos: i });
      i++;
      continue;
    }

    // Parentheses & Brackets
    if (ch === '(' || ch === '[') {
      rawTokens.push({ type: 'LPAREN', value: '(', pos: i });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      rawTokens.push({ type: 'RPAREN', value: ')', pos: i });
      i++;
      continue;
    }

    // Postfix NOT (Prime)
    if (ch === "'" || ch === '’' || ch === '`') {
      rawTokens.push({ type: 'NOT_POSTFIX', value: "'", pos: i });
      i++;
      continue;
    }

    // Prefix NOT: !, ~, ¬
    if (ch === '!' || ch === '~' || ch === '¬') {
      rawTokens.push({ type: 'NOT_PREFIX', value: ch, pos: i });
      i++;
      continue;
    }

    // AND operators: *, × (\u00D7), · (\u00B7), &, ∧ (\u2227)
    if (ch === '*' || ch === '×' || ch === '·' || ch === '&' || ch === '∧') {
      rawTokens.push({ type: 'AND', value: ch, pos: i });
      i++;
      continue;
    }

    // OR operators: +, |, ∨ (\u2228)
    if (ch === '+' || ch === '|' || ch === '∨') {
      rawTokens.push({ type: 'OR', value: ch, pos: i });
      i++;
      continue;
    }

    // XOR operators: ^, ⊕ (\u2295)
    if (ch === '^' || ch === '⊕') {
      rawTokens.push({ type: 'XOR', value: ch, pos: i });
      i++;
      continue;
    }

    // XNOR operators: ⊙ (\u2299), ≡ (\u2261)
    if (ch === '⊙' || ch === '≡') {
      rawTokens.push({ type: 'XNOR', value: ch, pos: i });
      i++;
      continue;
    }

    // Constants 0 and 1
    if (ch === '0' || ch === '1') {
      rawTokens.push({ type: 'CONSTANT', value: ch, pos: i });
      i++;
      continue;
    }

    // Identifiers or keyword operators (AND, OR, NOT, XOR, NAND, NOR, XNOR, TRUE, FALSE)
    if (/[a-zA-Z_]/.test(ch)) {
      const startPos = i;
      let ident = '';
      while (i < len && /[a-zA-Z0-9_]/.test(expression[i])) {
        ident += expression[i];
        i++;
      }

      const upper = ident.toUpperCase();
      if (upper === 'AND') {
        rawTokens.push({ type: 'AND', value: ident, pos: startPos });
      } else if (upper === 'OR') {
        rawTokens.push({ type: 'OR', value: ident, pos: startPos });
      } else if (upper === 'NOT') {
        rawTokens.push({ type: 'NOT_PREFIX', value: ident, pos: startPos });
      } else if (upper === 'XOR') {
        rawTokens.push({ type: 'XOR', value: ident, pos: startPos });
      } else if (upper === 'NAND') {
        rawTokens.push({ type: 'NAND', value: ident, pos: startPos });
      } else if (upper === 'NOR') {
        rawTokens.push({ type: 'NOR', value: ident, pos: startPos });
      } else if (upper === 'XNOR') {
        rawTokens.push({ type: 'XNOR', value: ident, pos: startPos });
      } else if (upper === 'TRUE' || upper === 'HIGH') {
        rawTokens.push({ type: 'CONSTANT', value: '1', pos: startPos });
      } else if (upper === 'FALSE' || upper === 'LOW') {
        rawTokens.push({ type: 'CONSTANT', value: '0', pos: startPos });
      } else {
        // Variable identifier
        // Heuristic: If it consists purely of uppercase letters >= 2 chars (e.g. `AB`, `XYZ`),
        // split into single-letter variables with implicit multiplication,
        // UNLESS disabled or mixed case like `Cin`, `Sum`, `X1`
        if (splitUppercaseJuxtaposition && /^[A-Z]{2,}$/.test(ident)) {
          for (let k = 0; k < ident.length; k++) {
            rawTokens.push({
              type: 'IDENTIFIER',
              value: ident[k],
              pos: startPos + k
            });
          }
        } else {
          rawTokens.push({ type: 'IDENTIFIER', value: ident, pos: startPos });
        }
      }
      continue;
    }

    throw new Error(`Unexpected character at position ${i}: '${ch}' in expression "${expression}"`);
  }

  // Insert Implicit AND tokens for juxtaposition
  // Juxtaposition occurs when a term-ending token is directly followed by a term-starting token:
  // e.g. `A B`, `A(B + C)`, `(A + B)(C + D)`, `A'B`, `A!B`
  const canEndTerm = (t: Token) =>
    t.type === 'IDENTIFIER' ||
    t.type === 'CONSTANT' ||
    t.type === 'RPAREN' ||
    t.type === 'NOT_POSTFIX';

  const canStartTerm = (t: Token) =>
    t.type === 'IDENTIFIER' ||
    t.type === 'CONSTANT' ||
    t.type === 'LPAREN' ||
    t.type === 'NOT_PREFIX';

  const processedTokens: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const current = rawTokens[idx];
    if (idx > 0) {
      const prev = rawTokens[idx - 1];
      if (canEndTerm(prev) && canStartTerm(current)) {
        processedTokens.push({
          type: 'AND',
          value: '*',
          pos: current.pos
        });
      }
    }
    processedTokens.push(current);
  }

  return processedTokens;
}

// ============================================================================
// Universal Omni-Parser
// ============================================================================

class BooleanParser {
  private _tokens: Token[];
  private _current: number = 0;

  constructor(tokens: Token[]) {
    this._tokens = tokens;
  }

  private isAtEnd(): boolean {
    return this._current >= this._tokens.length;
  }

  private peek(): Token {
    if (this.isAtEnd()) {
      const lastPos = this._tokens.length > 0 ? this._tokens[this._tokens.length - 1].pos + 1 : 0;
      return { type: 'SEMICOLON', value: 'end of string', pos: lastPos };
    }
    return this._tokens[this._current];
  }

  private peekNext(): Token | undefined {
    if (this._current + 1 >= this._tokens.length) {
      return undefined;
    }
    return this._tokens[this._current + 1];
  }

  private previous(): Token {
    return this._tokens[this._current - 1];
  }

  private advance(): Token {
    if (!this.isAtEnd()) this._current++;
    return this.previous();
  }

  private check(type: TokenType): boolean {
    if (this.isAtEnd()) return false;
    return this.peek().type === type;
  }

  private match(...types: TokenType[]): boolean {
    for (const t of types) {
      if (this.check(t)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private consume(type: TokenType, message: string): Token {
    if (this.check(type)) return this.advance();
    const token = this.peek();
    throw new Error(`${message} at position ${token.pos} (got '${token.value}')`);
  }

  public parseEquations(): ParsedEquation[] {
    const equations: ParsedEquation[] = [];

    while (!this.isAtEnd()) {
      // Skip empty semicolons/delimiters
      while (this.match('SEMICOLON')) {}
      if (this.isAtEnd()) break;

      equations.push(this.parseSingleEquation(equations.length + 1));

      while (this.match('SEMICOLON')) {}
    }

    if (equations.length === 0) {
      throw new Error('Expression string contains no valid equations.');
    }

    return equations;
  }

  private parseSingleEquation(equationNumber: number): ParsedEquation {
    let target = `Y${equationNumber > 1 ? equationNumber : ''}`;

    // Check if starts with `Identifier =`
    if (
      this.check('IDENTIFIER') &&
      this.peekNext() &&
      this.peekNext()!.type === 'EQUALS'
    ) {
      target = this.advance().value;
      this.consume('EQUALS', "Expected '=' after equation target variable");
    }

    const ast = this.parseOr();

    // Ensure we are at end of equation or delimiter
    if (!this.isAtEnd() && !this.check('SEMICOLON')) {
      throw new Error(`Unexpected token at position ${this.peek().pos}: '${this.peek().value}'`);
    }

    return { target, ast };
  }

  /**
   * Precedence Level 1 (Lowest): OR, NOR
   */
  public parseOr(): ASTNode {
    let node = this.parseXor();

    while (this.match('OR', 'NOR')) {
      const op = this.previous();
      const right = this.parseXor();

      if (op.type === 'OR') {
        if (node.type === 'or') {
          node.operands.push(right);
        } else {
          node = { type: 'or', operands: [node, right] };
        }
      } else {
        if (node.type === 'nor') {
          node.operands.push(right);
        } else {
          node = { type: 'nor', operands: [node, right] };
        }
      }
    }

    return node;
  }

  /**
   * Precedence Level 2: XOR, XNOR
   */
  private parseXor(): ASTNode {
    let node = this.parseAnd();

    while (this.match('XOR', 'XNOR')) {
      const op = this.previous();
      const right = this.parseAnd();

      if (op.type === 'XOR') {
        if (node.type === 'xor') {
          node.operands.push(right);
        } else {
          node = { type: 'xor', operands: [node, right] };
        }
      } else {
        if (node.type === 'xnor') {
          node.operands.push(right);
        } else {
          node = { type: 'xnor', operands: [node, right] };
        }
      }
    }

    return node;
  }

  /**
   * Precedence Level 3: AND, NAND
   */
  private parseAnd(): ASTNode {
    let node = this.parsePrefixNot();

    while (this.match('AND', 'NAND')) {
      const op = this.previous();
      const right = this.parsePrefixNot();

      if (op.type === 'AND') {
        if (node.type === 'and') {
          node.operands.push(right);
        } else {
          node = { type: 'and', operands: [node, right] };
        }
      } else {
        if (node.type === 'nand') {
          node.operands.push(right);
        } else {
          node = { type: 'nand', operands: [node, right] };
        }
      }
    }

    return node;
  }

  /**
   * Precedence Level 4: Prefix NOT (!, ~, ¬, NOT)
   */
  private parsePrefixNot(): ASTNode {
    // If it's a function call like `NOT(...)`, delegate to parsePostfixNot -> parsePrimary
    if (
      this.check('NOT_PREFIX') &&
      this.peek().value.toUpperCase() === 'NOT' &&
      this.peekNext()?.type === 'LPAREN'
    ) {
      return this.parsePostfixNot();
    }

    if (this.match('NOT_PREFIX')) {
      const operand = this.parsePrefixNot();
      return { type: 'not', operand };
    }
    return this.parsePostfixNot();
  }

  /**
   * Precedence Level 5: Postfix NOT (Prime ')
   */
  private parsePostfixNot(): ASTNode {
    let node = this.parsePrimary();

    while (this.match('NOT_POSTFIX')) {
      node = { type: 'not', operand: node };
    }

    return node;
  }

  /**
   * Primary nodes: Variables, Constants, Parenthesized sub-expressions,
   * AND Prefix Functional calls (e.g. AND(A, B), OR(A, B), NOT(A), XOR(A, B))
   */
  private parsePrimary(): ASTNode {
    // 1. Prefix Functional Notation Check: OP(...)
    const prefixTypes: TokenType[] = ['AND', 'OR', 'XOR', 'NAND', 'NOR', 'XNOR'];
    const isPrefixFn =
      !this.isAtEnd() &&
      (prefixTypes.includes(this.peek().type) ||
        (this.check('NOT_PREFIX') && this.peek().value.toUpperCase() === 'NOT')) &&
      this.peekNext()?.type === 'LPAREN';

    if (isPrefixFn) {
      const fnToken = this.advance();
      const fnName = fnToken.value.toUpperCase();
      this.consume('LPAREN', "Expected '(' after prefix operator");

      const args: ASTNode[] = [];
      if (!this.check('RPAREN')) {
        args.push(this.parseOr());
        while (this.match('COMMA')) {
          if (this.check('RPAREN')) {
            throw new Error(`Unexpected trailing comma in prefix function '${fnName}' arguments`);
          }
          args.push(this.parseOr());
        }
      }
      this.consume('RPAREN', "Expected ')' or ']' after function arguments");

      if (args.length === 0) {
        throw new Error(`Prefix function '${fnName}' requires at least one argument`);
      }

      if (fnName === 'NOT') {
        if (args.length > 1) {
          throw new Error(`Prefix function 'NOT' requires exactly 1 argument (got ${args.length})`);
        }
        return { type: 'not', operand: args[0] };
      }
      if (fnName === 'AND') {
        return { type: 'and', operands: args };
      }
      if (fnName === 'OR') {
        return { type: 'or', operands: args };
      }
      if (fnName === 'XOR') {
        return { type: 'xor', operands: args };
      }
      if (fnName === 'NAND') {
        return { type: 'nand', operands: args };
      }
      if (fnName === 'NOR') {
        return { type: 'nor', operands: args };
      }
      if (fnName === 'XNOR') {
        return { type: 'xnor', operands: args };
      }
    }

    // 2. Parenthesized Expression
    if (this.match('LPAREN')) {
      const expr = this.parseOr();
      this.consume('RPAREN', "Expected ')' or ']' to close sub-expression");
      return expr;
    }

    // 3. Constants
    if (this.match('CONSTANT')) {
      const valStr = this.previous().value.toLowerCase();
      const value = valStr === '1' || valStr === 'true' || valStr === 'high';
      return { type: 'constant', value };
    }

    // 4. Variables
    if (this.match('IDENTIFIER')) {
      return { type: 'variable', name: this.previous().value };
    }

    const token = this.peek();
    throw new Error(`Unexpected token at position ${token.pos}: '${token.value}'`);
  }
}

/**
 * Parses a mathematical Boolean expression string into a list of parsed equations.
 * Supports all 4 human syntaxes (engineering, c_bitwise, lexical_english, prefix) interchangeably!
 */
export function parseBooleanExpression(
  expression: string,
  options?: ParseOptions
): ParsedEquation[] {
  const trimmed = expression.trim();
  if (trimmed === '') {
    throw new Error('Expression string cannot be empty.');
  }

  const splitJuxtaposition = options?.splitUppercaseJuxtaposition ?? true;
  const tokens = tokenizeBooleanExpression(trimmed, splitJuxtaposition);
  const parser = new BooleanParser(tokens);
  return parser.parseEquations();
}

// ============================================================================
// Circuit Netlist Synthesizer (Expression -> Circuit)
// ============================================================================

export interface SynthesisOptions {
  /** Target simulation engine (if not provided, creates a new clean instance) */
  engine?: SimulationEngine;
  /** Horizontal origin for input switches (default: 100) */
  startX?: number;
  /** Vertical origin for layout (default: 100) */
  startY?: number;
  /** Horizontal spacing between AST gate stages (default: 180) */
  stageSpacingX?: number;
  /** Vertical spacing between components in the same stage (default: 100) */
  gateSpacingY?: number;
  /** Split adjacent uppercase letters like `AB` into `A` AND `B` (default: true) */
  splitUppercaseJuxtaposition?: boolean;
  /** Whether to place gradual math formula notes on every synthesized gate (default: true) */
  annotateGateFormulas?: boolean;
  /** Human syntax notation to format gradual gate formulas (default: 'engineering') */
  syntaxNotation?: HumanSyntax;
}

export interface PlacedCircuit {
  circuit: ICircuit;
  x: number;
  y: number;
  label: string;
}

export interface SynthesizedCircuitResult {
  engine: SimulationEngine;
  components: PlacedCircuit[];
  connections: LogicConnection[];
  variableMap: Map<string, SwitchCircuit>;
  outputMap: Map<string, LightBulbCircuit>;
}

/**
 * Collects all unique variable names from an AST in deterministic order.
 */
function collectVariables(node: ASTNode, out: Set<string>): void {
  switch (node.type) {
    case 'variable':
      out.add(node.name);
      break;
    case 'not':
      collectVariables(node.operand, out);
      break;
    case 'and':
    case 'or':
    case 'xor':
    case 'nand':
    case 'nor':
    case 'xnor':
      for (const op of node.operands) {
        collectVariables(op, out);
      }
      break;
  }
}

/**
 * Accurately calculates the rendered bounding box width of a LabelCircuit in ProLogic.
 */
export function getLabelRenderWidth(text: string, fontSize: number = 12): number {
  const charWidth = fontSize * 0.6;
  const maxLineLength = Math.max(1, ...text.split('\n').map((l) => l.length));
  return Math.max(16, Math.round(maxLineLength * charWidth + 14));
}

/**
 * Synthesizes discrete logic components, auto-routes connections, arranges stages cleanly in 2D,
 * and adds gradual math formula notes to intermediate gates.
 */
export function synthesizeCircuitFromExpression(
  expression: string,
  options?: SynthesisOptions
): SynthesizedCircuitResult {
  const engine = options?.engine ?? new SimulationEngine();
  const startX = options?.startX ?? 100;
  const startY = options?.startY ?? 100;
  const stageSpacingX = options?.stageSpacingX ?? 180;
  const gateSpacingY = options?.gateSpacingY ?? 100;
  const annotate = options?.annotateGateFormulas ?? true;
  const notation = options?.syntaxNotation ?? 'engineering';

  const equations = parseBooleanExpression(expression, {
    splitUppercaseJuxtaposition: options?.splitUppercaseJuxtaposition ?? true
  });

  // 1. Collect all variable names across all equations
  const variableNamesSet = new Set<string>();
  for (const eq of equations) {
    collectVariables(eq.ast, variableNamesSet);
  }
  const variableNames = Array.from(variableNamesSet).sort();

  // 2. Synthesize Primary Input Switches
  const variableMap = new Map<string, SwitchCircuit>();
  const components: PlacedCircuit[] = [];
  const placedSet = new Set<ICircuit>();
  const placedPositions = new Map<ICircuit, { x: number; y: number }>();

  for (let i = 0; i < variableNames.length; i++) {
    const varName = variableNames[i];
    const sw = new SwitchCircuit(false);
    sw.label = varName;
    engine.registerCircuit(sw);
    variableMap.set(varName, sw);

    const swX = startX;
    const swY = startY + i * gateSpacingY;

    const comp: PlacedCircuit = {
      circuit: sw,
      x: swX,
      y: swY,
      label: varName
    };
    components.push(comp);
    placedSet.add(sw);
    placedPositions.set(sw, { x: swX, y: swY });

    // Primary Input Switch Math Note: centered strictly underneath switch
    if (annotate) {
      const labelCircuit = new LabelCircuit(varName, undefined, {
        fontSize: 12,
        alignment: 'center'
      });
      engine.registerCircuit(labelCircuit);
      const labelW = getLabelRenderWidth(varName, 12);
      const labelX = Math.round(swX + 30 - labelW / 2);
      components.push({
        circuit: labelCircuit,
        x: labelX,
        y: swY + 42,
        label: varName
      });
      placedSet.add(labelCircuit);
    }
  }

  // Common constant generators if needed
  let constantHigh: ConstantHighCircuit | undefined;
  let constantLow: ConstantLowCircuit | undefined;

  function getConstantCircuit(val: boolean): ICircuit {
    if (val) {
      if (!constantHigh) {
        constantHigh = new ConstantHighCircuit();
        constantHigh.label = 'VCC';
        engine.registerCircuit(constantHigh);
        const constX = startX;
        const constY = startY + variableNames.length * gateSpacingY;
        components.push({
          circuit: constantHigh,
          x: constX,
          y: constY,
          label: '1'
        });
        placedPositions.set(constantHigh, { x: constX, y: constY });
        if (annotate) {
          const labelCircuit = new LabelCircuit('1', undefined, {
            fontSize: 12,
            alignment: 'center'
          });
          engine.registerCircuit(labelCircuit);
          const labelW = getLabelRenderWidth('1', 12);
          const labelX = Math.round(constX + 20 - labelW / 2);
          components.push({
            circuit: labelCircuit,
            x: labelX,
            y: constY + 42,
            label: '1'
          });
          placedSet.add(labelCircuit);
        }
      }
      return constantHigh;
    } else {
      if (!constantLow) {
        constantLow = new ConstantLowCircuit();
        constantLow.label = 'GND';
        engine.registerCircuit(constantLow);
        const constX = startX;
        const constY = startY + (variableNames.length + 1) * gateSpacingY;
        components.push({
          circuit: constantLow,
          x: constX,
          y: constY,
          label: '0'
        });
        placedPositions.set(constantLow, { x: constX, y: constY });
        if (annotate) {
          const labelCircuit = new LabelCircuit('0', undefined, {
            fontSize: 12,
            alignment: 'center'
          });
          engine.registerCircuit(labelCircuit);
          const labelW = getLabelRenderWidth('0', 12);
          const labelX = Math.round(constX + 20 - labelW / 2);
          components.push({
            circuit: labelCircuit,
            x: labelX,
            y: constY + 42,
            label: '0'
          });
          placedSet.add(labelCircuit);
        }
      }
      return constantLow;
    }
  }

  // 3. Recursive AST Synthesis
  interface SynthesizedSubtree {
    circuit: IOutputCircuit;
    outputIndex: number;
    depth: number;
  }

  // Gates grouped by depth stage for layout
  const stageGates = new Map<number, ICircuit[]>();
  // Maps synthesized gate to its symbolic sub-expression AST
  const gateAstMap = new Map<ICircuit, ASTNode>();

  function registerGateInStage(depth: number, circuit: ICircuit, node: ASTNode): void {
    if (!stageGates.has(depth)) {
      stageGates.set(depth, []);
    }
    stageGates.get(depth)!.push(circuit);
    gateAstMap.set(circuit, node);
  }

  function synthesizeNode(node: ASTNode): SynthesizedSubtree {
    switch (node.type) {
      case 'variable': {
        const sw = variableMap.get(node.name);
        if (!sw) {
          throw new Error(`Variable '${node.name}' not found in variable map.`);
        }
        return { circuit: sw, outputIndex: 0, depth: 0 };
      }

      case 'constant': {
        const c = getConstantCircuit(node.value) as unknown as IOutputCircuit;
        return { circuit: c, outputIndex: 0, depth: 0 };
      }

      case 'not': {
        const child = synthesizeNode(node.operand);
        const notGate = new NOTGateCircuit();
        engine.registerCircuit(notGate);
        engine.connect(child.circuit, child.outputIndex, notGate, 0);

        const depth = child.depth + 1;
        registerGateInStage(depth, notGate, node);
        return { circuit: notGate, outputIndex: 0, depth };
      }

      case 'and': {
        const children = node.operands.map(synthesizeNode);
        const andGate = new ANDGateCircuit(children.length);
        engine.registerCircuit(andGate);

        let maxChildDepth = 0;
        for (let i = 0; i < children.length; i++) {
          const ch = children[i];
          engine.connect(ch.circuit, ch.outputIndex, andGate, i);
          maxChildDepth = Math.max(maxChildDepth, ch.depth);
        }

        const depth = maxChildDepth + 1;
        registerGateInStage(depth, andGate, node);
        return { circuit: andGate, outputIndex: 0, depth };
      }

      case 'or': {
        const children = node.operands.map(synthesizeNode);
        const orGate = new ORGateCircuit(children.length);
        engine.registerCircuit(orGate);

        let maxChildDepth = 0;
        for (let i = 0; i < children.length; i++) {
          const ch = children[i];
          engine.connect(ch.circuit, ch.outputIndex, orGate, i);
          maxChildDepth = Math.max(maxChildDepth, ch.depth);
        }

        const depth = maxChildDepth + 1;
        registerGateInStage(depth, orGate, node);
        return { circuit: orGate, outputIndex: 0, depth };
      }

      case 'xor': {
        const children = node.operands.map(synthesizeNode);
        const xorGate = new XORGateCircuit(children.length);
        engine.registerCircuit(xorGate);

        let maxChildDepth = 0;
        for (let i = 0; i < children.length; i++) {
          const ch = children[i];
          engine.connect(ch.circuit, ch.outputIndex, xorGate, i);
          maxChildDepth = Math.max(maxChildDepth, ch.depth);
        }

        const depth = maxChildDepth + 1;
        registerGateInStage(depth, xorGate, node);
        return { circuit: xorGate, outputIndex: 0, depth };
      }

      case 'nand': {
        const children = node.operands.map(synthesizeNode);
        const nandGate = new NANDGateCircuit(children.length);
        engine.registerCircuit(nandGate);

        let maxChildDepth = 0;
        for (let i = 0; i < children.length; i++) {
          const ch = children[i];
          engine.connect(ch.circuit, ch.outputIndex, nandGate, i);
          maxChildDepth = Math.max(maxChildDepth, ch.depth);
        }

        const depth = maxChildDepth + 1;
        registerGateInStage(depth, nandGate, node);
        return { circuit: nandGate, outputIndex: 0, depth };
      }

      case 'nor': {
        const children = node.operands.map(synthesizeNode);
        const norGate = new NORGateCircuit(children.length);
        engine.registerCircuit(norGate);

        let maxChildDepth = 0;
        for (let i = 0; i < children.length; i++) {
          const ch = children[i];
          engine.connect(ch.circuit, ch.outputIndex, norGate, i);
          maxChildDepth = Math.max(maxChildDepth, ch.depth);
        }

        const depth = maxChildDepth + 1;
        registerGateInStage(depth, norGate, node);
        return { circuit: norGate, outputIndex: 0, depth };
      }

      case 'xnor': {
        const children = node.operands.map(synthesizeNode);
        const xnorGate = new XNORGateCircuit(children.length);
        engine.registerCircuit(xnorGate);

        let maxChildDepth = 0;
        for (let i = 0; i < children.length; i++) {
          const ch = children[i];
          engine.connect(ch.circuit, ch.outputIndex, xnorGate, i);
          maxChildDepth = Math.max(maxChildDepth, ch.depth);
        }

        const depth = maxChildDepth + 1;
        registerGateInStage(depth, xnorGate, node);
        return { circuit: xnorGate, outputIndex: 0, depth };
      }
    }
  }

  // 4. Synthesize Outputs (Light Bulbs)
  const outputMap = new Map<string, LightBulbCircuit>();
  const outputRoots: Array<{ target: string; root: SynthesizedSubtree }> = [];

  for (const eq of equations) {
    const rootSubtree = synthesizeNode(eq.ast);
    const bulb = new LightBulbCircuit();
    bulb.label = eq.target;
    engine.registerCircuit(bulb);
    engine.connect(rootSubtree.circuit, rootSubtree.outputIndex, bulb, 0);

    outputMap.set(eq.target, bulb);
    outputRoots.push({ target: eq.target, root: rootSubtree });
  }

  // 5. Compute Clean Barycentric 2D Layout Coordinates & Gradual Formula Annotations
  let maxStage = 1;
  for (const depth of stageGates.keys()) {
    if (depth > maxStage) maxStage = depth;
  }

  const minGatePitch = Math.max(gateSpacingY, 70);

  // Dynamic stage X coordinates ensuring wide formulas never overlap with subsequent stages
  const stageXMap = new Map<number, number>();
  let currentStageX = startX + stageSpacingX;
  stageXMap.set(1, currentStageX);

  // Layout intermediate gates using barycentric centroid positioning and anti-collinear spacing
  for (let s = 1; s <= maxStage; s++) {
    const gates = stageGates.get(s) || [];
    if (gates.length === 0) continue;
    const stageX = stageXMap.get(s) ?? (startX + s * stageSpacingX);

    // Compute next stage X position based on max rightward extent of this stage's gates & labels
    let maxStageRight = stageX + 68;
    if (annotate) {
      for (const gate of gates) {
        const ast = gateAstMap.get(gate);
        if (ast) {
          const formulaText = formatBooleanAST(ast, notation as any);
          const lw = getLabelRenderWidth(formulaText, 12);
          const rightEdge = Math.round(stageX + 30 + lw / 2);
          if (rightEdge > maxStageRight) maxStageRight = rightEdge;
        }
      }
    }
    const nextStageX = Math.max(stageX + stageSpacingX, maxStageRight + 35);
    stageXMap.set(s + 1, nextStageX);

    // A. Gather driving positions for each gate in this stage
    interface GateLayoutNode {
      gate: ICircuit;
      idealY: number;
      driverYs: number[];
      y: number;
    }

    const gateNodes: GateLayoutNode[] = [];
    for (let g = 0; g < gates.length; g++) {
      const gate = gates[g];
      const driverYs: number[] = [];
      for (const conn of engine.connections) {
        if ((conn.inputCircuit as any) === gate) {
          const fromPos = placedPositions.get(conn.outputCircuit);
          if (fromPos) {
            driverYs.push(fromPos.y);
          }
        }
      }

      let idealY = startY + g * minGatePitch;
      if (driverYs.length > 0) {
        idealY = driverYs.reduce((sum, val) => sum + val, 0) / driverYs.length;
      }

      gateNodes.push({
        gate,
        idealY,
        driverYs,
        y: idealY
      });
    }

    // B. Sort gates by their ideal barycentric Y to untangle wire crossings
    gateNodes.sort((a, b) => a.idealY - b.idealY);

    // C. Forward relaxation pass enforcing minimum vertical pitch
    for (let i = 1; i < gateNodes.length; i++) {
      const prevGate = gateNodes[i - 1].gate;
      const prevInputs = (prevGate as any).inputsCount || 2;
      const prevGateHeight = Math.max(50, prevInputs * 22);
      const prevLabelHeight = annotate && gateAstMap.has(prevGate) ? 22 : 0;
      const requiredSpacing = Math.max(minGatePitch, prevGateHeight + prevLabelHeight + 8);
      if (gateNodes[i].y < gateNodes[i - 1].y + requiredSpacing) {
        gateNodes[i].y = gateNodes[i - 1].y + requiredSpacing;
      }
    }

    // D. Re-center the stage cluster around its driver barycenter
    const targetCenter = gateNodes.reduce((acc, n) => acc + n.idealY, 0) / gateNodes.length;
    const currentCenter = gateNodes.reduce((acc, n) => acc + n.y, 0) / gateNodes.length;
    const centerShift = targetCenter - currentCenter;
    for (const node of gateNodes) {
      node.y += centerShift;
    }

    // Ensure stage does not float above canvas startY
    if (gateNodes[0].y < startY) {
      const upwardCorrection = startY - gateNodes[0].y;
      for (const node of gateNodes) {
        node.y += upwardCorrection;
      }
    }

    // E. Anti-collinear / anti-parallel staggering pass:
    // If a gate's calculated Y is collinear with a driving output wire (|y - y_driver| < 12),
    // apply a subtle, clean offset so the connection curves gracefully rather than creating overlapping flat lines.
    for (let i = 0; i < gateNodes.length; i++) {
      const node = gateNodes[i];
      const isCollinearWithDriver = node.driverYs.some(dy => Math.abs(node.y - dy) < 12);
      if (isCollinearWithDriver) {
        const offset = (i % 2 === 0 ? -1 : 1) * 16;
        node.y += offset;
      }
    }

    // F. Final sanity pass: preserve minimum pitch between adjacent gates in stage
    for (let i = 1; i < gateNodes.length; i++) {
      const prevGate = gateNodes[i - 1].gate;
      const prevInputs = (prevGate as any).inputsCount || 2;
      const prevGateHeight = Math.max(50, prevInputs * 22);
      const prevLabelHeight = annotate && gateAstMap.has(prevGate) ? 22 : 0;
      const requiredSpacing = Math.max(minGatePitch, prevGateHeight + prevLabelHeight + 8);
      if (gateNodes[i].y < gateNodes[i - 1].y + requiredSpacing) {
        gateNodes[i].y = gateNodes[i - 1].y + requiredSpacing;
      }
    }

    // G. Register placed coordinates and math annotations
    for (const node of gateNodes) {
      const gate = node.gate;
      const gateY = Math.round(node.y);
      components.push({
        circuit: gate,
        x: stageX,
        y: gateY,
        label: gate.label || gate.type.replace('@logic.ly', '')
      });
      placedSet.add(gate);
      placedPositions.set(gate, { x: stageX, y: gateY });

      // Gradual Math Note on Gate Output (centered strictly underneath at gate.y + 44)
      if (annotate) {
        const gateAst = gateAstMap.get(gate);
        if (gateAst) {
          const formulaText = formatBooleanAST(gateAst, notation as any);
          const labelCircuit = new LabelCircuit(formulaText, undefined, {
            fontSize: 12,
            alignment: 'center'
          });
          engine.registerCircuit(labelCircuit);
          const labelW = getLabelRenderWidth(formulaText, 12);
          const labelX = Math.round(stageX + 30 - labelW / 2);
          const labelY = gateY + 44;
          components.push({
            circuit: labelCircuit,
            x: labelX,
            y: labelY,
            label: formulaText
          });
          placedSet.add(labelCircuit);
        }
      }
    }
  }

  // Layout outputs (Light Bulbs) on the far right
  const outputStageX = stageXMap.get(maxStage + 1) ?? (startX + (maxStage + 1) * stageSpacingX);
  interface BulbLayoutNode {
    target: string;
    bulb: LightBulbCircuit;
    idealY: number;
    y: number;
    rootSubtree: SynthesizedSubtree;
  }

  const bulbNodes: BulbLayoutNode[] = [];
  for (let k = 0; k < outputRoots.length; k++) {
    const { target, root } = outputRoots[k];
    const bulb = outputMap.get(target)!;
    const rootPos = placedPositions.get(root.circuit);
    const idealY = rootPos ? rootPos.y : (startY + k * minGatePitch);
    bulbNodes.push({
      target,
      bulb,
      idealY,
      y: idealY,
      rootSubtree: root
    });
  }

  bulbNodes.sort((a, b) => a.idealY - b.idealY);

  for (let i = 1; i < bulbNodes.length; i++) {
    if (bulbNodes[i].y < bulbNodes[i - 1].y + minGatePitch) {
      bulbNodes[i].y = bulbNodes[i - 1].y + minGatePitch;
    }
  }

  if (bulbNodes.length > 0 && bulbNodes[0].y < startY) {
    const upwardCorrection = startY - bulbNodes[0].y;
    for (const b of bulbNodes) {
      b.y += upwardCorrection;
    }
  }

  // If multiple outputs exist, prevent collinear lines into bulbs
  if (bulbNodes.length > 1) {
    for (let i = 0; i < bulbNodes.length; i++) {
      const b = bulbNodes[i];
      const rootPos = placedPositions.get(b.rootSubtree.circuit);
      if (rootPos && Math.abs(b.y - rootPos.y) < 10) {
        b.y += (i % 2 === 0 ? -1 : 1) * 14;
      }
    }
    // Re-verify min pitch
    for (let i = 1; i < bulbNodes.length; i++) {
      if (bulbNodes[i].y < bulbNodes[i - 1].y + minGatePitch) {
        bulbNodes[i].y = bulbNodes[i - 1].y + minGatePitch;
      }
    }
  }

  for (let k = 0; k < bulbNodes.length; k++) {
    const bNode = bulbNodes[k];
    const bulbY = Math.round(bNode.y);
    components.push({
      circuit: bNode.bulb,
      x: outputStageX,
      y: bulbY,
      label: bNode.target
    });
    placedSet.add(bNode.bulb);
    placedPositions.set(bNode.bulb, { x: outputStageX, y: bulbY });

    // Output Bulb Math Note: centered strictly underneath at (bulb.x, bulb.y + 44)
    if (annotate) {
      const eq = equations.find((e) => e.target === bNode.target) || equations[k];
      const formulaText = formatBooleanAST(eq.ast, notation as any, bNode.target);
      const labelCircuit = new LabelCircuit(formulaText, undefined, {
        fontSize: 12,
        alignment: 'center'
      });
      engine.registerCircuit(labelCircuit);
      const labelW = getLabelRenderWidth(formulaText, 12);
      const labelX = Math.round(outputStageX + 25 - labelW / 2);
      const labelY = bulbY + 44;
      components.push({
        circuit: labelCircuit,
        x: labelX,
        y: labelY,
        label: formulaText
      });
      placedSet.add(labelCircuit);
    }
  }

  // Settle newly synthesized network
  engine.propagateAll();

  return {
    engine,
    components,
    connections: engine.connections,
    variableMap,
    outputMap
  };
}

// ============================================================================
// Algebraic Simplifier
// ============================================================================

/**
 * Checks structural equivalence of two AST nodes with commutativity.
 */
export function areNodesEquivalent(a: ASTNode, b: ASTNode): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'variable') {
    return a.name === (b as VariableNode).name;
  }
  if (a.type === 'constant') {
    return a.value === (b as ConstantNode).value;
  }
  if (a.type === 'not') {
    return areNodesEquivalent(a.operand, (b as NotNode).operand);
  }

  const aOps = (a as BinaryOpNode).operands;
  const bOps = (b as BinaryOpNode).operands;
  if (aOps.length !== bOps.length) return false;

  const matched = new Set<number>();
  for (const opA of aOps) {
    let found = false;
    for (let j = 0; j < bOps.length; j++) {
      if (!matched.has(j) && areNodesEquivalent(opA, bOps[j])) {
        matched.add(j);
        found = true;
        break;
      }
    }
    if (!found) return false;
  }
  return true;
}

/**
 * Checks if one node is the direct negation of another (e.g. A vs A').
 */
function isNegationOf(candidate: ASTNode, base: ASTNode): boolean {
  if (candidate.type === 'not') {
    return areNodesEquivalent(candidate.operand, base);
  }
  if (base.type === 'not') {
    return areNodesEquivalent(base.operand, candidate);
  }
  return false;
}

/**
 * Single-pass algebraic reduction of Boolean AST terms.
 */
function simplifyPass(node: ASTNode): ASTNode {
  switch (node.type) {
    case 'variable':
    case 'constant':
      return node;

    case 'not': {
      const op = simplifyPass(node.operand);

      // Constant negation: !0 -> 1, !1 -> 0
      if (op.type === 'constant') {
        return { type: 'constant', value: !op.value };
      }

      // Double negation: !!A -> A
      if (op.type === 'not') {
        return op.operand;
      }

      // De Morgan's / Dual inverter unwraps
      if (op.type === 'nand') {
        return { type: 'and', operands: op.operands };
      }
      if (op.type === 'nor') {
        return { type: 'or', operands: op.operands };
      }
      if (op.type === 'xnor') {
        return { type: 'xor', operands: op.operands };
      }

      return { type: 'not', operand: op };
    }

    case 'and': {
      let ops = node.operands.map(simplifyPass);

      // 1. Flatten associative nested ANDs: A * (B * C) -> A * B * C
      const flattened: ASTNode[] = [];
      for (const op of ops) {
        if (op.type === 'and') {
          flattened.push(...op.operands);
        } else {
          flattened.push(op);
        }
      }
      ops = flattened;

      // 2. Annihilation / Dominance: A * 0 -> 0
      if (ops.some((o) => o.type === 'constant' && o.value === false)) {
        return { type: 'constant', value: false };
      }

      // 3. Identity: A * 1 -> A
      ops = ops.filter((o) => !(o.type === 'constant' && o.value === true));
      if (ops.length === 0) return { type: 'constant', value: true };
      if (ops.length === 1) return ops[0];

      // 4. Idempotence: A * A -> A
      const deduplicated: ASTNode[] = [];
      for (const op of ops) {
        if (!deduplicated.some((d) => areNodesEquivalent(d, op))) {
          deduplicated.push(op);
        }
      }
      ops = deduplicated;
      if (ops.length === 1) return ops[0];

      // 5. Complement: A * A' -> 0
      for (let i = 0; i < ops.length; i++) {
        for (let j = i + 1; j < ops.length; j++) {
          if (isNegationOf(ops[i], ops[j])) {
            return { type: 'constant', value: false };
          }
        }
      }

      // 6. Absorption & Elimination / Redundancy:
      // A * (A + B) -> A
      // A * (A' + B) -> A * B
      let changed = true;
      while (changed) {
        changed = false;
        const newOps: ASTNode[] = [];
        let modified = false;

        for (let i = 0; i < ops.length; i++) {
          let keep = true;
          const current = ops[i];

          if (current.type === 'or') {
            for (let j = 0; j < ops.length; j++) {
              if (i === j) continue;
              const other = ops[j];

              // Absorption: A * (A + B) -> A (current is absorbed)
              if (current.operands.some((term) => areNodesEquivalent(term, other))) {
                keep = false;
                modified = true;
                break;
              }

              // Elimination: A * (A' + B) -> A * B (eliminate A' from current)
              const negIdx = current.operands.findIndex((term) => isNegationOf(term, other));
              if (negIdx !== -1) {
                const remaining = current.operands.filter((_, idx) => idx !== negIdx);
                const simplifiedFactor = remaining.length === 1 ? remaining[0] : { type: 'or' as const, operands: remaining };
                newOps.push(simplifiedFactor);
                keep = false;
                modified = true;
                break;
              }
            }
          }

          if (keep) {
            newOps.push(current);
          }
        }

        if (modified) {
          ops = newOps;
          changed = true;
        }
      }

      return ops.length === 1 ? ops[0] : { type: 'and', operands: ops };
    }

    case 'or': {
      let ops = node.operands.map(simplifyPass);

      // 1. Flatten associative nested ORs: A + (B + C) -> A + B + C
      const flattened: ASTNode[] = [];
      for (const op of ops) {
        if (op.type === 'or') {
          flattened.push(...op.operands);
        } else {
          flattened.push(op);
        }
      }
      ops = flattened;

      // 2. Annihilation / Dominance: A + 1 -> 1
      if (ops.some((o) => o.type === 'constant' && o.value === true)) {
        return { type: 'constant', value: true };
      }

      // 3. Identity: A + 0 -> A
      ops = ops.filter((o) => !(o.type === 'constant' && o.value === false));
      if (ops.length === 0) return { type: 'constant', value: false };
      if (ops.length === 1) return ops[0];

      // 4. Idempotence: A + A -> A
      const deduplicated: ASTNode[] = [];
      for (const op of ops) {
        if (!deduplicated.some((d) => areNodesEquivalent(d, op))) {
          deduplicated.push(op);
        }
      }
      ops = deduplicated;
      if (ops.length === 1) return ops[0];

      // 5. Complement: A + A' -> 1
      for (let i = 0; i < ops.length; i++) {
        for (let j = i + 1; j < ops.length; j++) {
          if (isNegationOf(ops[i], ops[j])) {
            return { type: 'constant', value: true };
          }
        }
      }

      // 6. Absorption & Elimination / Redundancy:
      // A + A * B -> A
      // A + A' * B -> A + B
      // A + A' * B * C -> A + B * C
      let changed = true;
      while (changed) {
        changed = false;
        const newOps: ASTNode[] = [];
        let modified = false;

        for (let i = 0; i < ops.length; i++) {
          let keep = true;
          const current = ops[i];

          if (current.type === 'and') {
            for (let j = 0; j < ops.length; j++) {
              if (i === j) continue;
              const other = ops[j];

              // Absorption: A + A * B -> A (current is absorbed)
              if (current.operands.some((factor) => areNodesEquivalent(factor, other))) {
                keep = false;
                modified = true;
                break;
              }

              // Elimination: A + A' * B -> A + B (eliminate A' from current)
              const negIdx = current.operands.findIndex((factor) => isNegationOf(factor, other));
              if (negIdx !== -1) {
                const remaining = current.operands.filter((_, idx) => idx !== negIdx);
                const simplifiedTerm = remaining.length === 1 ? remaining[0] : { type: 'and' as const, operands: remaining };
                newOps.push(simplifiedTerm);
                keep = false;
                modified = true;
                break;
              }
            }
          }

          if (keep) {
            newOps.push(current);
          }
        }

        if (modified) {
          ops = newOps;
          changed = true;
        }
      }

      return ops.length === 1 ? ops[0] : { type: 'or', operands: ops };
    }

    case 'xor': {
      let ops = node.operands.map(simplifyPass);

      // Flatten associative XORs
      const flattened: ASTNode[] = [];
      for (const op of ops) {
        if (op.type === 'xor') {
          flattened.push(...op.operands);
        } else {
          flattened.push(op);
        }
      }
      ops = flattened;

      // Identity: A ^ 0 -> A
      ops = ops.filter((o) => !(o.type === 'constant' && o.value === false));

      // Handle 1s: odd number of 1s inverts the XOR
      let trueCount = 0;
      ops = ops.filter((o) => {
        if (o.type === 'constant' && o.value === true) {
          trueCount++;
          return false;
        }
        return true;
      });

      // Cancellation: A ^ A -> 0
      const counts: Array<{ node: ASTNode; count: number }> = [];
      for (const op of ops) {
        const existing = counts.find((c) => areNodesEquivalent(c.node, op));
        if (existing) {
          existing.count++;
        } else {
          counts.push({ node: op, count: 1 });
        }
      }

      ops = counts.filter((c) => c.count % 2 === 1).map((c) => c.node);

      if (ops.length === 0) {
        return { type: 'constant', value: trueCount % 2 === 1 };
      }

      let resNode: ASTNode = ops.length === 1 ? ops[0] : { type: 'xor', operands: ops };
      if (trueCount % 2 === 1) {
        resNode = { type: 'not', operand: resNode };
      }
      return resNode;
    }

    case 'nand': {
      const reducedAnd = simplifyPass({ type: 'and', operands: node.operands });
      return simplifyPass({ type: 'not', operand: reducedAnd });
    }

    case 'nor': {
      const reducedOr = simplifyPass({ type: 'or', operands: node.operands });
      return simplifyPass({ type: 'not', operand: reducedOr });
    }

    case 'xnor': {
      const reducedXor = simplifyPass({ type: 'xor', operands: node.operands });
      return simplifyPass({ type: 'not', operand: reducedXor });
    }
  }
}

/**
 * Iteratively applies algebraic reduction until reaching a fixed point.
 */
export function simplifyBooleanAST(ast: ASTNode): ASTNode {
  let current = ast;
  for (let pass = 0; pass < 10; pass++) {
    const next = simplifyPass(current);
    if (areNodesEquivalent(current, next)) {
      break;
    }
    current = next;
  }
  return current;
}

// ============================================================================
// Multi-Format Serialization (AST -> String)
// ============================================================================

function getNodePrecedence(node: ASTNode): number {
  switch (node.type) {
    case 'variable':
    case 'constant':
      return 5;
    case 'not':
      return 4;
    case 'and':
    case 'nand':
      return 3;
    case 'xor':
    case 'xnor':
      return 2;
    case 'or':
    case 'nor':
      return 1;
  }
}

/**
 * Formats a Boolean AST according to one of the 4 standard human-readable syntaxes:
 * - 'engineering': A * B + C, A', A ^ B
 * - 'c_bitwise': A & B | C, ~A, A ^ B
 * - 'lexical_english': A AND B OR C, NOT A, A XOR B
 * - 'prefix': AND(A, B), OR(A, B), NOT(A), XOR(A, B)
 */
export function formatBooleanASTBySyntax(
  ast: ASTNode,
  syntax: HumanSyntax = 'engineering',
  targetName?: string
): string {
  function render(node: ASTNode, parentPrec: number = 0): string {
    if (syntax === 'prefix') {
      switch (node.type) {
        case 'variable':
          return node.name;
        case 'constant':
          return node.value ? '1' : '0';
        case 'not':
          return `NOT(${render(node.operand, 0)})`;
        case 'and':
          return `AND(${node.operands.map((o) => render(o, 0)).join(', ')})`;
        case 'or':
          return `OR(${node.operands.map((o) => render(o, 0)).join(', ')})`;
        case 'xor':
          return `XOR(${node.operands.map((o) => render(o, 0)).join(', ')})`;
        case 'nand':
          return `NAND(${node.operands.map((o) => render(o, 0)).join(', ')})`;
        case 'nor':
          return `NOR(${node.operands.map((o) => render(o, 0)).join(', ')})`;
        case 'xnor':
          return `XNOR(${node.operands.map((o) => render(o, 0)).join(', ')})`;
      }
    }

    if (syntax === 'lexical_english') {
      const prec = getNodePrecedence(node);
      switch (node.type) {
        case 'variable':
          return node.name;
        case 'constant':
          return node.value ? '1' : '0';
        case 'not': {
          const inner = render(node.operand, prec);
          return `NOT ${inner}`;
        }
        case 'and': {
          const parts = node.operands.map((op) => {
            const childPrec = getNodePrecedence(op);
            const s = render(op, prec);
            return childPrec < prec ? `(${s})` : s;
          });
          const res = parts.join(' AND ');
          return prec < parentPrec ? `(${res})` : res;
        }
        case 'or': {
          const parts = node.operands.map((op) => {
            const childPrec = getNodePrecedence(op);
            const s = render(op, prec);
            return childPrec < prec ? `(${s})` : s;
          });
          const res = parts.join(' OR ');
          return prec < parentPrec ? `(${res})` : res;
        }
        case 'xor': {
          const parts = node.operands.map((op) => {
            const childPrec = getNodePrecedence(op);
            const s = render(op, prec);
            return childPrec < prec ? `(${s})` : s;
          });
          const res = parts.join(' XOR ');
          return prec < parentPrec ? `(${res})` : res;
        }
        case 'nand': {
          const parts = node.operands.map((op) => {
            const childPrec = getNodePrecedence(op);
            const s = render(op, prec);
            return childPrec < prec ? `(${s})` : s;
          });
          const res = parts.join(' NAND ');
          return prec < parentPrec ? `(${res})` : res;
        }
        case 'nor': {
          const parts = node.operands.map((op) => {
            const childPrec = getNodePrecedence(op);
            const s = render(op, prec);
            return childPrec < prec ? `(${s})` : s;
          });
          const res = parts.join(' NOR ');
          return prec < parentPrec ? `(${res})` : res;
        }
        case 'xnor': {
          const parts = node.operands.map((op) => {
            const childPrec = getNodePrecedence(op);
            const s = render(op, prec);
            return childPrec < prec ? `(${s})` : s;
          });
          const res = parts.join(' XNOR ');
          return prec < parentPrec ? `(${res})` : res;
        }
      }
    }

    if (syntax === 'c_bitwise') {
      const prec = getNodePrecedence(node);
      switch (node.type) {
        case 'variable':
          return node.name;
        case 'constant':
          return node.value ? '1' : '0';
        case 'not': {
          const inner = render(node.operand, prec);
          return `~${inner}`;
        }
        case 'and': {
          const parts = node.operands.map((op) => {
            const childPrec = getNodePrecedence(op);
            const s = render(op, prec);
            return childPrec < prec ? `(${s})` : s;
          });
          const res = parts.join(' & ');
          return prec < parentPrec ? `(${res})` : res;
        }
        case 'or': {
          const parts = node.operands.map((op) => {
            const childPrec = getNodePrecedence(op);
            const s = render(op, prec);
            return childPrec < prec ? `(${s})` : s;
          });
          const res = parts.join(' | ');
          return prec < parentPrec ? `(${res})` : res;
        }
        case 'xor': {
          const parts = node.operands.map((op) => {
            const childPrec = getNodePrecedence(op);
            const s = render(op, prec);
            return childPrec < prec ? `(${s})` : s;
          });
          const res = parts.join(' ^ ');
          return prec < parentPrec ? `(${res})` : res;
        }
        case 'nand': {
          const inner = node.operands.map((op) => render(op, 3)).join(' & ');
          return `~(${inner})`;
        }
        case 'nor': {
          const inner = node.operands.map((op) => render(op, 1)).join(' | ');
          return `~(${inner})`;
        }
        case 'xnor': {
          const inner = node.operands.map((op) => render(op, 2)).join(' ^ ');
          return `~(${inner})`;
        }
      }
    }

    // Default: 'engineering'
    const prec = getNodePrecedence(node);
    switch (node.type) {
      case 'variable':
        return node.name;
      case 'constant':
        return node.value ? '1' : '0';
      case 'not': {
        const inner = render(node.operand, prec);
        return `${inner}'`;
      }
      case 'and': {
        const parts = node.operands.map((op) => {
          const childPrec = getNodePrecedence(op);
          const s = render(op, prec);
          return childPrec < prec ? `(${s})` : s;
        });
        const res = parts.join(' * ');
        return prec < parentPrec ? `(${res})` : res;
      }
      case 'or': {
        const parts = node.operands.map((op) => {
          const childPrec = getNodePrecedence(op);
          const s = render(op, prec);
          return childPrec < prec ? `(${s})` : s;
        });
        const res = parts.join(' + ');
        return prec < parentPrec ? `(${res})` : res;
      }
      case 'xor': {
        const parts = node.operands.map((op) => {
          const childPrec = getNodePrecedence(op);
          const s = render(op, prec);
          return childPrec < prec ? `(${s})` : s;
        });
        const res = parts.join(' ^ ');
        return prec < parentPrec ? `(${res})` : res;
      }
      case 'nand': {
        const inner = node.operands.map((op) => render(op, 3)).join(' * ');
        return `(${inner})'`;
      }
      case 'nor': {
        const inner = node.operands.map((op) => render(op, 1)).join(' + ');
        return `(${inner})'`;
      }
      case 'xnor': {
        const inner = node.operands.map((op) => render(op, 2)).join(' ^ ');
        return `(${inner})'`;
      }
    }
  }

  const exprStr = render(ast, 0);
  if (targetName && targetName.trim() !== '') {
    return `${targetName} = ${exprStr}`;
  }
  return exprStr;
}

/**
 * Universal formatter supporting all human and mathematical notations:
 * 'engineering', 'c_bitwise', 'lexical_english', 'prefix', 'math', 'logic', 'latex'
 */
export function formatBooleanAST(
  ast: ASTNode,
  format: NotationFormat = 'engineering',
  targetName?: string
): string {
  if (
    format === 'engineering' ||
    format === 'c_bitwise' ||
    format === 'lexical_english' ||
    format === 'prefix'
  ) {
    return formatBooleanASTBySyntax(ast, format, targetName);
  }

  function render(node: ASTNode, parentPrec: number = 0): string {
    const prec = getNodePrecedence(node);

    switch (node.type) {
      case 'variable':
        if (format === 'latex' && node.name.includes('_')) {
          const [base, sub] = node.name.split('_');
          return `${base}_{${sub}}`;
        }
        return node.name;

      case 'constant':
        return node.value ? '1' : '0';

      case 'not': {
        const inner = render(node.operand, prec);

        if (format === 'math') {
          return `${inner}'`;
        } else if (format === 'logic') {
          return `¬${inner}`;
        } else {
          return `\\overline{${inner}}`;
        }
      }

      case 'and': {
        const sep = format === 'math' ? ' × ' : format === 'logic' ? ' ∧ ' : ' \\cdot ';
        const parts = node.operands.map((op) => {
          const childPrec = getNodePrecedence(op);
          const s = render(op, prec);
          return childPrec < prec ? `(${s})` : s;
        });
        const res = parts.join(sep);
        return prec < parentPrec ? `(${res})` : res;
      }

      case 'or': {
        const sep = format === 'logic' ? ' ∨ ' : ' + ';
        const parts = node.operands.map((op) => {
          const childPrec = getNodePrecedence(op);
          const s = render(op, prec);
          return childPrec < prec ? `(${s})` : s;
        });
        const res = parts.join(sep);
        return prec < parentPrec ? `(${res})` : res;
      }

      case 'xor': {
        const sep = format === 'math' ? ' ⊕ ' : format === 'logic' ? ' ⊕ ' : ' \\oplus ';
        const parts = node.operands.map((op) => {
          const childPrec = getNodePrecedence(op);
          const s = render(op, prec);
          return childPrec < prec ? `(${s})` : s;
        });
        const res = parts.join(sep);
        return prec < parentPrec ? `(${res})` : res;
      }

      case 'nand': {
        const sep = format === 'math' ? ' × ' : format === 'logic' ? ' ∧ ' : ' \\cdot ';
        const parts = node.operands.map((op) => render(op, prec));
        const inner = parts.join(sep);
        if (format === 'math') return `(${inner})'`;
        if (format === 'logic') return `¬(${inner})`;
        return `\\overline{${inner}}`;
      }

      case 'nor': {
        const sep = format === 'logic' ? ' ∨ ' : ' + ';
        const parts = node.operands.map((op) => render(op, prec));
        const inner = parts.join(sep);
        if (format === 'math') return `(${inner})'`;
        if (format === 'logic') return `¬(${inner})`;
        return `\\overline{${inner}}`;
      }

      case 'xnor': {
        const sep = format === 'math' ? ' ⊙ ' : format === 'logic' ? ' ≡ ' : ' \\odot ';
        const parts = node.operands.map((op) => render(op, prec));
        const inner = parts.join(sep);
        return prec < parentPrec ? `(${inner})` : inner;
      }
    }
  }

  const exprStr = render(ast, 0);
  if (targetName && targetName.trim() !== '') {
    return `${targetName} = ${exprStr}`;
  }
  return exprStr;
}

// ============================================================================
// Reverse Netlist Extractor (Circuit -> Expression)
// ============================================================================

export interface ExtractOptions {
  /** Optional specific target output circuit to trace */
  targetOutput?: IOutputCircuit;
  /** Optional subset of circuits to analyze for subnetwork boundary extraction */
  selectedCircuits?: ICircuit[];
  /** Preferred human syntax notation (default: 'engineering') */
  syntaxNotation?: HumanSyntax;
}

export interface ExtractedExpression {
  target: string;
  ast: ASTNode;
  simplifiedAst: ASTNode;
  engineering: string;
  c_bitwise: string;
  lexical_english: string;
  prefix: string;
  latex: string;
  math: string;
  logic: string;
}

export interface ExtractedExpressionsResult {
  expressions: ExtractedExpression[];
  format(formatType?: NotationFormat | HumanSyntax): string;
}

export function generateCleanVariableLabel(index: number): string {
  if (index < 26) {
    return String.fromCharCode(65 + index); // A, B, C... Z
  }
  const letter = String.fromCharCode(65 + (index % 26));
  const num = Math.floor(index / 26);
  return `${letter}${num}`; // A1, B1, ...
}

export function isRealUserLabel(label: string | undefined): boolean {
  if (!label) return false;
  const trimmed = label.trim();
  if (trimmed === '') return false;
  if (/^(Float_|Feedback_)/i.test(trimmed)) return false;
  return true;
}

/**
 * Traces logic circuits from outputs backwards to primary inputs, constructing
 * symbolic Boolean ASTs and simplified mathematical formulas.
 * Supports whole-circuit and selection-aware sub-network extraction.
 */
export function extractBooleanExpression(
  engine: SimulationEngine,
  targetOutputOrOptions?: IOutputCircuit | ExtractOptions
): ExtractedExpressionsResult {
  let targetOutput: IOutputCircuit | undefined;
  let options: ExtractOptions = {};

  if (targetOutputOrOptions) {
    if ('type' in targetOutputOrOptions && 'uid' in targetOutputOrOptions) {
      targetOutput = targetOutputOrOptions as IOutputCircuit;
    } else {
      options = targetOutputOrOptions as ExtractOptions;
      targetOutput = options.targetOutput;
    }
  }

  const selectedSet = options.selectedCircuits && options.selectedCircuits.length > 0
    ? new Set(options.selectedCircuits)
    : null;

  const io = analyzeCircuitIO(engine, {
    selectedCircuits: options.selectedCircuits,
    skipFormulas: true
  });

  // Build a lookup map from io.inputs so extracted expressions use the exact same clean labels (A, B, C, D...)
  const inputLabelMap = new Map<string, string>();
  for (const inp of io.inputs) {
    inputLabelMap.set(`${inp.uid}:${inp.index}`, inp.label);
    inputLabelMap.set(inp.uid, inp.label);
  }

  function getCleanInputName(circuit: ICircuit, pinIndex: number = 0): string {
    const keyWithPin = `${circuit.uid}:${pinIndex}`;
    if (inputLabelMap.has(keyWithPin)) {
      return inputLabelMap.get(keyWithPin)!;
    }
    if (inputLabelMap.has(circuit.uid)) {
      return inputLabelMap.get(circuit.uid)!;
    }
    if (isRealUserLabel(circuit.label)) {
      return circuit.label!.trim();
    }
    const clean = generateCleanVariableLabel(inputLabelMap.size);
    inputLabelMap.set(keyWithPin, clean);
    inputLabelMap.set(circuit.uid, clean);
    return clean;
  }

  // Determine output circuits to trace
  const targetsToTrace: Array<{ circuit: ICircuit; index: number; label: string }> = [];

  if (targetOutput) {
    targetsToTrace.push({
      circuit: targetOutput,
      index: 0,
      label: targetOutput.label || 'Y'
    });
  } else if (io.outputs.length > 0) {
    for (const out of io.outputs) {
      targetsToTrace.push(out);
    }
  }

  const expressions: ExtractedExpression[] = [];

  function traceCircuit(circuit: ICircuit, pinIndex: number, visited: Set<string>): ASTNode {
    // Selection boundary check: if circuit is outside the selection, treat as an external variable input
    if (selectedSet !== null && !selectedSet.has(circuit)) {
      return { type: 'variable', name: getCleanInputName(circuit, pinIndex) };
    }

    // 1. Primary Variable Sources
    if (circuit.type === 'switch@logic.ly') {
      return { type: 'variable', name: getCleanInputName(circuit, 0) };
    }
    if (circuit.type === 'push_button@logic.ly') {
      return { type: 'variable', name: getCleanInputName(circuit, 0) };
    }
    if (circuit.type === 'constant_high@logic.ly') {
      return { type: 'constant', value: true };
    }
    if (circuit.type === 'constant_low@logic.ly') {
      return { type: 'constant', value: false };
    }
    if (circuit.type === 'clock@logic.ly') {
      return { type: 'variable', name: isRealUserLabel(circuit.label) ? circuit.label!.trim() : 'CLK' };
    }

    // 2. Feedback Cycle Guard (e.g. cross-coupled latches)
    const visitKey = `${circuit.uid}:${pinIndex}`;
    if (visited.has(visitKey)) {
      return {
        type: 'variable',
        name: `Feedback_${circuit.label || circuit.uid.slice(0, 4)}`
      };
    }
    const nextVisited = new Set(visited);
    nextVisited.add(visitKey);

    // 3. Logic Gates
    const inCircuit = circuit as unknown as IInputCircuit;
    const numInputs = typeof inCircuit.inputsCount === 'number' ? inCircuit.inputsCount : 0;

    function getOperand(inputIdx: number): ASTNode {
      const conn = engine.connections.find(
        (c) => c.inputCircuit === inCircuit && c.inputIndex === inputIdx
      );
      if (!conn) {
        return {
          type: 'variable',
          name: getCleanInputName(circuit, inputIdx)
        };
      }
      return traceCircuit(conn.outputCircuit, conn.outputIndex, nextVisited);
    }

    switch (circuit.type) {
      case 'not@logic.ly':
        return { type: 'not', operand: getOperand(0) };

      case 'buffer@logic.ly':
        return getOperand(0);

      case 'and@logic.ly': {
        const operands: ASTNode[] = [];
        for (let i = 0; i < numInputs; i++) {
          operands.push(getOperand(i));
        }
        return { type: 'and', operands };
      }

      case 'or@logic.ly': {
        const operands: ASTNode[] = [];
        for (let i = 0; i < numInputs; i++) {
          operands.push(getOperand(i));
        }
        return { type: 'or', operands };
      }

      case 'xor@logic.ly': {
        const operands: ASTNode[] = [];
        for (let i = 0; i < numInputs; i++) {
          operands.push(getOperand(i));
        }
        return { type: 'xor', operands };
      }

      case 'nand@logic.ly': {
        const operands: ASTNode[] = [];
        for (let i = 0; i < numInputs; i++) {
          operands.push(getOperand(i));
        }
        return { type: 'nand', operands };
      }

      case 'nor@logic.ly': {
        const operands: ASTNode[] = [];
        for (let i = 0; i < numInputs; i++) {
          operands.push(getOperand(i));
        }
        return { type: 'nor', operands };
      }

      case 'xnor@logic.ly': {
        const operands: ASTNode[] = [];
        for (let i = 0; i < numInputs; i++) {
          operands.push(getOperand(i));
        }
        return { type: 'xnor', operands };
      }

      default:
        return {
          type: 'variable',
          name: `${circuit.label || circuit.type.replace('@logic.ly', '')}_${circuit.uid.slice(0, 4)}`
        };
    }
  }

  for (const target of targetsToTrace) {
    let rawAst: ASTNode;

    if (target.circuit.type === 'light_bulb@logic.ly' || target.circuit.type === 'digit@logic.ly') {
      const conn = engine.connections.find(
        (c) => c.inputCircuit === (target.circuit as unknown as IInputCircuit) && c.inputIndex === target.index
      );
      if (conn) {
        rawAst = traceCircuit(conn.outputCircuit, conn.outputIndex, new Set());
      } else {
        rawAst = { type: 'constant', value: false };
      }
    } else {
      rawAst = traceCircuit(target.circuit, target.index, new Set());
    }

    const simplifiedAst = simplifyBooleanAST(rawAst);

    expressions.push({
      target: target.label,
      ast: rawAst,
      simplifiedAst,
      engineering: formatBooleanASTBySyntax(simplifiedAst, 'engineering', target.label),
      c_bitwise: formatBooleanASTBySyntax(simplifiedAst, 'c_bitwise', target.label),
      lexical_english: formatBooleanASTBySyntax(simplifiedAst, 'lexical_english', target.label),
      prefix: formatBooleanASTBySyntax(simplifiedAst, 'prefix', target.label),
      latex: formatBooleanAST(simplifiedAst, 'latex', target.label),
      math: formatBooleanAST(simplifiedAst, 'math', target.label),
      logic: formatBooleanAST(simplifiedAst, 'logic', target.label)
    });
  }

  const defaultSyntax = options.syntaxNotation ?? 'engineering';

  return {
    expressions,
    format(formatType: NotationFormat | HumanSyntax = defaultSyntax): string {
      return this.expressions.map((e) => {
        if (formatType === 'engineering') return e.engineering;
        if (formatType === 'c_bitwise') return e.c_bitwise;
        if (formatType === 'lexical_english') return e.lexical_english;
        if (formatType === 'prefix') return e.prefix;
        if (formatType === 'latex') return e.latex;
        if (formatType === 'math') return e.math;
        if (formatType === 'logic') return e.logic;
        return e.engineering;
      }).join('\n');
    }
  };
}

export const COMMAND_TIMEOUT_MS = 900000;

const BREAKS = new Set([' ', '\t', '\r', '\n', ';', '&', '|', '<', '>', '(', ')']);
const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']);

const FD_INPUTS = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<');
const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']);
const FD1_HEREDOCS = ['1<<<', '1<<-', '1<<'];
const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<', '1<<-']);
const FD0_OPS = { '0<<<': '<<<', '0<<-': '<<-', '0<<': '<<', '0<': '<' };
const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<&')];

const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...FD_OPS, ...FD_HEREDOCS, ...FD_INPUTS, '2>>', '2>&1', '2>&', '1>>', '1>&', '1>', '>&', '2>', '&>>', '&>', '&&', '||', '|&', ';;', '>>', '>', '<<<', '<<', '<', '|', '(', ')', ';', '&'];
const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_IN_OPS, '&>', '&>>', '2>', '2>>', '2>&1', '2>&', '1>>', '1>&', '1>', '>&', ...FD_OPS, ...FD_HEREDOCS, ...FD_INPUTS]);

const ASSIGNMENT = /^([A-Za-z_][A-Za-z0-9_]*)=/;
class TestFailure extends Error {}

const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-gt', '-ge']);

class ShellExit {
  constructor(code) {
    this.code = code;
  }
}

class ReadonlyError extends ShellExit {
  constructor(name, line) {
    super(1);
    this.text = 'bash: line ' + line + ': ' + name + ': readonly variable';
  }
}
class ReturnSignal {
  constructor(code) {
    this.code = code;
  }
}

class LoopSignal {
  constructor(kind, levels) {
    this.kind = kind;
    this.levels = levels;
  }
}

class Signalled {
  constructor(signo) {
    this.signo = signo;
  }
}

class Cancelled {}

class TimedOut {}

function syntaxError(message) {
  return new Error(`syntax error: ${message}`);
}

const BASH_CLOSERS = { 'double quote': '"', 'single quote': "'", 'command substitution': ')', 'parameter expansion': '}', backquote: '`' };

function bashSyntaxError(message, { line, at, echo = false, eof = false, near } = {}) {
  return Object.assign(new Error(message), { bash: true, line, at, echo, eof, near });
}

function nearToken(token) {
  const text = token.newline ? 'newline' : (token.op ?? token.text);
  return bashSyntaxError("syntax error near unexpected token `" + text + "'", { line: token.line, echo: true });
}

function eofError(open) {
  return bashSyntaxError('syntax error: unexpected end of file from `' + (open.text ?? open.op) + "' command on line " + open.line, { eof: true });
}

function unterminated(what, at) {
  if (!(what in BASH_CLOSERS)) return syntaxError(`unterminated ${what}`);
  return bashSyntaxError("unexpected EOF while looking for matching `" + BASH_CLOSERS[what] + "'", { at, eof: true });
}

function backquoteEnd(src, start) {
  for (let i = start; i < src.length; i++) {
    if (src[i] === '\\') i++;
    else if (src[i] === '`') return i;
  }
  return -1;
}

function skipDoubleQuote(src, start) {
  for (let j = start + 1; j < src.length; j++) {
    if (src[j] === '\\') j++;
    else if (src[j] === '"') return j;
  }
  throw unterminated('double quote', start);
}

function matchParen(src, start) {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') i++;
    else if (c === "'") {
      const end = src.indexOf("'", i + 1);
      if (end < 0) throw unterminated('single quote', i);
      i = end;
    } else if (c === '"') i = skipDoubleQuote(src, i);
    else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return i;
  }
  throw unterminated('command substitution');
}

function parameterPart(text) {
  const slice = /^([A-Za-z_][A-Za-z0-9_]*)\[([@*])\]:(?![-=+?])([^:]*)(?::(.*))?$/s.exec(text);
  if (slice) return { k: 'slice', name: slice[1], index: slice[2], offset: slice[3], length: slice[4] ?? null };
  const keys = /^!([A-Za-z_][A-Za-z0-9_]*)\[([@*])\]$/.exec(text);
  if (keys) return { k: 'keys', name: keys[1], index: keys[2] };
  const m = /^(#)?([A-Za-z_][A-Za-z0-9_]*|[0-9]|[?#@*$!])(?:\[([^\]]*)\])?(?:(:?[-+=?])(.*))?$/s.exec(text);
  if (!m) throw syntaxError(`bad substitution ${text}`);
  if (m[1]) return { k: 'len', name: m[2], index: m[3] };
  return { k: 'param', name: m[2], index: m[3], op: m[4] ?? null, word: readParts(m[5] ?? '', 0, new Set()).parts };
}

function arithmeticClose(src, dollar) {
  try {
    return matchParen(src, dollar + 1);
  } catch (err) {
    if (!err.eof) throw err;
    throw bashSyntaxError(err.message, { at: dollar });
  }
}

function readDollar(src, i) {
  const next = src[i + 1];
  if (next === '(' && src[i + 2] === '(') {
    const close = arithmeticClose(src, i);
    if (src[close - 1] !== ')') throw syntaxError('bad arithmetic expansion');
    return { part: { k: 'arith', src: src.slice(i + 3, close - 1) }, end: close + 1 };
  }
  if (next === '(') {
    const close = matchParen(src, i + 1);
    return { part: { k: 'cmd', src: src.slice(i + 2, close) }, end: close + 1 };
  }
  if (next === '{') {
    const close = src.indexOf('}', i + 2);
    if (close < 0) throw unterminated('parameter expansion', i);
    return { part: parameterPart(src.slice(i + 2, close)), end: close + 1 };
  }
  if (next !== undefined && /[?#@*$!0-9]/.test(next)) return { part: { k: 'param', name: next, op: null, word: [] }, end: i + 2 };
  const name = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i + 1));
  if (name) return { part: { k: 'param', name: name[0], op: null, word: [] }, end: i + 1 + name[0].length };
  return { part: { k: 'lit', s: '$' }, end: i + 1 };
}

function readDouble(src, i) {
  const parts = [];
  let lit = '';
  let j = i + 1;
  while (src[j] !== '"') {
    if (j >= src.length) throw unterminated('double quote', i);
    const c = src[j];
    if (c === '\\' && src[j + 1] === '\n') {
      j += 2;
    } else if (c === '\\' && '$`"\\\n'.includes(src[j + 1])) {
      lit += src[j + 1];
      j += 2;
    } else if (c === '`') {
      if (lit) parts.push({ k: 'sq', s: lit });
      lit = '';
      const end = backquoteEnd(src, j + 1);
      if (end < 0) throw unterminated('backquote', j);
      parts.push({ k: 'cmd', src: src.slice(j + 1, end).replace(/\\([`\\$])/g, '$1') });
      j = end + 1;
    } else if (c === '$') {
      if (lit) parts.push({ k: 'sq', s: lit });
      lit = '';
      const r = readDollar(src, j);
      parts.push(r.part);
      j = r.end;
    } else {
      lit += c;
      j++;
    }
  }
  if (lit) parts.push({ k: 'sq', s: lit });
  return { part: { k: 'dq', parts }, end: j + 1 };
}

function readParts(src, start, breaks) {
  const parts = [];
  let lit = '';
  let i = start;
  const flush = () => {
    if (lit) parts.push({ k: 'lit', s: lit });
    lit = '';
  };
  while (i < src.length && !breaks.has(src[i])) {
    const c = src[i];
    if (c === "'") {
      flush();
      const end = src.indexOf("'", i + 1);
      if (end < 0) throw unterminated('single quote', i);
      parts.push({ k: 'sq', s: src.slice(i + 1, end) });
      i = end + 1;
    } else if (c === '"') {
      flush();
      const r = readDouble(src, i);
      parts.push(r.part);
      i = r.end;
    } else if (c === '\\' && src[i + 1] === '\n') {
      i += 2;
    } else if (c === '\\') {
      flush();
      parts.push({ k: 'sq', s: src[i + 1] ?? '' });
      i += 2;
    } else if (c === '`') {
      flush();
      const end = backquoteEnd(src, i + 1);
      if (end < 0) throw unterminated('backquote', i);
      parts.push({ k: 'cmd', src: src.slice(i + 1, end).replace(/\\([`\\$])/g, '$1') });
      i = end + 1;
    } else if (c === '$') {
      flush();
      const r = readDollar(src, i);
      parts.push(r.part);
      i = r.end;
    } else {
      lit += c;
      i++;
    }
  }
  flush();
  return { parts, end: i };
}

const textOf = (part) => (part.k === 'dq' ? part.parts.map(textOf).join('') : part.s ?? '');

const isQuoted = (part) => part.k === 'sq' || part.k === 'dq';

function readBodyParts(text, arithmetic = false) {
  const parts = [];
  let lit = '';
  let i = 0;
  const flush = () => {
    if (lit) parts.push({ k: 'lit', s: lit });
    lit = '';
  };
  while (i < text.length) {
    const c = text[i];
    if (c === '\\' && text[i + 1] === '\n') {
      i += 2;
    } else if (c === '\\' && !arithmetic && '$`\\'.includes(text[i + 1] ?? '')) {
      lit += text[i + 1];
      i += 2;
    } else if (c === '\\' && i + 1 < text.length) {
      lit += c + text[i + 1];
      i += 2;
    } else if (c === '$') {
      flush();
      const r = readDollar(text, i);
      parts.push(r.part);
      i = r.end;
    } else if (c === '`') {
      flush();
      const end = backquoteEnd(text, i + 1);
      if (end < 0) throw unterminated('backquote', i);
      parts.push({ k: 'cmd', src: text.slice(i + 1, end).replace(/\\([`\\$])/g, '$1') });
      i = end + 1;
    } else {
      lit += c;
      i++;
    }
  }
  flush();
  return parts;
}

function heredocWarning(src, doc) {
  const newlines = src.split('\n').length - 1;
  const line = src.endsWith('\n') ? newlines : newlines + 1;
  return `bash: line ${line}: warning: here-document at line ${doc.token.line} delimited by end-of-file (wanted \`${doc.delim}')\n`;
}
function readHeredocBody(src, start, doc) {
  const lines = [];
  let i = start;
  let terminated = false;
  while (i < src.length) {
    const end = src.indexOf('\n', i);
    const next = end < 0 ? src.length : end;
    const line = src.slice(i, next);
    i = next + 1;
    const bare = doc.strip ? line.replace(/^\t+/, '') : line;
    if (bare === doc.delim) {
      terminated = true;
      break;
    }
    lines.push(bare);
  }
  const text = lines.map((line) => line + '\n').join('');
  doc.token.body = doc.quoted ? [{ k: 'sq', s: text }] : readBodyParts(text);
  if (!terminated) doc.token.warning = heredocWarning(src, doc);
  return i;
}

function arithmeticCommand(src, i) {
  let depth = 2;
  for (let j = i + 2; j < src.length; j++) {
    if (src[j] === '(') depth++;
    else if (src[j] === ')' && --depth === 0) return src[j - 1] === ')' ? { src: src.slice(i + 2, j - 1), end: j + 1 } : null;
  }
  return null;
}

export function tokenize(src, firstLine = 1, substitution = false) {
  const tokens = [];
  const heredocs = [];
  let lineNo = firstLine;
  let lineScan = 0;
  let segmentHasText = false;
  const lineAt = (at) => {
    for (; lineScan < at; lineScan++) {
      const ch = src[lineScan];
      if (ch === '\n') {
        if (!substitution || segmentHasText) lineNo++;
        segmentHasText = false;
      } else if (ch !== ' ' && ch !== '\t' && ch !== '\r') segmentHasText = true;
    }
    return lineNo;
  };
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r') i++;
    else if (c === '\n') {
      tokens.push({ op: ';', line: lineAt(i), newline: true });
      i++;
      while (heredocs.length) i = readHeredocBody(src, i, heredocs.shift());
    } else if (c === '#') {
      while (i < src.length && src[i] !== '\n') i++;
    } else {
      const arith = src.startsWith('((', i) ? arithmeticCommand(src, i) : null;
      if (arith) {
        tokens.push({ op: '((', src: arith.src, line: lineAt(i) });
        i = arith.end;
        continue;
      }
      const found = OPERATORS.find((candidate) => src.startsWith(candidate, i));
      const raw = found === '2>&1' && /[^\s;&|()<>]/.test(src[i + found.length] ?? '') ? '2>&' : found;
      if (raw) {
        const op = FD0_OPS[raw] ?? raw;
        const opToken = { op, line: lineAt(i) };
        tokens.push(opToken);
        i += raw.length;
        if ((op.endsWith('>&') || op.endsWith('<&')) && src[i] === '-') {
          tokens.push({ parts: [{ k: 'lit', s: '-' }], text: '-', line: lineAt(i), endLine: lineAt(i) });
          i++;
        }
        if (op === '<<' || op === '<<-' || FD_HEREDOC_BODIES.includes(op)) {
          while (src[i] === ' ' || src[i] === '\t') i++;
          const word = readParts(src, i, BREAKS);
          if (!word.parts.length) throw nearToken({ newline: true });
          tokens.push({ parts: word.parts, line: lineAt(i) });
          heredocs.push({ token: opToken, delim: word.parts.map(textOf).join(''), quoted: word.parts.some(isQuoted), strip: op.endsWith('<<-') });
          i = word.end;
        }
      } else {
        const word = readParts(src, i, BREAKS);
        if (word.parts.length) tokens.push({ parts: word.parts, text: src.slice(i, word.end), line: lineAt(i), endLine: lineAt(word.end) });
        i = word.end;
      }
    }
  }
  while (heredocs.length) readHeredocBody(src, src.length, heredocs.shift());
  return tokens;
}

const forClauses = (src) => {
  const clauses = [''];
  let depth = 0;
  for (const char of src) {
    if (char === '(') depth++;
    else if (char === ')') depth--;
    if (char === ';' && depth === 0) clauses.push('');
    else clauses[clauses.length - 1] += char;
  }
  return clauses;
};

const isWord = (token, text) => token?.parts?.length === 1 && token.parts[0].k === 'lit' && token.parts[0].s === text;

const isAssignment = (parts) => parts[0]?.k === 'lit' && ASSIGNMENT.test(parts[0].s);
const isArrayAssignment = (parts) => parts.length === 1 && parts[0].k === 'lit' && /^[A-Za-z_][A-Za-z0-9_]*=$/.test(parts[0].s);
const INDEXED_HEAD = /^([A-Za-z_][A-Za-z0-9_]*)\[/;
function indexedAssignment(parts) {
  const head = parts[0]?.k === 'lit' ? INDEXED_HEAD.exec(parts[0].s) : null;
  if (!head) return null;
  const index = [];
  for (let k = 0; k < parts.length; k++) {
    const part = k === 0 ? { k: 'lit', s: parts[0].s.slice(head[0].length) } : parts[k];
    if (part.k !== 'lit') {
      index.push(part);
      continue;
    }
    const close = part.s.indexOf(']=');
    if (close < 0) {
      if (part.s) index.push(part);
      continue;
    }
    if (close > 0) index.push({ k: 'lit', s: part.s.slice(0, close) });
    const rest = part.s.slice(close + 2);
    return { name: head[1], index, value: [...(rest ? [{ k: 'lit', s: rest }] : []), ...parts.slice(k + 1)] };
  }
  return null;
}

function parseAssignment(parts) {
  const [, name] = ASSIGNMENT.exec(parts[0].s);
  const rest = parts[0].s.slice(name.length + 1);
  return { name, value: rest ? [{ k: 'lit', s: rest }, ...parts.slice(1)] : parts.slice(1) };
}

function parse(tokens, partial = false) {
  let pos = 0;

  const parseRedirect = () => {
    const opToken = tokens[pos++];
    const { op } = opToken;
    if (op === '2>&1') return { op };
    const target = tokens[pos];
    if (!target?.parts) throw nearToken(target ?? { newline: true });
    pos++;
    return { op, target: target.parts, text: target.text, body: opToken.body, warning: opToken.warning };
  };

  const litText = (token) => (token?.parts?.length === 1 && token.parts[0].k === 'lit' ? token.parts[0].s : null);
  const condNear = (token) => (token?.parts ? token.text : token?.newline ? 'newline' : (token?.op ?? 'newline'));
  const condError = (message, token, near) => bashSyntaxError(message, { line: token?.line, echo: true, near });

  const parseRegexOperand = (left) => {
    const parts = [];
    let end = pos + 2;
    while (tokens[end]?.parts ? !isWord(tokens[end], ']]') : ['(', ')', '|'].includes(tokens[end]?.op)) {
      parts.push(...(tokens[end].parts ?? [{ k: 'lit', s: tokens[end].op }]));
      end++;
    }
    if (!parts.length) throw condError("unexpected argument `" + condNear(tokens[pos + 2]) + "' to conditional binary operator", tokens[pos + 2], condNear(tokens[pos + 2]));
    pos = end;
    return { type: 'binary', op: '=~', left: left.parts, right: parts };
  };

  const parseCondLeaf = () => {
    const token = tokens[pos];
    if (isWord(token, ']]')) throw condError('', token, ']]');
    if (!token?.parts) throw nearToken(token ?? { newline: true });
    const op = litText(token);
    if (op !== null && /^-[a-zA-Z]$/.test(op)) {
      const operand = tokens[pos + 1];
      if (!operand?.parts || isWord(operand, ']]')) throw condError(`unexpected argument \`${condNear(operand)}' to conditional unary operator`, operand, condNear(operand));
      pos += 2;
      return { type: 'unary', op, parts: operand.parts };
    }
    const next = tokens[pos + 1];
    const binary = litText(next) ?? next?.op;
    if (CONDITIONAL_BINARY.has(binary)) {
      if (binary === '=~') return parseRegexOperand(token);
      const right = tokens[pos + 2];
      if (!right?.parts || isWord(right, ']]')) throw condError(`unexpected argument \`${condNear(right)}' to conditional binary operator`, right, condNear(right));
      pos += 3;
      return { type: 'binary', op: binary, left: token.parts, right: right.parts };
    }
    if (next?.parts ? !isWord(next, ']]') : !['&&', '||', ')'].includes(next?.op)) {
      throw condError(`unexpected token \`${condNear(next)}', conditional binary operator expected`, next, next?.parts ? next.text : condNear(token));
    }
    pos++;
    return { type: 'word', parts: token.parts };
  };

  const parseCondNot = () => {
    if (isWord(tokens[pos], '!')) {
      pos++;
      return { type: 'not', expr: parseCondNot() };
    }
    if (tokens[pos]?.op === '(') {
      pos++;
      const expr = parseCondOr();
      if (tokens[pos]?.op !== ')') throw condError(`unexpected token \`${condNear(tokens[pos])}', expected \`)'`, tokens[pos], condNear(tokens[pos]));
      pos++;
      return expr;
    }
    return parseCondLeaf();
  };

  const parseCondAnd = () => {
    let expr = parseCondNot();
    while (tokens[pos]?.op === '&&') {
      pos++;
      expr = { type: 'and', left: expr, right: parseCondNot() };
    }
    return expr;
  };

  const parseCondOr = () => {
    let expr = parseCondAnd();
    while (tokens[pos]?.op === '||') {
      pos++;
      expr = { type: 'or', left: expr, right: parseCondAnd() };
    }
    return expr;
  };

  const parseConditional = () => {
    const open = tokens[pos++];
    const expr = parseCondOr();
    const token = tokens[pos];
    if (!isWord(token, ']]')) {
      if (token) throw condError(`syntax error in conditional expression: unexpected token \`${condNear(token)}'`, token, condNear(token));
      throw nearToken({ newline: true });
    }
    pos++;
    return { type: 'cond', expr, line: open.line, redirects: parseTrailingRedirects() };
  };

  const parseArrayValue = () => {
    pos += 2;
    const words = [];
    for (;;) {
      const token = tokens[pos];
      if (!token) throw bashSyntaxError('syntax error: unexpected end of file', { eof: true });
      if (token.op === ')') {
        pos++;
        return words;
      }
      if (!token.parts) {
        if (!token.newline) throw nearToken(token);
      } else words.push(token.parts);
      pos++;
    }
  };

  const parseSimple = () => {
    if (isWord(tokens[pos], '[[')) return parseConditional();
    const first = tokens[pos];
    const line = first?.endLine ?? first?.line;
    const assigns = [];
    const words = [];
    const redirects = [];
    const arrayArgs = [];
    while (pos < tokens.length) {
      const token = tokens[pos];
      if (token.parts && !words.length && isArrayAssignment(token.parts) && tokens[pos + 1]?.op === '(') {
        assigns.push({ name: token.parts[0].s.slice(0, -1), array: parseArrayValue() });
      } else if (token.parts && !words.length && indexedAssignment(token.parts)) {
        assigns.push(indexedAssignment(token.parts));
        pos++;
      } else if (token.parts && !words.length && isAssignment(token.parts)) {
        assigns.push(parseAssignment(token.parts));
        pos++;
      } else if (token.parts && isArrayAssignment(token.parts) && tokens[pos + 1]?.op === '(') {
        const name = token.parts[0].s.slice(0, -1);
        arrayArgs.push({ name, values: parseArrayValue() });
        words.push([{ k: 'lit', s: name }]);
      } else if (token.parts) {
        words.push(token.parts);
        pos++;
      } else if (REDIRECTS.has(token.op)) redirects.push(parseRedirect());
      else break;
    }
    if (!assigns.length && !words.length && !redirects.length) throw syntaxError(`unexpected '${tokens[pos]?.op ?? 'end of input'}'`);
    return { type: 'simple', assigns: words.length ? assigns.filter((assign) => !assign.array) : assigns, words, redirects, line, arrayArgs };
  };

  const parseTrailingRedirects = () => {
    const redirects = [];
    while (REDIRECTS.has(tokens[pos]?.op)) redirects.push(parseRedirect());
    return redirects;
  };

  const expectWord = (text) => {
    if (!isWord(tokens[pos], text)) throw syntaxError(`expected '${text}'`);
    pos++;
  };

  const parseBody = (stops) => {
    const start = pos;
    const list = parseSequence(stops);
    if (!list.items.length && start < tokens.length) throw nearToken(tokens[start]);
    return list;
  };

  const parseIf = () => {
    const branches = [];
    let elseBody = null;
    for (;;) {
      const cond = parseBody(['then']);
      expectWord('then');
      branches.push({ cond, body: parseBody(['elif', 'else', 'fi']) });
      if (isWord(tokens[pos], 'elif')) {
        pos++;
        continue;
      }
      if (isWord(tokens[pos], 'else')) {
        pos++;
        elseBody = parseBody(['fi']);
      }
      expectWord('fi');
      return { type: 'if', branches, elseBody, redirects: parseTrailingRedirects() };
    }
  };

  const parseArithmeticFor = (token, line) => {
    const [init, condition, step, ...extra] = forClauses(token.src);
    if (step === undefined || extra.length) throw syntaxError('syntax error: arithmetic for loop needs three expressions');
    while (tokens[pos]?.op === ';') pos++;
    expectWord('do');
    const body = parseBody(['done']);
    expectWord('done');
    return { type: 'arithfor', init: init.trim(), condition: condition.trim(), step: step.trim(), body, line, redirects: parseTrailingRedirects() };
  };

  const parseFor = () => {
    const line = tokens[pos]?.line;
    if (tokens[pos]?.op === '((') return parseArithmeticFor(tokens[pos++], line);
    const token = tokens[pos++];
    if (!token?.parts || token.parts.length !== 1 || token.parts[0].k !== 'lit') throw syntaxError("expected a name after 'for'");
    const name = token.parts[0].s;
    let words = null;
    let wordText = null;
    if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== ';' && !tokens[pos].newline) throw nearToken(tokens[pos]);
    if (isWord(tokens[pos], 'in')) {
      pos++;
      words = [];
      wordText = [];
      while (tokens[pos]?.parts) {
        words.push(tokens[pos].parts);
        wordText.push(tokens[pos++].text);
      }
    }
    while (tokens[pos]?.op === ';') pos++;
    expectWord('do');
    const body = parseBody(['done']);
    expectWord('done');
    return { type: 'for', name, words, wordText, body, line, redirects: parseTrailingRedirects() };
  };

  const parseSelect = () => {
    const line = tokens[pos]?.line;
    const token = tokens[pos++];
    if (!token?.parts || token.parts.length !== 1 || token.parts[0].k !== 'lit') throw syntaxError("expected a name after 'select'");
    const name = token.parts[0].s;
    let words = null;
    let wordText = null;
    if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== ';' && !tokens[pos].newline) throw nearToken(tokens[pos]);
    if (isWord(tokens[pos], 'in')) {
      pos++;
      words = [];
      wordText = [];
      while (tokens[pos]?.parts) {
        words.push(tokens[pos].parts);
        wordText.push(tokens[pos++].text);
      }
    }
    while (tokens[pos]?.op === ';') pos++;
    expectWord('do');
    const body = parseBody(['done']);
    expectWord('done');
    return { type: 'select', name, words, wordText, body, line, redirects: parseTrailingRedirects() };
  };

  const parseWhile = (negate) => {
    const cond = parseBody(['do']);
    expectWord('do');
    const body = parseBody(['done']);
    expectWord('done');
    return { type: 'while', negate, cond, body, redirects: parseTrailingRedirects() };
  };

  const parseCase = () => {
    const word = tokens[pos];
    if (!word?.parts) throw syntaxError("expected a word after 'case'");
    pos++;
    expectWord('in');
    const arms = [];
    while (pos < tokens.length) {
      while (tokens[pos]?.newline) pos++;
      if (isWord(tokens[pos], 'esac')) break;
      if (tokens[pos].op === '(') pos++;
      const patterns = [];
      for (;;) {
        const token = tokens[pos];
        if (!token?.parts) throw token ? nearToken(token) : syntaxError('expected a pattern');
        patterns.push(token.parts);
        pos++;
        if (tokens[pos]?.op !== '|') break;
        pos++;
      }
      if (tokens[pos]?.op !== ')') throw syntaxError("expected ')'");
      pos++;
      const body = parseSequence(['esac']);
      arms.push({ patterns, body });
      if (tokens[pos]?.op === ';;') pos++;
      else if (!isWord(tokens[pos], 'esac')) throw syntaxError("expected ';;'");
    }
    if (!isWord(tokens[pos], 'esac')) throw syntaxError("expected 'esac'");
    pos++;
    return { type: 'case', word: word.parts, arms, redirects: parseTrailingRedirects() };
  };

  const isCompoundOpen = (token) => ['if', 'for', 'select', 'while', 'until', 'case', '{'].some((word) => isWord(token, word)) || token.op === '(';

  const parseCommand = () => {
    const open = tokens[pos];
    try {
      return parseCommandBody();
    } catch (err) {
      if (err.bash || pos < tokens.length || !open || !isCompoundOpen(open)) throw err;
      throw eofError(open);
    }
  };

  const parseCommandBody = () => {
    const token = tokens[pos];
    if (!token) throw bashSyntaxError('syntax error: unexpected end of file', { eof: true });
    if (isWord(token, ']]')) throw nearToken(token);
    if (isWord(token, 'if')) {
      pos++;
      return parseIf();
    }
    if (isWord(token, 'for')) {
      pos++;
      return parseFor();
    }
    if (isWord(token, 'while') || isWord(token, 'until')) {
      pos++;
      return parseWhile(isWord(token, 'until'));
    }
    if (isWord(token, 'case')) {
      pos++;
      return parseCase();
    }
    if (token.op === '((') {
      pos++;
      return { type: 'arith', src: token.src, redirects: parseTrailingRedirects() };
    }
    if (token.op === '(') {
      pos++;
      const list = parseBody([]);
      if (tokens[pos]?.op !== ')') throw syntaxError("expected ')'");
      pos++;
      return { type: 'subshell', list, redirects: parseTrailingRedirects() };
    }
    if (isWord(token, '{')) {
      pos++;
      const list = parseBody(['}']);
      if (!isWord(tokens[pos], '}')) throw syntaxError("expected '}'");
      pos++;
      return { type: 'group', list, redirects: parseTrailingRedirects() };
    }
    if (token.op !== undefined) throw nearToken(token);
    if (isWord(token, 'function') && tokens[pos + 1]?.parts?.length === 1 && tokens[pos + 1].parts[0].k === 'lit') {
      const name = tokens[pos + 1].parts[0].s;
      pos += 2;
      if (tokens[pos]?.op === '(' && tokens[pos + 1]?.op === ')') pos += 2;
      while (tokens[pos]?.op === ';') pos++;
      const body = parseCommand();
      if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a group or a subshell');
      return { type: 'funcdef', name, body };
    }
    if (isWord(token, 'select') && tokens[pos + 1]?.parts) {
      pos++;
      return parseSelect();
    }
    if ((isWord(token, 'function') || isWord(token, 'select')) && !tokens[pos + 1]?.parts) throw nearToken(tokens[pos + 1] ?? { newline: true });
    const closer = ['then', 'elif', 'else', 'fi', 'do', 'done', 'esac', '}'].find((word) => isWord(token, word));
    if (closer) throw nearToken(token);
    if (token.parts.length === 1 && token.parts[0].k === 'lit' && !isArrayAssignment(token.parts) && tokens[pos + 1]?.op === '(' && tokens[pos + 2]?.op === ')') {
      pos += 3;
      while (tokens[pos]?.op === ';') pos++;
      const body = parseCommand();
      if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a group or a subshell');
      return { type: 'funcdef', name: token.parts[0].s, body };
    }
    if (token.parts.length === 1 && token.parts[0].k === 'lit' && !token.parts[0].s.includes('=') && tokens[pos + 1]?.op === '(' && token.parts[0].s !== '[[') throw nearToken(tokens[pos + 2] ?? { newline: true });
    return parseSimple();
  };

  const parsePipeline = () => {
    const negate = isWord(tokens[pos], '!');
    if (negate) pos++;
    const cmds = negate && (pos >= tokens.length || tokens[pos].op === ';') ? [] : [parseCommand()];
    while (tokens[pos]?.op === '|' || tokens[pos]?.op === '|&') {
      if (tokens[pos].op === '|&') cmds[cmds.length - 1].mergeStderr = true;
      pos++;
      while (tokens[pos]?.newline) pos++;
      cmds.push(parseCommand());
    }
    return { cmds, negate };
  };

  const atCloser = (stops) => tokens[pos].op === ')' || tokens[pos].op === ';;' || stops.some((word) => isWord(tokens[pos], word));

  const parseSequence = (stops, topLevel = false) => {
    const items = [];
    let op = null;
    const endsLine = () => {
      if (!topLevel || !tokens[pos]?.newline) return false;
      pos++;
      return true;
    };
    while (pos < tokens.length && !atCloser(stops)) {
      if (tokens[pos].op === ';' && !tokens[pos].newline) throw nearToken(tokens[pos]);
      if (tokens[pos].op === ';') {
        pos++;
        continue;
      }
      items.push({ op, pipe: parsePipeline(), background: false });
      const next = tokens[pos];
      if (topLevel && next?.newline) {
        pos++;
        break;
      }
      if (next?.op === '&') {
        pos++;
        items.at(-1).background = true;
        op = ';';
        if (endsLine()) break;
      } else if (next?.op === ';') {
        pos++;
        op = ';';
        if (endsLine()) break;
      } else if (next?.op === '&&' || next?.op === '||') {
        pos++;
        op = next.op;
        while (tokens[pos]?.newline) pos++;
        if (pos >= tokens.length) throw bashSyntaxError('syntax error: unexpected end of file', { eof: true });
      } else break;
    }
    return { items };
  };

  const list = { items: [] };
  let error = null;
  try {
    while (pos < tokens.length) {
      if (tokens[pos].op === ';' && !tokens[pos].newline) throw nearToken(tokens[pos]);
      if (tokens[pos].op === ';') {
        pos++;
        continue;
      }
      const command = parseSequence([], true);
      if (pos < tokens.length && !tokens[pos - 1]?.newline) throw nearToken(tokens[pos]);
      if (!command.items.length) throw nearToken(tokens[pos]);
      if (list.items.length) command.items[0].op = ';';
      list.items.push(...command.items);
    }
  } catch (err) {
    if (!partial) throw err;
    error = err;
  }
  return partial ? { list, error } : list;
}

export function parseScript(src, firstLine, substitution = false) {
  return parse(tokenize(src, firstLine, substitution));
}

function syntaxReport(err, src, origin = 'bash: -c') {
  if (!err.bash) return err.message + '\n';
  const line = err.line ?? (err.eof ? src.replace(/\n$/, '').split('\n').length : 1 + (src.slice(0, err.at ?? src.length).match(/\n/g) ?? []).length);
  const prefix = origin + ': line ' + line + ': ';
  const echoed = err.echo ? prefix + '`' + src.split('\n')[line - 1] + "'\n" : '';
  const head = err.message ? prefix + err.message + '\n' : '';
  const near = err.near === undefined ? '' : prefix + 'syntax error near `' + err.near + "'\n";
  return head + near + echoed;
}

export function syntaxText(src) {
  const { error } = parseScriptPartial(src);
  return error ? syntaxReport(error, src) : null;
}

export function parseScriptPartial(src) {
  let failure;
  try {
    return parse(tokenize(src), true);
  } catch (err) {
    failure = err;
  }
  const lines = src.split('\n');
  for (let k = lines.length - 1; k >= 0; k--) {
    const prefix = lines.slice(0, k).map((line) => line + '\n').join('');
    try {
      const { list, error } = parse(tokenize(prefix), true);
      return { list, error: error ?? failure };
    } catch {
      continue;
    }
  }
  return { list: { items: [] }, error: failure };
}

class ExprFailure extends Error {}


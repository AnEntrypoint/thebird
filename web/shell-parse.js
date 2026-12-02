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

const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\': '\\', '"': '"', "'": "'" };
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
  return bashSyntaxError("unexpected EOF while looking for matching `" + BASH_CLOSERS[what] + "'", { at, eof: at === undefined });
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
  const line = err.line ?? (err.eof ? src.replace(/\n$/, '').split('\n').length + 1 : 1 + (src.slice(0, err.at ?? src.length).match(/\n/g) ?? []).length);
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

function diffBlocks(a, b) {
  const n = a.length;
  const m = b.length;
  const table = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  }
  const hunks = [];
  let hunk = null;
  const open = (i, j) => {
    if (!hunk) hunk = { a0: i, a1: i, b0: j, b1: j };
  };
  const close = () => {
    if (hunk) hunks.push(hunk);
    hunk = null;
  };
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      close();
      i++;
      j++;
    } else if (j >= m || (i < n && table[i + 1][j] >= table[i][j + 1])) {
      open(i, j);
      i++;
      hunk.a1 = i;
    } else {
      open(i, j);
      j++;
      hunk.b1 = j;
    }
  }
  close();
  return hunks;
}

function contextGroups(blocks, width) {
  const groups = [];
  for (const block of blocks) {
    const last = groups.at(-1);
    if (last && block.a0 - last.at(-1).a1 <= 2 * width) last.push(block);
    else groups.push([block]);
  }
  return groups;
}

const CHMOD_SPECIAL = { u: 0o4000, g: 0o2000, o: 0o1000 };

function contextRange(start, count) {
  if (count === 0) return String(start);
  return count === 1 ? String(start + 1) : (start + 1) + ',' + (start + count);
}

function contextDiff(a, b, width, headers) {
  const blocks = diffBlocks(a, b);
  if (!blocks.length) return '';
  let out = '*** ' + headers[0] + '\n--- ' + headers[1] + '\n';
  for (const group of contextGroups(blocks, width)) {
    const first = group[0];
    const last = group.at(-1);
    const lead = Math.min(width, first.a0);
    const trail = Math.min(width, a.length - last.a1);
    const loA = first.a0 - lead;
    const hiA = last.a1 + trail;
    const loB = first.b0 - lead;
    const hiB = last.b1 + trail;
    let oldText = '';
    let newText = '';
    let hasOld = false;
    let hasNew = false;
    let ai = loA;
    for (const block of group) {
      for (; ai < block.a0; ai++) {
        oldText += '  ' + a[ai] + '\n';
        newText += '  ' + a[ai] + '\n';
      }
      const mark = block.a1 > block.a0 && block.b1 > block.b0 ? '! ' : null;
      hasOld = hasOld || block.a1 > block.a0;
      hasNew = hasNew || block.b1 > block.b0;
      for (; ai < block.a1; ai++) oldText += (mark ?? '- ') + a[ai] + '\n';
      for (let bi = block.b0; bi < block.b1; bi++) newText += (mark ?? '+ ') + b[bi] + '\n';
    }
    for (; ai < hiA; ai++) {
      oldText += '  ' + a[ai] + '\n';
      newText += '  ' + a[ai] + '\n';
    }
    out += '***************\n*** ' + contextRange(loA, hiA - loA) + ' ****\n' + (hasOld ? oldText : '');
    out += '--- ' + contextRange(loB, hiB - loB) + ' ----\n' + (hasNew ? newText : '');
  }
  return out;
}

const TRACE_SAFE = /^[\w@%+=:,./-]+$/;

function traceWord(word) {
  if (TRACE_SAFE.test(word)) return word;
  return "'" + word.replaceAll("'", "'\\''") + "'";
}

function traceLines(assigned, argv, prefix) {
  let text = '';
  for (const [name, value] of assigned) text += prefix + name + '=' + (value === '' ? '' : traceWord(value)) + '\n';
  if (argv.length) text += prefix + argv.map(traceWord).join(' ') + '\n';
  return text;
}

class ExprFailure extends Error {}

const CHARACTER_CLASSES = {
  alpha: 'a-zA-Z',
  digit: '0-9',
  alnum: 'a-zA-Z0-9',
  upper: 'A-Z',
  lower: 'a-z',
  space: ' \\t\\n\\r\\f\\v',
  blank: ' \\t',
  xdigit: '0-9A-Fa-f',
  punct: '\\x21-\\x2f\\x3a-\\x40\\x5b-\\x60\\x7b-\\x7e',
};

function characterClass(name) {
  if (!Object.hasOwn(CHARACTER_CLASSES, name)) throw new ExprFailure('Invalid character class name');
  return CHARACTER_CLASSES[name];
}

const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd' };
const LETTER_GLYPHS = new Map([
  [0x1d79, 'g'], [0x1d9e, 'd'], [0x1f18a, 'p'], [0x1f1a5, 'd'],
  ...Array.from({ length: 26 }, (_, i) => [0x1f150 + i, String.fromCharCode(97 + i)]),
  ...Array.from({ length: 26 }, (_, i) => [0x1f170 + i, String.fromCharCode(97 + i)]),
]);
const COMPATIBILITY_RANGES = [[0xaa, 0xaa], [0x2070, 0x209f], [0x2460, 0x24ff], [0x1d00, 0x1dbf], [0x1d400, 0x1d7ff], [0x1f100, 0x1f1ff], [0xff00, 0xffef]];
const inCompatibilityRange = (cp) => COMPATIBILITY_RANGES.some(([start, end]) => cp >= start && cp <= end);
const compatibilityBase = (folded) => {
  if (LETTER_GLYPHS.has(folded.codePointAt(0))) return LETTER_GLYPHS.get(folded.codePointAt(0));
  const letters = Array.from(folded.normalize('NFKD')).filter((char) => /\p{L}/u.test(char));
  return letters.length === 1 ? letters[0].toLowerCase() : folded;
};
const equivalenceBase = (letter) => {
  const folded = letter.toLowerCase();
  if (inCompatibilityRange(folded.codePointAt(0))) return compatibilityBase(folded);
  const decomposed = Array.from(folded.normalize('NFD'));
  if (folded === 'й') return folded;
  return STROKED_BASE[folded] ?? decomposed[0];
};
const equivalenceClasses = new Map();
const equivalenceItems = (letter) => {
  const base = equivalenceBase(letter);
  if (!equivalenceClasses.has(base)) {
    const members = new Set([base, base.toUpperCase()].filter((member) => Array.from(member).length === 1));
    for (const [start, end] of [[0xc0, 0x24f], [0x370, 0x3ff], [0x400, 0x4ff], [0x1e00, 0x1eff], [0x1f00, 0x1fff], ...COMPATIBILITY_RANGES]) {
      for (let cp = start; cp <= end; cp++) {
        const candidate = String.fromCodePoint(cp);
        if (equivalenceBase(candidate) === base) members.add(candidate);
      }
    }
    equivalenceClasses.set(base, [...members].map((member) => '\\u{' + member.codePointAt(0).toString(16) + '}').join(''));
  }
  return equivalenceClasses.get(base);
};
const collatingEnd = (pattern, start) => {
  const kind = pattern[start + 1];
  const end = pattern.indexOf(kind + ']', start + 2);
  if (end < 0) throw new ExprFailure('Unmatched [, [^, [:, [., or [=');
  const symbol = Array.from(pattern.slice(start + 2, end));
  if (symbol.length !== 1) throw new ExprFailure('Invalid collation character');
  if (kind === '.' && !/^[A-Za-z0-9]$/.test(symbol[0])) throw new ExprFailure(symbol[0].codePointAt(0) > 127 ? 'Invalid collation character' : 'equivalence classes and collating symbols are not supported');
  return end + 2;
};
function breToJs(pattern) {
  let out = '';
  let groups = 0;
  let depth = 0;
  let atStart = true;
  const literal = (ch) => ch.replace(/[.*+?^$(){}|[\]\\\/]/g, '\\$&');
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '\\') {
      i++;
      if (i >= pattern.length) throw new ExprFailure('Trailing backslash');
      const next = pattern[i];
      atStart = false;
      if (next === '(') {
        groups++;
        depth++;
        out += '(';
        atStart = true;
      } else if (next === ')') {
        if (depth === 0) throw new ExprFailure('Unmatched ) or \\)');
        depth--;
        out += ')';
      } else if (next === '|') {
        out += '|';
        atStart = true;
      } else if (next === '{') {
        const close = pattern.indexOf('\\}', i);
        if (close < 0) throw new ExprFailure('Unmatched \\{');
        out += '{' + pattern.slice(i + 1, close) + '}';
        i = close + 1;
      } else if (next === '+' || next === '?') {
        out += next;
      } else if (/[1-9]/.test(next)) {
        out += '\\' + next;
      } else {
        out += literal(next);
      }
    } else if ('(){}+?|'.includes(ch)) {
      out += '\\' + ch;
      atStart = false;
    } else if (ch === '*') {
      out += atStart ? '\\*' : '*';
      atStart = false;
    } else if (ch === '^') {
      out += atStart ? '^' : '\\^';
    } else if (ch === '$') {
      const atEnd = i === pattern.length - 1 || pattern.startsWith('\\)', i + 1) || pattern.startsWith('\\|', i + 1);
      out += atEnd ? '$' : '\\$';
      atStart = false;
    } else if (ch === '[') {
      let j = i + 1;
      if (pattern[j] === '^') j++;
      if (pattern[j] === ']') j++;
      while (j < pattern.length && pattern[j] !== ']') {
        if (pattern.startsWith('[=', j) || pattern.startsWith('[.', j)) j = collatingEnd(pattern, j);
        else if (pattern.startsWith('[:', j) && pattern.includes(':]', j + 2)) j = pattern.indexOf(':]', j + 2) + 2;
        else j++;
      }
      if (j >= pattern.length) throw new ExprFailure('Unmatched [, [^, [:, [., or [=');
      const body = pattern.slice(i + 1, j);
      const negate = body.startsWith('^');
      const items = (negate ? body.slice(1) : body).replace(/\\/g, '\\\\').replace(/\[=(.)=\]/gu, (_, letter) => equivalenceItems(letter)).replace(/\[\.([A-Za-z0-9])\.\]/g, '$1').replace(/\[:(\w+):\]/g, (_, name) => characterClass(name)).replace(/^\]/, '\\]');
      out += '[' + (negate ? '^' : '') + items + ']';
      i = j;
      atStart = false;
    } else if (ch === '.') {
      out += '[\\s\\S]';
      atStart = false;
    } else {
      out += literal(ch);
      atStart = false;
    }
  }
  if (depth > 0) throw new ExprFailure('Unmatched ( or \\(');
  return { source: out, groups };
}

function matchString(text, pattern) {
  const { source, groups } = breToJs(pattern);
  const n = Array.from(text).length;
  for (let end = n; end >= 0; end--) {
    const found = new RegExp('^(?:' + source + ')(?=[\\s\\S]{' + (n - end) + '}$)', 'u').exec(text);
    if (found) return groups > 0 ? (found[1] ?? '') : String(end);
  }
  return groups > 0 ? '' : '0';
}

const LOCALE_NAMES = ['LC_ALL', 'LC_CTYPE', 'LANG'];
const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf8', 'characters'], ['en_US.UTF-8', 'characters'], ['en_US.utf8', 'characters']]);
const DEFAULT_LANG = 'en_US.UTF-8';
const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 'return', 'test', '[', ':', 'pwd', 'set', 'shift', 'local']);
const PARTIAL_READERS = new Set(['read', 'head']);
function headEnd(text, count) {
  let end = 0;
  for (let line = 0; line < count; line++) {
    const next = text.indexOf('\n', end);
    if (next === -1) return text.length;
    end = next + 1;
  }
  return end;
}
const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'command', 'continue', 'declare', 'dirs', 'disown', 'echo', 'enable', 'eval', 'exec', 'exit', 'export', 'false', 'fc', 'fg', 'getopts', 'hash', 'help', 'history', 'jobs', 'kill', 'let', 'local', 'logout', 'mapfile', 'popd', 'printf', 'pushd', 'pwd', 'read', 'readarray', 'readonly', 'return', 'set', 'shift', 'shopt', 'source', 'suspend', 'test', 'times', 'trap', 'true', 'type', 'typeset', 'ulimit', 'umask', 'unalias', 'unset', 'wait']);

const COLLATION_PRIMARY = ' !"#%&\'()*+,-./:;<=>?@[\\]^_' + '\x60' + '{|}~$0123456789' + 'abcdefghiıjklmnŋopqĸrstŧuvwxyzþ' + 'αβγδεζηθικλμνξοπρστυφχψω' + '\u0430\u04d9\u0431\u0432\u0433\u0493\u0434\u0452\u0499\u0435\u0454\u0436\u0437\u0438\u0456\u0439\u0458\u043a\u049b\u04a1\u043b\u0459\u043c\u043d\u04a3\u045a\u043e\u04e9\u043f\u0481\u0440\u0441\u04ab\u0442\u045b\u0443\u04af\u0479\u0444\u0445\u04b3\u0461\u047f\u047d\u0446\u0447\u04b7\u045f\u0448\u0449\u044a\u044b\u044c\u0463\u044d\u044e\u044f\u0467\u046b\u046f\u0471\u0473\u0475\u04cf';
const COLLATION_ACCENTS = '̧́̀̂̊̈̃̆̏';
const COLLATING_LOCALES = new Set(['en_US.UTF-8', 'en_US.utf8']);
const COLLATION_VARIANT = 10;
const COLLATION_OBLIQUE = 9;
const COLLATION_FORMS = new Map([
  ['ß', [{ base: 's', variant: true, compat: true }, { base: 's', compat: true }]],
  ['æ', [{ base: 'a', variant: true, compat: true }, { base: 'e', compat: true }]],
  ['œ', [{ base: 'o', variant: true, compat: true }, { base: 'e', compat: true }]],
  ['ð', [{ base: 'd', variant: true, compat: true }]],
  ['ſ', [{ base: 's', variant: true, compat: true }]],
  ['ĳ', [{ base: 'i', compat: true }, { base: 'j', compat: true }]],
  ['ґ', [{ base: 'г', variant: true, compat: true }]],
  ['й', [{ base: 'й' }]],
  ['đ', [{ base: 'd', oblique: true }]],
  ['ħ', [{ base: 'h', oblique: true }]],
  ['ł', [{ base: 'l', oblique: true }]],
  ['ø', [{ base: 'o', oblique: true }]],
  ['ς', [{ base: 'σ', final: true }]],
]);

const collationUnits = (text) => {
  const units = [];
  const push = (base, upper, form) => units.push({ base, upper, accents: [], variant: form.variant === true, oblique: form.oblique === true, compat: form.compat === true, final: form.final === true });
  for (const raw of text) {
    const rawLower = raw.toLowerCase();
    const forms = COLLATION_FORMS.get(rawLower);
    if (forms) {
      for (const form of forms) push(form.base, raw !== rawLower, form);
      continue;
    }
    for (const char of raw.normalize('NFD')) {
      if (COLLATION_ACCENTS.includes(char)) {
        if (units.length) units.at(-1).accents.push(char);
        continue;
      }
      const lower = char.toLowerCase();
      push(lower, char !== lower, {});
    }
  }
  return units;
};

const collationLevels = (text) => {
  const units = collationUnits(text);
  const weight = (base) => {
    const at = COLLATION_PRIMARY.indexOf(base);
    return at === -1 ? COLLATION_PRIMARY.length + base.codePointAt(0) : at;
  };
  const letters = units.filter((unit) => /[\p{L}\p{N}]/u.test(unit.base));
  const accentRank = (unit) => (unit.accents.length ? COLLATION_ACCENTS.indexOf(unit.accents[0]) + 1 : 0);
  const caseLevel = (unit) => {
    if (unit.final) return 2;
    if (unit.compat) return unit.upper ? 3 : 2;
    return unit.upper ? 1 : 0;
  };
  return [
    units.filter((unit) => /[\p{L}\p{N}]/u.test(unit.base) || unit.base === '$').map((unit) => weight(unit.base)),
    letters.flatMap((unit) => [0, ...(unit.accents.length ? [accentRank(unit)] : []), ...(unit.oblique ? [COLLATION_OBLIQUE] : []), ...(unit.variant ? [COLLATION_VARIANT] : [])]),
    letters.flatMap((unit) => [caseLevel(unit), ...(unit.oblique ? [0] : []), ...(unit.variant ? [2] : [])]),
    units.map((unit) => weight(unit.base)),
  ];
};

const compareSequences = (left, right) => {
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    if (left[i] !== right[i]) return left[i] - right[i];
  }
  return left.length - right.length;
};

const collate = (left, right) => {
  const a = collationLevels(left);
  const b = collationLevels(right);
  for (let level = 0; level < a.length; level++) {
    const order = compareSequences(a[level], b[level]);
    if (order !== 0) return order;
  }
  return left < right ? -1 : left > right ? 1 : 0;
};

function localeChoice(get) {
  for (const name of LOCALE_NAMES) {
    const value = get(name);
    if (value) return { name, value };
  }
  return { name: null, value: 'C' };
}

function characterWidth(char, mode) {
  return mode === 'bytes' ? new TextEncoder().encode(char).length : 1;
}

function characterCount(text, mode) {
  return Array.from(text).reduce((total, char) => total + characterWidth(char, mode), 0);
}

function exprEval(argv, mode) {
  const isInt = (s) => /^[+-]?\d+$/.test(s);
  const truthy = (value) => value !== '' && value !== '0';
  if (!argv.length) return { code: 2, out: '', err: 'expr: missing operand\n' };
  if (argv.length === 1) return { code: truthy(argv[0]) ? 0 : 1, out: argv[0] + '\n', err: '' };
  let pos = 0;
  const fail = (message) => {
    throw new ExprFailure(message);
  };
  const take = () => {
    if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'");
    return argv[pos++];
  };
  const arith = (op, left, right) => {
    if (!isInt(left) || !isInt(right)) fail('non-integer argument');
    const a = Number(left);
    const b = Number(right);
    if ((op === '/' || op === '%') && b === 0) fail('division by zero');
    const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc(a / b) : a % b;
    return String(value);
  };
  const compare = (op, left, right) => {
    const numeric = isInt(left) && isInt(right);
    const x = numeric ? Number(left) : left;
    const y = numeric ? Number(right) : right;
    const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y;
    return holds ? '1' : '0';
  };
  const indexOfChars = (text, chars) => {
    if (!chars.length) return '0';
    let before = 0;
    for (const point of Array.from(text)) {
      if (chars.includes(point)) return String(before + 1);
      before += characterWidth(point, mode);
    }
    return '0';
  };
  const substring = (text, start, length) => {
    const from = isInt(start) ? Number(start) : 0;
    const count = isInt(length) ? Number(length) : 0;
    const points = Array.from(text);
    if (from < 1 || from > points.length || count <= 0) return '';
    return points.slice(from - 1, from - 1 + count).join('');
  };
  const primary = () => {
    if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'");
    const token = argv[pos++];
    if (token === ')') fail("syntax error: unexpected argument ')'");
    if (token === 'length') return String(characterCount(take(), mode));
    if (token === 'index') {
      const text = take();
      return indexOfChars(text, take());
    }
    if (token === 'substr') {
      const text = take();
      const start = take();
      return substring(text, start, take());
    }
    if (token === 'match') {
      const text = take();
      return matchString(text, take());
    }
    if (token !== '(') return token;
    const inner = disjunction();
    if (argv[pos] !== ')') fail("syntax error: expecting ')' after '" + argv[pos - 1] + "'");
    pos++;
    return inner;
  };
  const matched = () => {
    let value = primary();
    while (argv[pos] === ':') {
      pos++;
      value = matchString(value, primary());
    }
    return value;
  };
  const multiplicative = () => {
    let value = matched();
    while (argv[pos] === '*' || argv[pos] === '/' || argv[pos] === '%') {
      const op = argv[pos++];
      value = arith(op, value, matched());
    }
    return value;
  };
  const additive = () => {
    let value = multiplicative();
    while (argv[pos] === '+' || argv[pos] === '-') {
      const op = argv[pos++];
      value = arith(op, value, multiplicative());
    }
    return value;
  };
  const comparison = () => {
    let value = additive();
    while (['=', '!=', '<', '>', '<=', '>='].includes(argv[pos])) {
      const op = argv[pos++];
      value = compare(op, value, additive());
    }
    return value;
  };
  const conjunction = () => {
    let value = comparison();
    while (argv[pos] === '&') {
      pos++;
      const right = comparison();
      value = truthy(value) && truthy(right) ? value : '0';
    }
    return value;
  };
  const disjunction = () => {
    let value = conjunction();
    while (argv[pos] === '|') {
      pos++;
      const right = conjunction();
      value = truthy(value) ? value : truthy(right) ? right : '0';
    }
    return value;
  };
  try {
    const value = disjunction();
    if (pos < argv.length) fail("syntax error: unexpected argument '" + argv[pos] + "'");
    return { code: truthy(value) ? 0 : 1, out: value + '\n', err: '' };
  } catch (error) {
    if (error instanceof ExprFailure) return { code: 2, out: '', err: 'expr: ' + error.message + '\n' };
    throw error;
  }
}

const SEQ_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)$/;

function baseName(name) {
  const trimmed = name.replace(/\/+$/, '');
  if (trimmed === '' && name.startsWith('/')) return '/';
  return trimmed.slice(trimmed.lastIndexOf('/') + 1);
}

function stripSuffix(base, suffix) {
  return suffix && base !== suffix && base.endsWith(suffix) ? base.slice(0, -suffix.length) : base;
}

function dirOf(name) {
  const trimmed = name.replace(/\/+$/, '');
  if (trimmed === '') return name.startsWith('/') ? '/' : '.';
  const slash = trimmed.lastIndexOf('/');
  if (slash < 0) return '.';
  const head = trimmed.slice(0, slash).replace(/\/+$/, '');
  return head === '' ? '/' : head;
}

function normalize(path) {
  const parts = [];
  for (const segment of path.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') parts.pop();
    else parts.push(segment);
  }
  return '/' + parts.join('/');
}

function expandSet(text) {
  let chars = '';
  for (let i = 0; i < text.length; i++) {
    if (text[i + 1] === '-' && i + 2 < text.length) {
      for (let c = text.charCodeAt(i); c <= text.charCodeAt(i + 2); c++) chars += String.fromCharCode(c);
      i += 2;
    } else chars += text[i];
  }
  return chars;
}

const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace', 'hashall', 'histexpand', 'history', 'ignoreeof', 'interactive-comments', 'keyword', 'monitor', 'noclobber', 'noexec', 'noglob', 'nolog', 'notify', 'nounset', 'onecmd', 'physical', 'pipefail', 'posix', 'privileged', 'verbose', 'vi', 'xtrace'];
const BASH_HELP = {
  ".": ".: . [-p path] filename [arguments]\n    Execute commands from a file in the current shell.\n    \n    Read and execute commands from FILENAME in the current shell. If the\n    -p option is supplied, the PATH argument is treated as a colon-\n    separated list of directories to search for FILENAME. If -p is not\n    supplied, $PATH is searched to find FILENAME. If any ARGUMENTS are\n    supplied, they become the positional parameters when FILENAME is executed.\n    \n    Exit Status:\n    Returns the status of the last command executed in FILENAME; fails if\n    FILENAME cannot be read.\n",
  ":": ":: :\n    Null command.\n    \n    No effect; the command does nothing.\n    \n    Exit Status:\n    Always succeeds.\n",
  "[": "[: [ arg... ]\n    Evaluate conditional expression.\n    \n    This is a synonym for the \"test\" builtin, but the last argument must\n    be a literal `]', to match the opening `['.\n",
  "alias": "alias: alias [-p] [name[=value] ... ]\n    Define or display aliases.\n    \n    Without arguments, `alias' prints the list of aliases in the reusable\n    form `alias NAME=VALUE' on standard output.\n    \n    Otherwise, an alias is defined for each NAME whose VALUE is given.\n    A trailing space in VALUE causes the next word to be checked for\n    alias substitution when the alias is expanded.\n    \n    Options:\n      -p\tprint all defined aliases in a reusable format\n    \n    Exit Status:\n    alias returns true unless a NAME is supplied for which no alias has been\n    defined.\n",
  "bg": "bg: bg [job_spec ...]\n    Move jobs to the background.\n    \n    Place the jobs identified by each JOB_SPEC in the background, as if they\n    had been started with `&'.  If JOB_SPEC is not present, the shell's notion\n    of the current job is used.\n    \n    Exit Status:\n    Returns success unless job control is not enabled or an error occurs.\n",
  "bind": "bind: bind [-lpsvPSVX] [-m keymap] [-f filename] [-q name] [-u name] [-r keyseq] [-x keyseq:shell-command] [keyseq:readline-function or readline-command]\n    Set Readline key bindings and variables.\n    \n    Bind a key sequence to a Readline function or a macro, or set a\n    Readline variable.  The non-option argument syntax is equivalent to\n    that found in ~/.inputrc, but must be passed as a single argument:\n    e.g., bind '\"\\C-x\\C-r\": re-read-init-file'.\n    \n    Options:\n      -m  keymap         Use KEYMAP as the keymap for the duration of this\n                         command.  Acceptable keymap names are emacs,\n                         emacs-standard, emacs-meta, emacs-ctlx, vi, vi-move,\n                         vi-command, and vi-insert.\n      -l                 List names of functions.\n      -P                 List function names and bindings.\n      -p                 List functions and bindings in a form that can be\n                         reused as input.\n      -S                 List key sequences that invoke macros and their values\n      -s                 List key sequences that invoke macros and their values\n                         in a form that can be reused as input.\n      -V                 List variable names and values\n      -v                 List variable names and values in a form that can\n                         be reused as input.\n      -q  function-name  Query about which keys invoke the named function.\n      -u  function-name  Unbind all keys which are bound to the named function.\n      -r  keyseq         Remove the binding for KEYSEQ.\n      -f  filename       Read key bindings from FILENAME.\n      -x  keyseq:shell-command\tCause SHELL-COMMAND to be executed when\n    \t\t\t\tKEYSEQ is entered.\n      -X                 List key sequences bound with -x and associated commands\n                         in a form that can be reused as input.\n    \n    If arguments remain after option processing, the -p and -P options treat\n    them as readline command names and restrict output to those names.\n    \n    Exit Status:\n    bind returns 0 unless an unrecognized option is given or an error occurs.\n",
  "break": "break: break [n]\n    Exit for, while, or until loops.\n    \n    Exit a FOR, WHILE or UNTIL loop.  If N is specified, break N enclosing\n    loops.\n    \n    Exit Status:\n    The exit status is 0 unless N is not greater than or equal to 1.\n",
  "builtin": "builtin: builtin [shell-builtin [arg ...]]\n    Execute shell builtins.\n    \n    Execute SHELL-BUILTIN with arguments ARGs without performing command\n    lookup.  This is useful when you wish to reimplement a shell builtin\n    as a shell function, but need to execute the builtin within the function.\n    \n    Exit Status:\n    Returns the exit status of SHELL-BUILTIN, or false if SHELL-BUILTIN is\n    not a shell builtin.\n",
  "caller": "caller: caller [expr]\n    Return the context of the current subroutine call.\n    \n    Without EXPR, returns \"$line $filename\".  With EXPR, returns\n    \"$line $subroutine $filename\"; this extra information can be used to\n    provide a stack trace.\n    \n    The value of EXPR indicates how many call frames to go back before the\n    current one; the top frame is frame 0.\n    \n    Exit Status:\n    Returns 0 unless the shell is not executing a shell function or EXPR\n    is invalid.\n",
  "cd": "cd: cd [-L|[-P [-e]]] [-@] [dir]\n    Change the shell working directory.\n    \n    Change the current directory to DIR.  The default DIR is the value of the\n    HOME shell variable. If DIR is \"-\", it is converted to $OLDPWD.\n    \n    The variable CDPATH defines the search path for the directory containing\n    DIR.  Alternative directory names in CDPATH are separated by a colon (:).\n    A null directory name is the same as the current directory.  If DIR begins\n    with a slash (/), then CDPATH is not used.\n    \n    If the directory is not found, and the shell option `cdable_vars' is set,\n    the word is assumed to be  a variable name.  If that variable has a value,\n    its value is used for DIR.\n    \n    Options:\n      -L\tforce symbolic links to be followed: resolve symbolic\n    \t\tlinks in DIR after processing instances of `..'\n      -P\tuse the physical directory structure without following\n    \t\tsymbolic links: resolve symbolic links in DIR before\n    \t\tprocessing instances of `..'\n      -e\tif the -P option is supplied, and the current working\n    \t\tdirectory cannot be determined successfully, exit with\n    \t\ta non-zero status\n      -@\ton systems that support it, present a file with extended\n    \t\tattributes as a directory containing the file attributes\n    \n    The default is to follow symbolic links, as if `-L' were specified.\n    `..' is processed by removing the immediately previous pathname component\n    back to a slash or the beginning of DIR.\n    \n    Exit Status:\n    Returns 0 if the directory is changed, and if $PWD is set successfully when\n    -P is used; non-zero otherwise.\n",
  "command": "command: command [-pVv] command [arg ...]\n    Execute a simple command or display information about commands.\n    \n    Runs COMMAND with ARGS suppressing  shell function lookup, or display\n    information about the specified COMMANDs.  Can be used to invoke commands\n    on disk when a function with the same name exists.\n    \n    Options:\n      -p    use a default value for PATH that is guaranteed to find all of\n            the standard utilities\n      -v    print a single word indicating the command or filename that\n            invokes COMMAND\n      -V    print a more verbose description of each COMMAND\n    \n    Exit Status:\n    Returns exit status of COMMAND, or failure if COMMAND is not found.\n",
  "compgen": "compgen: compgen [-V varname] [-abcdefgjksuv] [-o option] [-A action] [-G globpat] [-W wordlist] [-F function] [-C command] [-X filterpat] [-P prefix] [-S suffix] [word]\n    Display possible completions depending on the options.\n    \n    Intended to be used from within a shell function generating possible\n    completions.  If the optional WORD argument is present, generate matches\n    against WORD.\n    \n    If the -V option is supplied, store the possible completions in the indexed\n    array VARNAME instead of printing them to the standard output.\n    \n    Exit Status:\n    Returns success unless an invalid option is supplied or an error occurs.\n",
  "complete": "complete: complete [-abcdefgjksuv] [-pr] [-DEI] [-o option] [-A action] [-G globpat] [-W wordlist] [-F function] [-C command] [-X filterpat] [-P prefix] [-S suffix] [name ...]\n    Specify how arguments are to be completed by Readline.\n    \n    For each NAME, specify how arguments are to be completed.  If no options\n    or NAMEs are supplied, display existing completion specifications in a way\n    that allows them to be reused as input.\n    \n    Options:\n      -p\tprint existing completion specifications in a reusable format\n      -r\tremove a completion specification for each NAME, or, if no\n    \t\tNAMEs are supplied, all completion specifications\n      -D\tapply the completions and actions as the default for commands\n    \t\twithout any specific completion defined\n      -E\tapply the completions and actions to \"empty\" commands --\n    \t\tcompletion attempted on a blank line\n      -I\tapply the completions and actions to the initial (usually the\n    \t\tcommand) word\n    \n    When completion is attempted, the actions are applied in the order the\n    uppercase-letter options are listed above. If multiple options are supplied,\n    the -D option takes precedence over -E, and both take precedence over -I.\n    \n    Exit Status:\n    Returns success unless an invalid option is supplied or an error occurs.\n",
  "compopt": "compopt: compopt [-o|+o option] [-DEI] [name ...]\n    Modify or display completion options.\n    \n    Modify the completion options for each NAME, or, if no NAMEs are supplied,\n    the completion currently being executed.  If no OPTIONs are given, print\n    the completion options for each NAME or the current completion specification.\n    \n    Options:\n    \t-o option\tSet completion option OPTION for each NAME\n    \t-D\t\tChange options for the \"default\" command completion\n    \t-E\t\tChange options for the \"empty\" command completion\n    \t-I\t\tChange options for completion on the initial word\n    \n    Using `+o' instead of `-o' turns off the specified option.\n    \n    Arguments:\n    \n    Each NAME refers to a command for which a completion specification must\n    have previously been defined using the `complete' builtin.  If no NAMEs\n    are supplied, compopt must be called by a function currently generating\n    completions, and the options for that currently-executing completion\n    generator are modified.\n    \n    Exit Status:\n    Returns success unless an invalid option is supplied or NAME does not\n    have a completion specification defined.\n",
  "continue": "continue: continue [n]\n    Resume for, while, or until loops.\n    \n    Resumes the next iteration of the enclosing FOR, WHILE or UNTIL loop.\n    If N is specified, resumes the Nth enclosing loop.\n    \n    Exit Status:\n    The exit status is 0 unless N is not greater than or equal to 1.\n",
  "declare": "declare: declare [-aAfFgiIlnrtux] [name[=value] ...] or declare -p [-aAfFilnrtux] [name ...]\n    Set variable values and attributes.\n    \n    Declare variables and give them attributes.  If no NAMEs are given,\n    display the attributes and values of all variables.\n    \n    Options:\n      -f\trestrict action or display to function names and definitions\n      -F\trestrict display to function names only (plus line number and\n    \t\tsource file when debugging)\n      -g\tcreate global variables when used in a shell function; otherwise\n    \t\tignored\n      -I\tif creating a local variable, inherit the attributes and value\n    \t\tof a variable with the same name at a previous scope\n      -p\tdisplay the attributes and value of each NAME\n    \n    Options which set attributes:\n      -a\tto make NAMEs indexed arrays (if supported)\n      -A\tto make NAMEs associative arrays (if supported)\n      -i\tto make NAMEs have the `integer' attribute\n      -l\tto convert the value of each NAME to lower case on assignment\n      -n\tmake NAME a reference to the variable named by its value\n      -r\tto make NAMEs readonly\n      -t\tto make NAMEs have the `trace' attribute\n      -u\tto convert the value of each NAME to upper case on assignment\n      -x\tto make NAMEs export\n    \n    Using `+' instead of `-' turns off the given attribute, except for a,\n    A, and r.\n    \n    Variables with the integer attribute have arithmetic evaluation (see\n    the `let' command) performed when the variable is assigned a value.\n    \n    When used in a function, `declare' makes NAMEs local, as with the `local'\n    command.  The `-g' option suppresses this behavior.\n    \n    Exit Status:\n    Returns success unless an invalid option is supplied or a variable\n    assignment error occurs.\n",
  "dirs": "dirs: dirs [-clpv] [+N] [-N]\n    Display directory stack.\n    \n    Display the list of currently remembered directories.  Directories\n    find their way onto the list with the `pushd' command; you can get\n    back up through the list with the `popd' command.\n    \n    Options:\n      -c\tclear the directory stack by deleting all of the elements\n      -l\tdo not print tilde-prefixed versions of directories relative\n    \t\tto your home directory\n      -p\tprint the directory stack with one entry per line\n      -v\tprint the directory stack with one entry per line prefixed\n    \t\twith its position in the stack\n    \n    Arguments:\n      +N\tDisplays the Nth entry counting from the left of the list\n    \t\tshown by dirs when invoked without options, starting with\n    \t\tzero.\n    \n      -N\tDisplays the Nth entry counting from the right of the list\n    \t\tshown by dirs when invoked without options, starting with\n    \t\tzero.\n    \n    Exit Status:\n    Returns success unless an invalid option is supplied or an error occurs.\n",
  "disown": "disown: disown [-h] [-ar] [jobspec ... | pid ...]\n    Remove jobs from current shell.\n    \n    Removes each JOBSPEC argument from the table of active jobs.  Without\n    any JOBSPECs, the shell uses its notion of the current job.\n    \n    Options:\n      -a\tremove all jobs if JOBSPEC is not supplied\n      -h\tmark each JOBSPEC so that SIGHUP is not sent to the job if the\n    \t\tshell receives a SIGHUP\n      -r\tremove only running jobs\n    \n    Exit Status:\n    Returns success unless an invalid option or JOBSPEC is given.\n",
  "echo": "echo: echo [-neE] [arg ...]\n    Write arguments to the standard output.\n    \n    Display the ARGs, separated by a single space character and followed by a\n    newline, on the standard output.\n    \n    Options:\n      -n\tdo not append a newline\n      -e\tenable interpretation of the following backslash escapes\n      -E\texplicitly suppress interpretation of backslash escapes\n    \n    `echo' interprets the following backslash-escaped characters:\n      \\a\talert (bell)\n      \\b\tbackspace\n      \\c\tsuppress further output\n      \\e\tescape character\n      \\E\tescape character\n      \\f\tform feed\n      \\n\tnew line\n      \\r\tcarriage return\n      \\t\thorizontal tab\n      \\v\tvertical tab\n      \\\\\tbackslash\n      \\0nnn\tthe character whose ASCII code is NNN (octal).  NNN can be\n    \t\t0 to 3 octal digits\n      \\xHH\tthe eight-bit character whose value is HH (hexadecimal).  HH\n    \t\tcan be one or two hex digits\n      \\uHHHH\tthe Unicode character whose value is the hexadecimal value HHHH.\n    \t\tHHHH can be one to four hex digits.\n      \\UHHHHHHHH the Unicode character whose value is the hexadecimal value\n    \t\tHHHHHHHH. HHHHHHHH can be one to eight hex digits.\n    \n    Exit Status:\n    Returns success unless a write error occurs.\n",
  "enable": "enable: enable [-a] [-dnps] [-f filename] [name ...]\n    Enable and disable shell builtins.\n    \n    Enables and disables builtin shell commands.  Disabling allows you to\n    execute a disk command which has the same name as a shell builtin\n    without using a full pathname.\n    \n    Options:\n      -a\tprint a list of builtins showing whether or not each is enabled\n      -n\tdisable each NAME or display a list of disabled builtins\n      -p\tprint the list of builtins in a reusable format\n      -s\tprint only the names of Posix `special' builtins\n    \n    Options controlling dynamic loading:\n      -f\tLoad builtin NAME from shared object FILENAME\n      -d\tRemove a builtin loaded with -f\n    \n    Without options, each NAME is enabled.\n    \n    On systems with dynamic loading, the shell variable BASH_LOADABLES_PATH\n    defines a search path for the directory containing FILENAMEs that do\n    not contain a slash. It may include \".\" to force a search of the current\n    directory.\n    \n    To use the `test' found in $PATH instead of the shell builtin\n    version, type `enable -n test'.\n    \n    Exit Status:\n    Returns success unless NAME is not a shell builtin or an error occurs.\n",
  "eval": "eval: eval [arg ...]\n    Execute arguments as a shell command.\n    \n    Combine ARGs into a single string, use the result as input to the shell,\n    and execute the resulting commands.\n    \n    Exit Status:\n    Returns exit status of command or success if command is null.\n",
  "exec": "exec: exec [-cl] [-a name] [command [argument ...]] [redirection ...]\n    Replace the shell with the given command.\n    \n    Execute COMMAND, replacing this shell with the specified program.\n    ARGUMENTS become the arguments to COMMAND.  If COMMAND is not specified,\n    any redirections take effect in the current shell.\n    \n    Options:\n      -a name\tpass NAME as the zeroth argument to COMMAND\n      -c\texecute COMMAND with an empty environment\n      -l\tplace a dash in the zeroth argument to COMMAND\n    \n    If the command cannot be executed, a non-interactive shell exits, unless\n    the shell option `execfail' is set.\n    \n    Exit Status:\n    Returns success unless COMMAND is not found or a redirection error occurs.\n",
  "exit": "exit: exit [n]\n    Exit the shell.\n    \n    Exits the shell with a status of N.  If N is omitted, the exit status\n    is that of the last command executed.\n",
  "export": "export: export [-fn] [name[=value] ...] or export -p [-f]\n    Set export attribute for shell variables.\n    \n    Marks each NAME for automatic export to the environment of subsequently\n    executed commands.  If VALUE is supplied, assign VALUE before exporting.\n    \n    Options:\n      -f\trefer to shell functions\n      -n\tremove the export property from each NAME\n      -p\tdisplay a list of all exported variables or functions\n    \n    An argument of `--' disables further option processing.\n    \n    Exit Status:\n    Returns success unless an invalid option is given or NAME is invalid.\n",
  "false": "false: false\n    Return an unsuccessful result.\n    \n    Exit Status:\n    Always fails.\n",
  "fc": "fc: fc [-e ename] [-lnr] [first] [last] or fc -s [pat=rep] [command]\n    Display or execute commands from the history list.\n    \n    fc is used to list or edit and re-execute commands from the history list.\n    FIRST and LAST can be numbers specifying the range, or FIRST can be a\n    string, which means the most recent command beginning with that\n    string.\n    \n    Options:\n      -e ENAME\tselect which editor to use.  Default is FCEDIT, then EDITOR,\n    \t\tthen vi\n      -l \tlist lines instead of editing\n      -n\tomit line numbers when listing\n      -r\treverse the order of the lines (newest listed first)\n    \n    With the `fc -s [pat=rep ...] [command]' format, COMMAND is\n    re-executed after the substitution OLD=NEW is performed.\n    \n    A useful alias to use with this is r='fc -s', so that typing `r cc'\n    runs the last command beginning with `cc' and typing `r' re-executes\n    the last command.\n    \n    The history builtin also operates on the history list.\n    \n    Exit Status:\n    Returns success or status of executed command; non-zero if an error occurs.\n",
  "fg": "fg: fg [job_spec]\n    Move job to the foreground.\n    \n    Place the job identified by JOB_SPEC in the foreground, making it the\n    current job.  If JOB_SPEC is not present, the shell's notion of the\n    current job is used.\n    \n    Exit Status:\n    Status of command placed in foreground, or failure if an error occurs.\n",
  "getopts": "getopts: getopts optstring name [arg ...]\n    Parse option arguments.\n    \n    Getopts is used by shell procedures to parse positional parameters\n    as options.\n    \n    OPTSTRING contains the option letters to be recognized; if a letter\n    is followed by a colon, the option is expected to have an argument,\n    which should be separated from it by white space.\n    \n    Each time it is invoked, getopts will place the next option in the\n    shell variable $name, initializing name if it does not exist, and\n    the index of the next argument to be processed into the shell\n    variable OPTIND.  OPTIND is initialized to 1 each time the shell or\n    a shell script is invoked.  When an option requires an argument,\n    getopts places that argument into the shell variable OPTARG.\n    \n    getopts reports errors in one of two ways.  If the first character\n    of OPTSTRING is a colon, getopts uses silent error reporting.  In\n    this mode, no error messages are printed.  If an invalid option is\n    seen, getopts places the option character found into OPTARG.  If a\n    required argument is not found, getopts places a ':' into NAME and\n    sets OPTARG to the option character found.  If getopts is not in\n    silent mode, and an invalid option is seen, getopts places '?' into\n    NAME and unsets OPTARG.  If a required argument is not found, a '?'\n    is placed in NAME, OPTARG is unset, and a diagnostic message is\n    printed.\n    \n    If the shell variable OPTERR has the value 0, getopts disables the\n    printing of error messages, even if the first character of\n    OPTSTRING is not a colon.  OPTERR has the value 1 by default.\n    \n    Getopts normally parses the positional parameters, but if arguments\n    are supplied as ARG values, they are parsed instead.\n    \n    Exit Status:\n    Returns success if an option is found; fails if the end of options is\n    encountered or an error occurs.\n",
  "hash": "hash: hash [-lr] [-p pathname] [-dt] [name ...]\n    Remember or display program locations.\n    \n    Determine and remember the full pathname of each command NAME.  If\n    no arguments are given, information about remembered commands is displayed.\n    \n    Options:\n      -d\tforget the remembered location of each NAME\n      -l\tdisplay in a format that may be reused as input\n      -p pathname\tuse PATHNAME as the full pathname of NAME\n      -r\tforget all remembered locations\n      -t\tprint the remembered location of each NAME, preceding\n    \t\teach location with the corresponding NAME if multiple\n    \t\tNAMEs are given\n    Arguments:\n      NAME\tEach NAME is searched for in $PATH and added to the list\n    \t\tof remembered commands.\n    \n    Exit Status:\n    Returns success unless NAME is not found or an invalid option is given.\n",
  "help": "help: help [-dms] [pattern ...]\n    Display information about builtin commands.\n    \n    Displays brief summaries of builtin commands.  If PATTERN is\n    specified, gives detailed help on all commands matching PATTERN,\n    otherwise the list of help topics is printed.\n    \n    Options:\n      -d\toutput short description for each topic\n      -m\tdisplay usage in pseudo-manpage format\n      -s\toutput only a short usage synopsis for each topic matching\n    \t\tPATTERN\n    \n    Arguments:\n      PATTERN\tPattern specifying a help topic\n    \n    Exit Status:\n    Returns success unless PATTERN is not found or an invalid option is given.\n",
  "history": "history: history [-c] [-d offset] [n] or history -anrw [filename] or history -ps arg [arg...]\n    Display or manipulate the history list.\n    \n    Display the history list with line numbers, prefixing each modified\n    entry with a `*'.  An argument of N lists only the last N entries.\n    \n    Options:\n      -c\tclear the history list by deleting all of the entries\n      -d offset\tdelete the history entry at position OFFSET. Negative\n    \t\toffsets count back from the end of the history list\n      -d start-end\tdelete the history entries beginning at position START\n    \t\tthrough position END.\n    \n      -a\tappend history lines from this session to the history file\n      -n\tread all history lines not already read from the history file\n    \t\tand append them to the history list\n      -r\tread the history file and append the contents to the history\n    \t\tlist\n      -w\twrite the current history to the history file\n    \n      -p\tperform history expansion on each ARG and display the result\n    \t\twithout storing it in the history list\n      -s\tappend the ARGs to the history list as a single entry\n    \n    If FILENAME is given, it is used as the history file.  Otherwise,\n    if HISTFILE has a value, that is used. If FILENAME is not supplied\n    and HISTFILE is unset or null, the -a, -n, -r, and -w options have\n    no effect and return success.\n    \n    The fc builtin also operates on the history list.\n    \n    If the HISTTIMEFORMAT variable is set and not null, its value is used\n    as a format string for strftime(3) to print the time stamp associated\n    with each displayed history entry.  No time stamps are printed otherwise.\n    \n    Exit Status:\n    Returns success unless an invalid option is given or an error occurs.\n",
  "jobs": "jobs: jobs [-lnprs] [jobspec ...] or jobs -x command [args]\n    Display status of jobs.\n    \n    Lists the active jobs.  JOBSPEC restricts output to that job.\n    Without options, the status of all active jobs is displayed.\n    \n    Options:\n      -l\tlists process IDs in addition to the normal information\n      -n\tlists only processes that have changed status since the last\n    \t\tnotification\n      -p\tlists process IDs only\n      -r\trestrict output to running jobs\n      -s\trestrict output to stopped jobs\n    \n    If -x is supplied, COMMAND is run after all job specifications that\n    appear in ARGS have been replaced with the process ID of that job's\n    process group leader.\n    \n    Exit Status:\n    Returns success unless an invalid option is given or an error occurs.\n    If -x is used, returns the exit status of COMMAND.\n",
  "kill": "kill: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]\n    Send a signal to a job.\n    \n    Send the processes identified by PID or JOBSPEC the signal named by\n    SIGSPEC or SIGNUM.  If neither SIGSPEC nor SIGNUM is present, then\n    SIGTERM is assumed.\n    \n    Options:\n      -s sig\tSIG is a signal name\n      -n sig\tSIG is a signal number\n      -l\tlist the signal names; if arguments follow `-l' they are\n    \t\tassumed to be signal numbers for which names should be listed\n      -L\tsynonym for -l\n    \n    Kill is a shell builtin for two reasons: it allows job IDs to be used\n    instead of process IDs, and allows processes to be killed if the limit\n    on processes that you can create is reached.\n    \n    Exit Status:\n    Returns success unless an invalid option is given or an error occurs.\n",
  "let": "let: let arg [arg ...]\n    Evaluate arithmetic expressions.\n    \n    Evaluate each ARG as an arithmetic expression.  Evaluation is done in\n    fixed-width integers with no check for overflow, though division by 0\n    is trapped and flagged as an error.  The following list of operators is\n    grouped into levels of equal-precedence operators.  The levels are listed\n    in order of decreasing precedence.\n    \n    \tid++, id--\tvariable post-increment, post-decrement\n    \t++id, --id\tvariable pre-increment, pre-decrement\n    \t-, +\t\tunary minus, plus\n    \t!, ~\t\tlogical and bitwise negation\n    \t**\t\texponentiation\n    \t*, /, %\t\tmultiplication, division, remainder\n    \t+, -\t\taddition, subtraction\n    \t<<, >>\t\tleft and right bitwise shifts\n    \t<=, >=, <, >\tcomparison\n    \t==, !=\t\tequality, inequality\n    \t&\t\tbitwise AND\n    \t^\t\tbitwise XOR\n    \t|\t\tbitwise OR\n    \t&&\t\tlogical AND\n    \t||\t\tlogical OR\n    \texpr ? expr : expr\n    \t\t\tconditional operator\n    \t=, *=, /=, %=,\n    \t+=, -=, <<=, >>=,\n    \t&=, ^=, |=\tassignment\n    \n    Shell variables are allowed as operands.  The name of the variable\n    is replaced by its value (coerced to a fixed-width integer) within\n    an expression.  The variable need not have its integer attribute\n    turned on to be used in an expression.\n    \n    Operators are evaluated in order of precedence.  Sub-expressions in\n    parentheses are evaluated first and may override the precedence\n    rules above.\n    \n    Exit Status:\n    If the last ARG evaluates to 0, let returns 1; let returns 0 otherwise.\n",
  "local": "local: local [option] name[=value] ...\n    Define local variables.\n    \n    Create a local variable called NAME, and give it VALUE.  OPTION can\n    be any option accepted by `declare'.\n    \n    If any NAME is \"-\", local saves the set of shell options and restores\n    them when the function returns.\n    \n    Local variables can only be used within a function; they are visible\n    only to the function where they are defined and its children.\n    \n    Exit Status:\n    Returns success unless an invalid option is supplied, a variable\n    assignment error occurs, or the shell is not executing a function.\n",
  "logout": "logout: logout [n]\n    Exit a login shell.\n    \n    Exits a login shell with exit status N.  Returns an error if not executed\n    in a login shell.\n",
  "mapfile": "mapfile: mapfile [-d delim] [-n count] [-O origin] [-s count] [-t] [-u fd] [-C callback] [-c quantum] [array]\n    Read lines from the standard input into an indexed array variable.\n    \n    Read lines from the standard input into the indexed array variable ARRAY, or\n    from file descriptor FD if the -u option is supplied.  The variable MAPFILE\n    is the default ARRAY.\n    \n    Options:\n      -d delim\tUse DELIM to terminate lines, instead of newline\n      -n count\tCopy at most COUNT lines.  If COUNT is 0, all lines are copied\n      -O origin\tBegin assigning to ARRAY at index ORIGIN.  The default index is 0\n      -s count\tDiscard the first COUNT lines read\n      -t\tRemove a trailing DELIM from each line read (default newline)\n      -u fd\tRead lines from file descriptor FD instead of the standard input\n      -C callback\tEvaluate CALLBACK each time QUANTUM lines are read\n      -c quantum\tSpecify the number of lines read between each call to\n    \t\t\tCALLBACK\n    \n    Arguments:\n      ARRAY\tArray variable name to use for file data\n    \n    If -C is supplied without -c, the default quantum is 5000.  When\n    CALLBACK is evaluated, it is supplied the index of the next array\n    element to be assigned and the line to be assigned to that element\n    as additional arguments.\n    \n    If not supplied with an explicit origin, mapfile will clear ARRAY before\n    assigning to it.\n    \n    Exit Status:\n    Returns success unless an invalid option is given or ARRAY is readonly or\n    not an indexed array.\n",
  "popd": "popd: popd [-n] [+N | -N]\n    Remove directories from stack.\n    \n    Removes entries from the directory stack.  With no arguments, removes\n    the top directory from the stack, and changes to the new top directory.\n    \n    Options:\n      -n\tSuppresses the normal change of directory when removing\n    \t\tdirectories from the stack, so only the stack is manipulated.\n    \n    Arguments:\n      +N\tRemoves the Nth entry counting from the left of the list\n    \t\tshown by `dirs', starting with zero.  For example: `popd +0'\n    \t\tremoves the first directory, `popd +1' the second.\n    \n      -N\tRemoves the Nth entry counting from the right of the list\n    \t\tshown by `dirs', starting with zero.  For example: `popd -0'\n    \t\tremoves the last directory, `popd -1' the next to last.\n    \n    The `dirs' builtin displays the directory stack.\n    \n    Exit Status:\n    Returns success unless an invalid argument is supplied or the directory\n    change fails.\n",
  "printf": "printf: printf [-v var] format [arguments]\n    Formats and prints ARGUMENTS under control of the FORMAT.\n    \n    Options:\n      -v var\tassign the output to shell variable VAR rather than\n    \t\tdisplay it on the standard output\n    \n    FORMAT is a character string which contains three types of objects: plain\n    characters, which are simply copied to standard output; character escape\n    sequences, which are converted and copied to the standard output; and\n    format specifications, each of which causes printing of the next successive\n    argument.\n    \n    In addition to the standard format characters csndiouxXeEfFgGaA described\n    in printf(3), printf interprets:\n    \n      %b\texpand backslash escape sequences in the corresponding argument\n      %q\tquote the argument in a way that can be reused as shell input\n      %Q\tlike %q, but apply any precision to the unquoted argument before\n    \t\tquoting\n      %(fmt)T\toutput the date-time string resulting from using FMT as a format\n    \t        string for strftime(3)\n    \n    The format is re-used as necessary to consume all of the arguments.  If\n    there are fewer arguments than the format requires,  extra format\n    specifications behave as if a zero value or null string, as appropriate,\n    had been supplied.\n    \n    Exit Status:\n    Returns success unless an invalid option is given or a write or assignment\n    error occurs.\n",
  "pushd": "pushd: pushd [-n] [+N | -N | dir]\n    Add directories to stack.\n    \n    Adds a directory to the top of the directory stack, or rotates\n    the stack, making the new top of the stack the current working\n    directory.  With no arguments, exchanges the top two directories.\n    \n    Options:\n      -n\tSuppresses the normal change of directory when adding\n    \t\tdirectories to the stack, so only the stack is manipulated.\n    \n    Arguments:\n      +N\tRotates the stack so that the Nth directory (counting\n    \t\tfrom the left of the list shown by `dirs', starting with\n    \t\tzero) is at the top.\n    \n      -N\tRotates the stack so that the Nth directory (counting\n    \t\tfrom the right of the list shown by `dirs', starting with\n    \t\tzero) is at the top.\n    \n      dir\tAdds DIR to the directory stack at the top, making it the\n    \t\tnew current working directory.\n    \n    The `dirs' builtin displays the directory stack.\n    \n    Exit Status:\n    Returns success unless an invalid argument is supplied or the directory\n    change fails.\n",
  "pwd": "pwd: pwd [-LP]\n    Print the name of the current working directory.\n    \n    Options:\n      -L\tprint the value of $PWD if it names the current working\n    \t\tdirectory\n      -P\tprint the physical directory, without any symbolic links\n    \n    By default, `pwd' behaves as if `-L' were specified.\n    \n    Exit Status:\n    Returns 0 unless an invalid option is given or the current directory\n    cannot be read.\n",
  "read": "read: read [-Eers] [-a array] [-d delim] [-i text] [-n nchars] [-N nchars] [-p prompt] [-t timeout] [-u fd] [name ...]\n    Read a line from the standard input and split it into fields.\n    \n    Reads a single line from the standard input, or from file descriptor FD\n    if the -u option is supplied.  The line is split into fields as with word\n    splitting, and the first word is assigned to the first NAME, the second\n    word to the second NAME, and so on, with any leftover words assigned to\n    the last NAME.  Only the characters found in $IFS are recognized as word\n    delimiters. By default, the backslash character escapes delimiter characters\n    and newline.\n    \n    If no NAMEs are supplied, the line read is stored in the REPLY variable.\n    \n    Options:\n      -a array\tassign the words read to sequential indices of the array\n    \t\tvariable ARRAY, starting at zero\n      -d delim\tcontinue until the first character of DELIM is read, rather\n    \t\tthan newline\n      -e\tuse Readline to obtain the line\n      -E\tuse Readline to obtain the line and use the bash default\n    \t\tcompletion instead of Readline's default completion\n      -i text\tuse TEXT as the initial text for Readline\n      -n nchars\treturn after reading NCHARS characters rather than waiting\n    \t\tfor a newline, but honor a delimiter if fewer than\n    \t\tNCHARS characters are read before the delimiter\n      -N nchars\treturn only after reading exactly NCHARS characters, unless\n    \t\tEOF is encountered or read times out, ignoring any\n    \t\tdelimiter\n      -p prompt\toutput the string PROMPT without a trailing newline before\n    \t\tattempting to read\n      -r\tdo not allow backslashes to escape any characters\n      -s\tdo not echo input coming from a terminal\n      -t timeout\ttime out and return failure if a complete line of\n    \t\tinput is not read within TIMEOUT seconds.  The value of the\n    \t\tTMOUT variable is the default timeout.  TIMEOUT may be a\n    \t\tfractional number.  If TIMEOUT is 0, read returns\n    \t\timmediately, without trying to read any data, returning\n    \t\tsuccess only if input is available on the specified\n    \t\tfile descriptor.  The exit status is greater than 128\n    \t\tif the timeout is exceeded\n      -u fd\tread from file descriptor FD instead of the standard input\n    \n    Exit Status:\n    The return code is zero, unless end-of-file is encountered, read times out\n    (in which case it's greater than 128), a variable assignment error occurs,\n    or an invalid file descriptor is supplied as the argument to -u.\n",
  "readarray": "readarray: readarray [-d delim] [-n count] [-O origin] [-s count] [-t] [-u fd] [-C callback] [-c quantum] [array]\n    Read lines from a file into an array variable.\n    \n    A synonym for `mapfile'.\n",
  "readonly": "readonly: readonly [-aAf] [name[=value] ...] or readonly -p\n    Mark shell variables as unchangeable.\n    \n    Mark each NAME as read-only; the values of these NAMEs may not be\n    changed by subsequent assignment.  If VALUE is supplied, assign VALUE\n    before marking as read-only.\n    \n    Options:\n      -a\trefer to indexed array variables\n      -A\trefer to associative array variables\n      -f\trefer to shell functions\n      -p\tdisplay a list of all readonly variables or functions,\n    \t\tdepending on whether or not the -f option is given\n    \n    An argument of `--' disables further option processing.\n    \n    Exit Status:\n    Returns success unless an invalid option is given or NAME is invalid.\n",
  "return": "return: return [n]\n    Return from a shell function.\n    \n    Causes a function or sourced script to exit with the return value\n    specified by N.  If N is omitted, the return status is that of the\n    last command executed within the function or script.\n    \n    Exit Status:\n    Returns N, or failure if the shell is not executing a function or script.\n",
  "set": "set: set [-abefhkmnptuvxBCEHPT] [-o option-name] [--] [-] [arg ...]\n    Set or unset values of shell options and positional parameters.\n    \n    Change the value of shell attributes and positional parameters, or\n    display the names and values of shell variables.\n    \n    Options:\n      -a  Mark variables which are modified or created for export.\n      -b  Notify of job termination immediately.\n      -e  Exit immediately if a command exits with a non-zero status.\n      -f  Disable file name generation (globbing).\n      -h  Remember the location of commands as they are looked up.\n      -k  All assignment arguments are placed in the environment for a\n          command, not just those that precede the command name.\n      -m  Job control is enabled.\n      -n  Read commands but do not execute them.\n      -o option-name\n          Set the variable corresponding to option-name:\n              allexport    same as -a\n              braceexpand  same as -B\n              emacs        use an emacs-style line editing interface\n              errexit      same as -e\n              errtrace     same as -E\n              functrace    same as -T\n              hashall      same as -h\n              histexpand   same as -H\n              history      enable command history\n              ignoreeof    the shell will not exit upon reading EOF\n              interactive-comments\n                           allow comments to appear in interactive commands\n              keyword      same as -k\n              monitor      same as -m\n              noclobber    same as -C\n              noexec       same as -n\n              noglob       same as -f\n              nolog        currently accepted but ignored\n              notify       same as -b\n              nounset      same as -u\n              onecmd       same as -t\n              physical     same as -P\n              pipefail     the return value of a pipeline is the status of\n                           the last command to exit with a non-zero status,\n                           or zero if no command exited with a non-zero status\n              posix        change the behavior of bash where the default\n                           operation differs from the Posix standard to\n                           match the standard\n              privileged   same as -p\n              verbose      same as -v\n              vi           use a vi-style line editing interface\n              xtrace       same as -x\n      -p  Turned on whenever the real and effective user ids do not match.\n          Disables processing of the $ENV file and importing of shell\n          functions.  Turning this option off causes the effective uid and\n          gid to be set to the real uid and gid.\n      -t  Exit after reading and executing one command.\n      -u  Treat unset variables as an error when substituting.\n      -v  Print shell input lines as they are read.\n      -x  Print commands and their arguments as they are executed.\n      -B  the shell will perform brace expansion\n      -C  If set, disallow existing regular files to be overwritten\n          by redirection of output.\n      -E  If set, the ERR trap is inherited by shell functions.\n      -H  Enable ! style history substitution.  This flag is on\n          by default when the shell is interactive.\n      -P  If set, do not resolve symbolic links when executing commands\n          such as cd which change the current directory.\n      -T  If set, the DEBUG and RETURN traps are inherited by shell functions.\n      --  Assign any remaining arguments to the positional parameters.\n          If there are no remaining arguments, the positional parameters\n          are unset.\n      -   Assign any remaining arguments to the positional parameters.\n          The -x and -v options are turned off.\n    \n    If -o is supplied with no option-name, set prints the current shell\n    option settings. If +o is supplied with no option-name, set prints a\n    series of set commands to recreate the current option settings.\n    \n    Using + rather than - causes these flags to be turned off.  The\n    flags can also be used upon invocation of the shell.  The current\n    set of flags may be found in $-.  The remaining n ARGs are positional\n    parameters and are assigned, in order, to $1, $2, .. $n.  If no\n    ARGs are given, all shell variables are printed.\n    \n    Exit Status:\n    Returns success unless an invalid option is given.\n",
  "shift": "shift: shift [n]\n    Shift positional parameters.\n    \n    Rename the positional parameters $N+1,$N+2 ... to $1,$2 ...  If N is\n    not given, it is assumed to be 1.\n    \n    Exit Status:\n    Returns success unless N is negative or greater than $#.\n",
  "shopt": "shopt: shopt [-pqsu] [-o] [optname ...]\n    Set and unset shell options.\n    \n    Change the setting of each shell option OPTNAME.  Without any option\n    arguments, list each supplied OPTNAME, or all shell options if no\n    OPTNAMEs are given, with an indication of whether or not each is set.\n    \n    Options:\n      -o\trestrict OPTNAMEs to those defined for use with `set -o'\n      -p\tprint each shell option with an indication of its status\n      -q\tsuppress output\n      -s\tenable (set) each OPTNAME\n      -u\tdisable (unset) each OPTNAME\n    \n    Exit Status:\n    Returns success if OPTNAME is enabled; fails if an invalid option is\n    given or OPTNAME is disabled.\n",
  "source": "source: source [-p path] filename [arguments]\n    Execute commands from a file in the current shell.\n    \n    Read and execute commands from FILENAME in the current shell. If the\n    -p option is supplied, the PATH argument is treated as a colon-\n    separated list of directories to search for FILENAME. If -p is not\n    supplied, $PATH is searched to find FILENAME. If any ARGUMENTS are\n    supplied, they become the positional parameters when FILENAME is executed.\n    \n    Exit Status:\n    Returns the status of the last command executed in FILENAME; fails if\n    FILENAME cannot be read.\n",
  "suspend": "suspend: suspend [-f]\n    Suspend shell execution.\n    \n    Suspend the execution of this shell until it receives a SIGCONT signal.\n    Unless forced, login shells and shells without job control cannot be\n    suspended.\n    \n    Options:\n      -f\tforce the suspend, even if the shell is a login shell or job\n    \t\tcontrol is not enabled.\n    \n    Exit Status:\n    Returns success unless job control is not enabled or an error occurs.\n",
  "test": "test: test [expr]\n    Evaluate conditional expression.\n    \n    Exits with a status of 0 (true) or 1 (false) depending on\n    the evaluation of EXPR.  Expressions may be unary or binary.  Unary\n    expressions are often used to examine the status of a file.  There\n    are string operators and numeric comparison operators as well.\n    \n    The behavior of test depends on the number of arguments.  Read the\n    bash manual page for the complete specification.\n    \n    File operators:\n    \n      -a FILE        True if file exists.\n      -b FILE        True if file is block special.\n      -c FILE        True if file is character special.\n      -d FILE        True if file is a directory.\n      -e FILE        True if file exists.\n      -f FILE        True if file exists and is a regular file.\n      -g FILE        True if file is set-group-id.\n      -h FILE        True if file is a symbolic link.\n      -L FILE        True if file is a symbolic link.\n      -k FILE        True if file has its `sticky' bit set.\n      -p FILE        True if file is a named pipe.\n      -r FILE        True if file is readable by you.\n      -s FILE        True if file exists and is not empty.\n      -S FILE        True if file is a socket.\n      -t FD          True if FD is opened on a terminal.\n      -u FILE        True if the file is set-user-id.\n      -w FILE        True if the file is writable by you.\n      -x FILE        True if the file is executable by you.\n      -O FILE        True if the file is effectively owned by you.\n      -G FILE        True if the file is effectively owned by your group.\n      -N FILE        True if the file has been modified since it was last read.\n    \n      FILE1 -nt FILE2  True if file1 is newer than file2 (according to\n                       modification date).\n    \n      FILE1 -ot FILE2  True if file1 is older than file2.\n    \n      FILE1 -ef FILE2  True if file1 is a hard link to file2.\n    \n    All file operators except -h and -L are acting on the target of a symbolic\n    link, not on the symlink itself, if FILE is a symbolic link.\n    \n    String operators:\n    \n      -z STRING      True if string is empty.\n    \n      -n STRING\n         STRING      True if string is not empty.\n    \n      STRING1 = STRING2\n                     True if the strings are equal.\n      STRING1 != STRING2\n                     True if the strings are not equal.\n      STRING1 < STRING2\n                     True if STRING1 sorts before STRING2 lexicographically.\n      STRING1 > STRING2\n                     True if STRING1 sorts after STRING2 lexicographically.\n    \n    Other operators:\n    \n      -o OPTION      True if the shell option OPTION is enabled.\n      -v VAR         True if the shell variable VAR is set.\n      -R VAR         True if the shell variable VAR is set and is a name\n                     reference.\n      ! EXPR         True if expr is false.\n      EXPR1 -a EXPR2 True if both expr1 AND expr2 are true.\n      EXPR1 -o EXPR2 True if either expr1 OR expr2 is true.\n    \n      arg1 OP arg2   Arithmetic tests.  OP is one of -eq, -ne,\n                     -lt, -le, -gt, or -ge.\n    \n    Arithmetic binary operators return true if ARG1 is equal, not-equal,\n    less-than, less-than-or-equal, greater-than, or greater-than-or-equal\n    than ARG2.\n    \n    See the bash manual page bash(1) for the handling of parameters (i.e.\n    missing parameters).\n    \n    Exit Status:\n    Returns success if EXPR evaluates to true; fails if EXPR evaluates to\n    false or an invalid argument is given.\n",
  "times": "times: times\n    Display process times.\n    \n    Prints the accumulated user and system times for the shell and all of its\n    child processes.\n    \n    Exit Status:\n    Always succeeds.\n",
  "trap": "trap: trap [-Plp] [[action] signal_spec ...]\n    Trap signals and other events.\n    \n    Defines and activates handlers to be run when the shell receives signals\n    or other conditions.\n    \n    ACTION is a command to be read and executed when the shell receives the\n    signal(s) SIGNAL_SPEC.  If ACTION is absent (and a single SIGNAL_SPEC\n    is supplied) or `-', each specified signal is reset to its original\n    value.  If ACTION is the null string each SIGNAL_SPEC is ignored by the\n    shell and by the commands it invokes.\n    \n    If a SIGNAL_SPEC is EXIT (0) ACTION is executed on exit from the shell.\n    If a SIGNAL_SPEC is DEBUG, ACTION is executed before every simple command\n    and selected other commands. If a SIGNAL_SPEC is RETURN, ACTION is\n    executed each time a shell function or a script run by the . or source\n    builtins finishes executing.  A SIGNAL_SPEC of ERR means to execute ACTION\n    each time a command's failure would cause the shell to exit when the -e\n    option is enabled.\n    \n    If no arguments are supplied, trap prints the list of commands associated\n    with each trapped signal in a form that may be reused as shell input to\n    restore the same signal dispositions.\n    \n    Options:\n      -l\tprint a list of signal names and their corresponding numbers\n      -p\tdisplay the trap commands associated with each SIGNAL_SPEC in a\n    \t\tform that may be reused as shell input; or for all trapped\n    \t\tsignals if no arguments are supplied\n      -P\tdisplay the trap commands associated with each SIGNAL_SPEC. At least\n    \t\tone SIGNAL_SPEC must be supplied. -P and -p cannot be used\n    \t\ttogether.\n    \n    Each SIGNAL_SPEC is either a signal name in <signal.h> or a signal number.\n    Signal names are case insensitive and the SIG prefix is optional.  A\n    signal may be sent to the shell with \"kill -signal $$\".\n    \n    Exit Status:\n    Returns success unless a SIGSPEC is invalid or an invalid option is given.\n",
  "true": "true: true\n    Return a successful result.\n    \n    Exit Status:\n    Always succeeds.\n",
  "type": "type: type [-afptP] name [name ...]\n    Display information about command type.\n    \n    For each NAME, indicate how it would be interpreted if used as a\n    command name.\n    \n    Options:\n      -a\tdisplay all locations containing an executable named NAME;\n    \t\tincludes aliases, builtins, and functions, if and only if\n    \t\tthe `-p' option is not also used\n      -f\tsuppress shell function lookup\n      -P\tforce a PATH search for each NAME, even if it is an alias,\n    \t\tbuiltin, or function, and returns the name of the disk file\n    \t\tthat would be executed\n      -p\treturns either the name of the disk file that would be executed,\n    \t\tor nothing if `type -t NAME' would not return `file'\n      -t\toutput a single word which is one of `alias', `keyword',\n    \t\t`function', `builtin', `file' or `', if NAME is an alias,\n    \t\tshell reserved word, shell function, shell builtin, disk file,\n    \t\tor not found, respectively\n    \n    Arguments:\n      NAME\tCommand name to be interpreted.\n    \n    Exit Status:\n    Returns success if all of the NAMEs are found; fails if any are not found.\n",
  "typeset": "typeset: typeset [-aAfFgiIlnrtux] name[=value] ... or typeset -p [-aAfFilnrtux] [name ...]\n    Set variable values and attributes.\n    \n    A synonym for `declare'.  See `help declare'.\n",
  "ulimit": "ulimit: ulimit [-SHabcdefiklmnpqrstuvxPRT] [limit]\n    Modify shell resource limits.\n    \n    Provides control over the resources available to the shell and processes\n    it creates, on systems that allow such control.\n    \n    Options:\n      -S\tuse the `soft' resource limit\n      -H\tuse the `hard' resource limit\n      -a\tall current limits are reported\n      -b\tthe socket buffer size\n      -c\tthe maximum size of core files created\n      -d\tthe maximum size of a process's data segment\n      -e\tthe maximum scheduling priority (`nice')\n      -f\tthe maximum size of files written by the shell and its children\n      -i\tthe maximum number of pending signals\n      -k\tthe maximum number of kqueues allocated for this process\n      -l\tthe maximum size a process may lock into memory\n      -m\tthe maximum resident set size\n      -n\tthe maximum number of open file descriptors\n      -p\tthe pipe buffer size\n      -q\tthe maximum number of bytes in POSIX message queues\n      -r\tthe maximum real-time scheduling priority\n      -s\tthe maximum stack size\n      -t\tthe maximum amount of cpu time in seconds\n      -u\tthe maximum number of user processes\n      -v\tthe size of virtual memory\n      -x\tthe maximum number of file locks\n      -P\tthe maximum number of pseudoterminals\n      -R\tthe maximum time a real-time process can run before blocking\n      -T\tthe maximum number of threads\n    \n    Not all options are available on all platforms.\n    \n    If LIMIT is given, it is the new value of the specified resource; the\n    special LIMIT values `soft', `hard', and `unlimited' stand for the\n    current soft limit, the current hard limit, and no limit, respectively.\n    Otherwise, the current value of the specified resource is printed.  If\n    no option is given, then -f is assumed.\n    \n    Values are in 1024-byte increments, except for -t, which is in seconds;\n    -p, which is in increments of 512 bytes; -R, which is in microseconds;\n    -b, which is in bytes; and -e, -i, -k, -n, -q, -r, -u, -x, and -P,\n    which accept unscaled values.\n    \n    When in posix mode, values supplied with -c and -f are in 512-byte\n    increments.\n    \n    Exit Status:\n    Returns success unless an invalid option is supplied or an error occurs.\n",
  "umask": "umask: umask [-p] [-S] [mode]\n    Display or set file mode mask.\n    \n    Sets the user file-creation mask to MODE.  If MODE is omitted, prints\n    the current value of the mask.\n    \n    If MODE begins with a digit, it is interpreted as an octal number;\n    otherwise it is a symbolic mode string like that accepted by chmod(1).\n    \n    Options:\n      -p\tif MODE is omitted, output in a form that may be reused as input\n      -S\tmakes the output symbolic; otherwise an octal number is output\n    \n    Exit Status:\n    Returns success unless MODE is invalid or an invalid option is given.\n",
  "unalias": "unalias: unalias [-a] name [name ...]\n    Remove each NAME from the list of defined aliases.\n    \n    Options:\n      -a\tremove all alias definitions\n    \n    Return success unless a NAME is not an existing alias.\n",
  "unset": "unset: unset [-f] [-v] [-n] [name ...]\n    Unset values and attributes of shell variables and functions.\n    \n    For each NAME, remove the corresponding variable or function.\n    \n    Options:\n      -f\ttreat each NAME as a shell function\n      -v\ttreat each NAME as a shell variable\n      -n\ttreat each NAME as a name reference and unset the variable itself\n    \t\trather than the variable it references\n    \n    Without options, unset first tries to unset a variable, and if that fails,\n    tries to unset a function.\n    \n    Some variables cannot be unset; also see `readonly'.\n    \n    Exit Status:\n    Returns success unless an invalid option is given or a NAME is read-only.\n",
  "wait": "wait: wait [-fn] [-p var] [id ...]\n    Wait for job completion and return exit status.\n    \n    Waits for each process identified by an ID, which may be a process ID or a\n    job specification, and reports its termination status.  If ID is not\n    given, waits for all currently active child processes, and the return\n    status is zero.  If ID is a job specification, waits for all processes\n    in that job's pipeline.\n    \n    If the -n option is supplied, waits for a single job from the list of IDs,\n    or, if no IDs are supplied, for the next job to complete and returns its\n    exit status.\n    \n    If the -p option is supplied, the process or job identifier of the job\n    for which the exit status is returned is assigned to the variable VAR\n    named by the option argument. The variable will be unset initially, before\n    any assignment. This is useful only when the -n option is supplied.\n    \n    If the -f option is supplied, and job control is enabled, waits for the\n    specified ID to terminate, instead of waiting for it to change status.\n    \n    Exit Status:\n    Returns the status of the last ID; fails if ID is invalid or an invalid\n    option is given, or if -n is supplied and the shell has no unwaited-for\n    children.\n",
};
const BASH_READLINE_FUNCTIONS = [
  "abort",
  "accept-line",
  "alias-expand-line",
  "arrow-key-prefix",
  "backward-byte",
  "backward-char",
  "backward-delete-char",
  "backward-kill-line",
  "backward-kill-word",
  "backward-word",
  "bash-vi-complete",
  "beginning-of-history",
  "beginning-of-line",
  "bracketed-paste-begin",
  "call-last-kbd-macro",
  "capitalize-word",
  "character-search",
  "character-search-backward",
  "clear-display",
  "clear-screen",
  "complete",
  "complete-command",
  "complete-filename",
  "complete-hostname",
  "complete-into-braces",
  "complete-username",
  "complete-variable",
  "copy-backward-word",
  "copy-forward-word",
  "copy-region-as-kill",
  "dabbrev-expand",
  "delete-char",
  "delete-char-or-list",
  "delete-horizontal-space",
  "digit-argument",
  "display-shell-version",
  "do-lowercase-version",
  "downcase-word",
  "dump-functions",
  "dump-macros",
  "dump-variables",
  "dynamic-complete-history",
  "edit-and-execute-command",
  "emacs-editing-mode",
  "end-kbd-macro",
  "end-of-history",
  "end-of-line",
  "exchange-point-and-mark",
  "execute-named-command",
  "export-completions",
  "fetch-history",
  "forward-backward-delete-char",
  "forward-byte",
  "forward-char",
  "forward-search-history",
  "forward-word",
  "glob-complete-word",
  "glob-expand-word",
  "glob-list-expansions",
  "history-and-alias-expand-line",
  "history-expand-line",
  "history-search-backward",
  "history-search-forward",
  "history-substring-search-backward",
  "history-substring-search-forward",
  "insert-comment",
  "insert-completions",
  "insert-last-argument",
  "kill-line",
  "kill-region",
  "kill-whole-line",
  "kill-word",
  "magic-space",
  "menu-complete",
  "menu-complete-backward",
  "next-history",
  "next-screen-line",
  "non-incremental-forward-search-history",
  "non-incremental-forward-search-history-again",
  "non-incremental-reverse-search-history",
  "non-incremental-reverse-search-history-again",
  "old-menu-complete",
  "operate-and-get-next",
  "overwrite-mode",
  "possible-command-completions",
  "possible-completions",
  "possible-filename-completions",
  "possible-hostname-completions",
  "possible-username-completions",
  "possible-variable-completions",
  "previous-history",
  "previous-screen-line",
  "print-last-kbd-macro",
  "quoted-insert",
  "redraw-current-line",
  "re-read-init-file",
  "reverse-search-history",
  "revert-line",
  "self-insert",
  "set-mark",
  "shell-backward-kill-word",
  "shell-backward-word",
  "shell-expand-line",
  "shell-forward-word",
  "shell-kill-word",
  "shell-transpose-words",
  "skip-csi-sequence",
  "spell-correct-word",
  "start-kbd-macro",
  "tab-insert",
  "tilde-expand",
  "transpose-chars",
  "transpose-words",
  "tty-status",
  "undo",
  "universal-argument",
  "unix-filename-rubout",
  "unix-line-discard",
  "unix-word-rubout",
  "upcase-word",
  "vi-append-eol",
  "vi-append-mode",
  "vi-arg-digit",
  "vi-back-to-indent",
  "vi-backward-bigword",
  "vi-backward-word",
  "vi-bword",
  "vi-bWord",
  "vi-change-case",
  "vi-change-char",
  "vi-change-to",
  "vi-char-search",
  "vi-column",
  "vi-complete",
  "vi-delete",
  "vi-delete-to",
  "vi-edit-and-execute-command",
  "vi-editing-mode",
  "vi-end-bigword",
  "vi-end-word",
  "vi-eof-maybe",
  "vi-eword",
  "vi-eWord",
  "vi-fetch-history",
  "vi-first-print",
  "vi-forward-bigword",
  "vi-forward-word",
  "vi-fword",
  "vi-fWord",
  "vi-goto-mark",
  "vi-insert-beg",
  "vi-insertion-mode",
  "vi-match",
  "vi-movement-mode",
  "vi-next-word",
  "vi-overstrike",
  "vi-overstrike-delete",
  "vi-prev-word",
  "vi-put",
  "vi-redo",
  "vi-replace",
  "vi-rubout",
  "vi-search",
  "vi-search-again",
  "vi-set-mark",
  "vi-subst",
  "vi-tilde-expand",
  "vi-undo",
  "vi-unix-word-rubout",
  "vi-yank-arg",
  "vi-yank-pop",
  "vi-yank-to",
  "yank",
  "yank-last-arg",
  "yank-nth-arg",
  "yank-pop",
];
function formatPrintf([format = '', ...args]) {
  let index = 0;
  const text = format.replace(/\\(?:([0-7]{1,3})|(.))/g, (match, octal, ch) => (octal !== undefined ? String.fromCharCode(parseInt(octal, 8)) : (ESCAPES[ch] ?? match)));
  const pass = () => text.replace(/%([sdq%])/g, (match, spec) => {
    if (spec === '%') return '%';
    const value = args[index++] ?? '';
    if (spec === 'q') return value === '' ? "''" : value.replace(/[^\w@%+=:,./-]/g, '\\$&');
    return spec === 'd' ? String(parseInt(value, 10) || 0) : value;
  });
  let out = '';
  let used;
  do {
    const before = index;
    out += pass();
    used = index > before;
  } while (used && index < args.length);
  return out;
}

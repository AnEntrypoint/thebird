import { heredocDelimiter } from './shell-heredoc.js';
export const splitTop = (src, separators) => {
  const parts = [];
  let op = null;
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === '\\' && quote === '"') i++;
      continue;
    }
    if (c === '\\') i++;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (depth === 0) {
      const separator = separators.find((candidate) => src.startsWith(candidate, i));
      if (separator === undefined) continue;
      parts.push({ op, text: src.slice(start, i) });
      op = separator;
      i += separator.length - 1;
      start = i + 1;
    }
  }
  parts.push({ op, text: src.slice(start) });
  return parts;
};

const headerThenBody = (src, split) => {
  const newline = src.indexOf('\n');
  if (newline < 0 || heredocDelimiter(src.slice(0, newline)) === null) return split(src);
  const body = src.slice(newline);
  const parts = split(src.slice(0, newline));
  if (parts.length === 0) return parts;
  const last = parts[parts.length - 1];
  if (typeof last === 'string') parts[parts.length - 1] = last + body;
  else parts[parts.length - 1] = { ...last, text: last.text + body };
  return parts;
};

export const splitSegments = (src) => headerThenBody(src, (line) => splitTop(line, ['&&', '||', ';']).filter((part) => part.text.trim() !== ''));

export const splitPipes = (line) => headerThenBody(line, (head) => splitTop(head, ['||', '|']).reduce((stages, part) => {
  if (part.op === '||') stages[stages.length - 1] += '||' + part.text;
  else stages.push(part.text);
  return stages;
}, []));

const wordEnd = (src, from) => {
  let quote = null;
  let i = from;
  for (; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (/[\s&|;<>]/.test(c)) break;
  }
  return i;
};

export const takeRedirects = (text) => {
  const targets = {};
  let stripped = '';
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      stripped += c;
      if (c === quote) quote = null;
      else if (c === '\\' && quote === '"') stripped += text[++i] ?? '';
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      stripped += c;
      continue;
    }
    if (c === '\\') {
      stripped += c + (text[++i] ?? '');
      continue;
    }
    if (c !== '>' || stripped.endsWith('=') || stripped.endsWith('-')) {
      stripped += c;
      continue;
    }
    const fd = /(^|\s)\d$/.test(stripped) ? stripped.slice(-1) : '';
    if (fd) stripped = stripped.slice(0, -1);
    const append = text[i + 1] === '>';
    let at = i + (append ? 2 : 1);
    if (text[at] === '&') {
      i = at + 1;
      continue;
    }
    while (text[at] === ' ') at++;
    const end = wordEnd(text, at);
    targets[fd === '2' ? 'stderr' : 'stdout'] = { target: text.slice(at, end), append };
    i = end - 1;
  }
  return { stripped: stripped.trim(), targets };
};

export const needsExpansion = (text) => /["'$*?\\`{~]/.test(text);

export const lookupAnswer = (words, builtins) => {
  const [command, ...rest] = words;
  const name = command === 'which' || command === 'type' ? rest[0] : command === 'command' && rest[0] === '-v' ? rest[1] : undefined;
  if (name === undefined || !builtins.has(name) || rest.length !== (command === 'command' ? 2 : 1)) return null;
  return command === 'type' ? name + ' is a shell builtin\n' : name + '\n';
};

export const backgroundSplit = (line) => {
  const trimmed = line.trimEnd();
  if (trimmed.endsWith('&') && !trimmed.endsWith('&&')) return { foreground: '', background: trimmed.slice(0, -1).trim() };
  return { foreground: line, background: null };
};

import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync, rmdirSync, rmSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const web = (name) => pathToFileURL(join(root, 'web', name)).href;
const parse = await import(web('shell-parse.js'));
const split = await import(web('shell-split.js'));
const sync = await import(web('sync-state.js'));

const BUILTINS = new Set(['git', 'python3', 'feature']);
const texts = (parts) => parts.map((part) => part.text.trim());
const squash = (s) => s.trim().replace(/\s+/g, ' ');
const threw = (fn) => { try { fn(); return null; } catch (err) { return err; } };
const ops = (parts) => parts.map((part) => part.op ?? null);

const nodeDisk = {
  readdir: (dir) => readdirSync(dir, { withFileTypes: true }).map((entry) => ({ name: entry.name, isDirectory: entry.isDirectory() })),
  readBase64: (path) => readFileSync(path).toString('base64'),
  write: (path, base64) => writeFileSync(path, Buffer.from(base64, 'base64')),
  mkdir: (path) => mkdirSync(path, { recursive: true }),
  exists: (path) => existsSync(path),
  unlink: (path) => unlinkSync(path),
  removeDirIfEmpty: (path) => { try { rmdirSync(path); } catch {} },
};
const b64 = (text) => Buffer.from(text).toString('base64');

const valid = ['case x in a) echo;; esac', 'while true; do echo x; done', 'f() { echo hi; }; f', '[[ a == a ]] && echo y', 'for ((i=0;i<2;i++)); do echo $i; done', 'cat <<-EOT\n\tx\n\tEOT\n', 'x=(a b c); echo ${x[1]}', 'if [ 1 -eq 1 ]; then echo y; elif true; then echo z; else echo w; fi', 'a=1 b=2 echo', 'echo $((1+2))'];
const invalid = ['case x in a) echo', 'while true; do echo x', 'f() { echo hi', '[[ a == a', 'echo $((1+2)', 'echo `date', 'echo ${x', 'echo ) ', 'echo $(echo a', 'if true; then echo x; elif'];

export const cases = [
  ['a complete command has no syntax error', () => parse.syntaxText('echo hi') === null],
  ['an if without fi is a syntax error', () => typeof parse.syntaxText('if true; then echo x') === 'string'],
  ['an unclosed double quote is a syntax error', () => typeof parse.syntaxText('echo "open') === 'string'],
  ['a doubled pipe with no stage is a syntax error', () => typeof parse.syntaxText('a | | b') === 'string'],
  ['a complete heredoc is not a syntax error', () => parse.syntaxText('cat <<EOF\nbody\nEOF\n') === null],
  ['a heredoc without its terminator is open', () => parse.tokenize('cat <<EOF\nbody').some((token) => token.warning)],
  ['a finished line leaves no heredoc open', () => !parse.tokenize('echo done').some((token) => token.warning)],
  ['parseScript returns a list for a sequence', () => parse.parseScript('x=1; echo $x') !== undefined],
  ['parseScript throws on an unterminated loop', () => threw(() => parse.parseScript('for i in a b; do echo $i')) !== null],
  ['parseScriptPartial keeps the list before an incomplete tail and reports the error', () => { const partial = parse.parseScriptPartial('echo a\nif'); return partial.error !== null && partial.error !== undefined; }],
  ['COMMAND_TIMEOUT_MS is 900000', () => parse.COMMAND_TIMEOUT_MS === 900000],
  ['splitSegments splits on && || and ; in order', () => JSON.stringify(texts(split.splitSegments('a && b || c; d'))) === JSON.stringify(['a', 'b', 'c', 'd'])],
  ['splitSegments keeps the operator that precedes each segment', () => JSON.stringify(ops(split.splitSegments('a && b || c'))) === JSON.stringify([null, '&&', '||'])],
  ['splitSegments does not split inside quotes', () => texts(split.splitSegments('echo "a && b"')).length === 1],
  ['splitSegments drops empty segments', () => texts(split.splitSegments('a ;; ;')).join('|') === 'a'],
  ['splitPipes splits on a single pipe', () => JSON.stringify(split.splitPipes('a | b | c').map(squash)) === JSON.stringify(['a', 'b', 'c'])],
  ['splitPipes keeps a doubled pipe inside its stage', () => JSON.stringify(split.splitPipes('a | b || c | d').map(squash)) === JSON.stringify(['a', 'b || c', 'd'])],
  ['takeRedirects reads a stdout file', () => { const out = split.takeRedirects('echo hi > out.txt'); return out.targets.stdout?.target === 'out.txt' && out.targets.stdout.append === false && out.stripped.trim() === 'echo hi'; }],
  ['takeRedirects reads an appending stdout file', () => { const out = split.takeRedirects('echo hi >> log.txt'); return out.targets.stdout?.append === true && out.targets.stdout.target === 'log.txt'; }],
  ['takeRedirects reads stderr to /dev/null', () => split.takeRedirects('ls nope 2>/dev/null').targets.stderr?.target === '/dev/null'],
  ['takeRedirects leaves a quoted greater-than alone', () => { const out = split.takeRedirects("echo '>'"); return out.targets.stdout === undefined && out.stripped.includes('>'); }],
  ['needsExpansion sees a variable', () => split.needsExpansion('$HOME') === true],
  ['needsExpansion passes a plain word', () => split.needsExpansion('plain') === false],
  ['which names a page builtin', () => split.lookupAnswer(['which', 'git'], BUILTINS) === 'git\n'],
  ['type reports a page builtin as a shell builtin', () => split.lookupAnswer(['type', 'git'], BUILTINS) === 'git is a shell builtin\n'],
  ['command -v names a page builtin', () => split.lookupAnswer(['command', '-v', 'git'], BUILTINS) === 'git\n'],
  ['which leaves a sandbox command to the sandbox', () => split.lookupAnswer(['which', 'ls'], BUILTINS) === null],
  ['a trailing single ampersand runs the whole line in the background', () => JSON.stringify(split.backgroundSplit('echo a; sleep 1 &')) === JSON.stringify({ foreground: '', background: 'echo a; sleep 1' })],
  ['a line without an ampersand has no background part', () => JSON.stringify(split.backgroundSplit('echo a && echo b')) === JSON.stringify({ foreground: 'echo a && echo b', background: null })],
  ['a trailing double ampersand is not a background job', () => split.backgroundSplit('a && b &&').background === null],
  ['a trailing ampersand after spaces still backgrounds', () => split.backgroundSplit('sleep 2 &   ').background === 'sleep 2'],
  ['splitSegments keeps a quoted && inside one segment', () => texts(split.splitSegments('echo "a && b" && c')).join('|') === 'echo "a && b"|c'],
  ['splitSegments keeps a single-quoted && inside one segment', () => texts(split.splitSegments("echo 'a && b' && c")).join('|') === "echo 'a && b'|c"],
  ['splitSegments honours a backslash-escaped quote inside double quotes', () => texts(split.splitSegments('echo "x\\" && y" && z')).join('|') === 'echo "x\\" && y"|z'],
  ['takeRedirects ignores a > inside double quotes and takes the real one', () => { const out = split.takeRedirects('echo "a > b" > out'); return out.targets.stdout?.target === 'out' && out.stripped.trim() === 'echo "a > b"'; }],
  ['takeRedirects ignores a > inside single quotes and takes the real one', () => { const out = split.takeRedirects("echo 'a > b' > out"); return out.targets.stdout?.target === 'out' && out.stripped.trim() === "echo 'a > b'"; }],
  ['takeRedirects reads a redirect with no space before the target', () => split.takeRedirects('echo a>b').targets.stdout?.target === 'b'],
  ['takeRedirects reads stderr to a file', () => split.takeRedirects('ls x 2> err').targets.stderr?.target === 'err'],
  ...valid.map((src) => [`the parser accepts ${JSON.stringify(src)}`, () => parse.syntaxText(src) === null]),
  ...invalid.map((src) => [`the parser rejects ${JSON.stringify(src)}`, () => typeof parse.syntaxText(src) === 'string']),
  ['a quoted backslash-escaped quote is one word, not an open string', () => !parse.tokenize('echo "a\\"b"').some((token) => token.warning)],
  ['a file deleted outside the line does not fail the next line', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'sync-witness-'));
    try {
      writeFileSync(join(scratch, 'gone.txt'), 'g');
      writeFileSync(join(scratch, 'kept.txt'), 'k');
      const known = sync.walkTree(nodeDisk, scratch);
      unlinkSync(join(scratch, 'gone.txt'));
      sync.reconcile(nodeDisk, scratch, known, { files: { 'new.txt': b64('n') }, all: ['kept.txt', 'new.txt'] });
      return JSON.stringify(readdirSync(scratch).sort()) === JSON.stringify(['kept.txt', 'new.txt']);
    } finally { rmSync(scratch, { recursive: true, force: true }); }
  }],
  ['a reply that carries only changed files deletes no unchanged file', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'sync-witness-'));
    try {
      writeFileSync(join(scratch, 'kept.txt'), 'k');
      writeFileSync(join(scratch, 'new.txt'), 'n');
      const known = sync.walkTree(nodeDisk, scratch);
      const after = sync.reconcile(nodeDisk, scratch, known, { files: {}, all: ['kept.txt', 'new.txt'] });
      return Object.keys(after).length === 2 && existsSync(join(scratch, 'kept.txt'));
    } finally { rmSync(scratch, { recursive: true, force: true }); }
  }],
  ['a file moved outside the line is not unlinked twice', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'sync-witness-'));
    try {
      writeFileSync(join(scratch, 'kept.txt'), 'k');
      writeFileSync(join(scratch, 'old.txt'), 'o');
      const known = sync.walkTree(nodeDisk, scratch);
      renameSync(join(scratch, 'old.txt'), join(scratch, 'moved.txt'));
      sync.reconcile(nodeDisk, scratch, known, { files: {}, all: ['kept.txt'] });
      return JSON.stringify(readdirSync(scratch).sort()) === JSON.stringify(['kept.txt', 'moved.txt']);
    } finally { rmSync(scratch, { recursive: true, force: true }); }
  }],
  ["takeRedirects reads a stderr target, then a stdout target after it", () => { const out = split.takeRedirects('a 2> b >c'); return out.stripped.trim() === 'a' && out.targets.stderr?.target === 'b' && out.targets.stdout?.target === 'c'; }],
  ["a backquote holding an operator is one substitution, and the line parses", () => parse.syntaxText("`&&`>echo  done") === null],
  ["an unterminated double quote inside $( is an unexpected EOF", () => String(parse.syntaxText(";;$(% \"*")).includes("unexpected EOF while looking for matching `\"'")],
  ["$?(( is a syntax error near the open paren", () => String(parse.syntaxText("$?((")).includes("unexpected token `('")],
  ["a leading ampersand before a redirect is a syntax error near the ampersand", () => String(parse.syntaxText("&2>echo 2>^$${x~")).includes("unexpected token `&'")],
  ["a newline inside double quotes is kept in the word", () => JSON.stringify(parse.parseScript("echo \"a\nb\"")).includes("\"s\":\"a\\nb\"")],
  ["a one-character word tokenizes as one token", () => { const tokens = parse.tokenize("1"); return tokens.length === 1 && tokens[0].text === '1'; }],
  ["an unterminated command substitution at the end is an EOF error", () => { try { parse.parseScript("echo $(a"); return false; } catch (err) { return err.eof === true; } }],
  ["an unterminated double quote at the end is an EOF error, so the REPL reads on", () => { try { parse.parseScript("echo \"a"); return false; } catch (err) { return err.eof === true; } }],
  ["an unterminated backquote and parameter expansion at the end are EOF errors", () => ["echo `a", "echo ${x"].every((src) => { try { parse.parseScript(src); return false; } catch (err) { return err.eof === true; } })],
  ["an unterminated arithmetic expansion inside double quotes is an unexpected EOF", () => String(parse.syntaxText("$((\"\\\"\"\"\\\"\"")).includes("unexpected EOF while looking for matching `)'")],
];

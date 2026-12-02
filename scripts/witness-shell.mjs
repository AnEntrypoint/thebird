import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const Buffer = globalThis.Buffer;
const web = (name) => pathToFileURL(join(root, 'web', name)).href;
const parse = await import(web('shell-parse.js'));
const split = await import(web('shell-split.js'));

let passes = 0;
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || !detail ? '' : ' — ' + detail}`);
  if (ok) passes++;
  else failures++;
};
const threw = (fn) => { try { fn(); return null; } catch (err) { return err; } };

const BUILTINS = new Set(['git', 'python3', 'feature']);
const texts = (parts) => parts.map((part) => part.text.trim());
const squash = (s) => s.trim().replace(/\s+/g, ' ');

check('a complete command has no syntax error', parse.syntaxText('echo hi') === null, String(parse.syntaxText('echo hi')));
check('an if without fi is a syntax error', typeof parse.syntaxText('if true; then echo x') === 'string');
check('an unclosed double quote is a syntax error', typeof parse.syntaxText('echo "open') === 'string');
check('a doubled pipe with no stage is a syntax error', typeof parse.syntaxText('a | | b') === 'string');
check('a complete heredoc is not a syntax error', parse.syntaxText('cat <<EOF\nbody\nEOF\n') === null);
check('a heredoc without its terminator is open', parse.tokenize('cat <<EOF\nbody').some((token) => token.warning));
check('a finished line leaves no heredoc open', !parse.tokenize('echo done').some((token) => token.warning));
check('parseScript returns a list for a sequence', parse.parseScript('x=1; echo $x') !== undefined);
check('parseScript throws on an unterminated loop', threw(() => parse.parseScript('for i in a b; do echo $i')) !== null);
check('parseScriptPartial keeps the list before an incomplete tail and reports the error', (() => {
  const partial = parse.parseScriptPartial('echo a\nif');
  return partial.error !== null && partial.error !== undefined;
})());
check('COMMAND_TIMEOUT_MS is 900000', parse.COMMAND_TIMEOUT_MS === 900000, String(parse.COMMAND_TIMEOUT_MS));

check('splitSegments splits on && || and ; in order', JSON.stringify(texts(split.splitSegments('a && b || c; d'))) === JSON.stringify(['a', 'b', 'c', 'd']), JSON.stringify(texts(split.splitSegments('a && b || c; d'))));
check('splitSegments keeps the operator that precedes each segment', JSON.stringify(split.splitSegments('a && b || c').map((part) => part.op ?? null)) === JSON.stringify([null, '&&', '||']), JSON.stringify(split.splitSegments('a && b || c').map((part) => part.op ?? null)));
check('splitSegments does not split inside quotes', texts(split.splitSegments('echo "a && b"')).length === 1);
check('splitSegments drops empty segments', texts(split.splitSegments('a ;; ;')).join('|') === 'a', JSON.stringify(texts(split.splitSegments('a ;; ;'))));
check('splitPipes splits on a single pipe', JSON.stringify(split.splitPipes('a | b | c').map(squash)) === JSON.stringify(['a', 'b', 'c']), JSON.stringify(split.splitPipes('a | b | c').map(squash)));
check('splitPipes keeps a doubled pipe inside its stage', JSON.stringify(split.splitPipes('a | b || c | d').map(squash)) === JSON.stringify(['a', 'b || c', 'd']), JSON.stringify(split.splitPipes('a | b || c | d').map(squash)));
check('takeRedirects reads a stdout file', (() => { const out = split.takeRedirects('echo hi > out.txt'); return out.targets.stdout?.target === 'out.txt' && out.targets.stdout.append === false && out.stripped.trim() === 'echo hi'; })());
check('takeRedirects reads an appending stdout file', (() => { const out = split.takeRedirects('echo hi >> log.txt'); return out.targets.stdout?.append === true && out.targets.stdout.target === 'log.txt'; })());
check('takeRedirects reads stderr to /dev/null', split.takeRedirects('ls nope 2>/dev/null').targets.stderr?.target === '/dev/null');
check('takeRedirects leaves a quoted greater-than alone', (() => { const out = split.takeRedirects("echo '>'"); return out.targets.stdout === undefined && out.stripped.includes('>'); })());
check('needsExpansion sees a variable', split.needsExpansion('$HOME') === true);
check('needsExpansion passes a plain word', split.needsExpansion('plain') === false);
check('which names a page builtin', split.lookupAnswer(['which', 'git'], BUILTINS) === 'git\n');
check('type reports a page builtin as a shell builtin', split.lookupAnswer(['type', 'git'], BUILTINS) === 'git is a shell builtin\n');
check('command -v names a page builtin', split.lookupAnswer(['command', '-v', 'git'], BUILTINS) === 'git\n');
check('which leaves a sandbox command to the sandbox', split.lookupAnswer(['which', 'ls'], BUILTINS) === null);

check('a trailing single ampersand runs the whole line in the background', JSON.stringify(split.backgroundSplit('echo a; sleep 1 &')) === JSON.stringify({ foreground: '', background: 'echo a; sleep 1' }), JSON.stringify(split.backgroundSplit('echo a; sleep 1 &')));
check('a line without an ampersand has no background part', JSON.stringify(split.backgroundSplit('echo a && echo b')) === JSON.stringify({ foreground: 'echo a && echo b', background: null }));
check('a trailing double ampersand is not a background job', split.backgroundSplit('a && b &&').background === null);
check('a trailing ampersand after spaces still backgrounds', split.backgroundSplit('sleep 2 &   ').background === 'sleep 2');


check('splitSegments keeps a quoted && inside one segment', texts(split.splitSegments('echo "a && b" && c')).join('|') === 'echo "a && b"|c', JSON.stringify(texts(split.splitSegments('echo "a && b" && c'))));
check('splitSegments keeps a single-quoted && inside one segment', texts(split.splitSegments("echo 'a && b' && c")).join('|') === "echo 'a && b'|c", JSON.stringify(texts(split.splitSegments("echo 'a && b' && c"))));
check('splitSegments honours a backslash-escaped quote inside double quotes', texts(split.splitSegments('echo "x\\" && y" && z')).join('|') === 'echo "x\\" && y"|z', JSON.stringify(texts(split.splitSegments('echo "x\\" && y" && z'))));
check('takeRedirects ignores a > inside double quotes and takes the real one', (() => { const out = split.takeRedirects('echo "a > b" > out'); return out.targets.stdout?.target === 'out' && out.stripped.trim() === 'echo "a > b"'; })());
check('takeRedirects ignores a > inside single quotes and takes the real one', (() => { const out = split.takeRedirects("echo 'a > b' > out"); return out.targets.stdout?.target === 'out' && out.stripped.trim() === "echo 'a > b'"; })());
check('takeRedirects reads a redirect with no space before the target', split.takeRedirects('echo a>b').targets.stdout?.target === 'b');
check('takeRedirects reads stderr to a file', split.takeRedirects('ls x 2> err').targets.stderr?.target === 'err');

const valid = ['case x in a) echo;; esac', 'while true; do echo x; done', 'f() { echo hi; }; f', '[[ a == a ]] && echo y', 'for ((i=0;i<2;i++)); do echo $i; done', 'cat <<-EOT\n\tx\n\tEOT\n', 'x=(a b c); echo ${x[1]}', 'if [ 1 -eq 1 ]; then echo y; elif true; then echo z; else echo w; fi', 'a=1 b=2 echo', 'echo $((1+2))'];
const invalid = ['case x in a) echo', 'while true; do echo x', 'f() { echo hi', '[[ a == a', 'echo $((1+2)', 'echo `date', 'echo ${x', 'echo ) ', 'echo $(echo a', 'if true; then echo x; elif'];
for (const src of valid) check('the parser accepts ' + JSON.stringify(src), parse.syntaxText(src) === null, String(parse.syntaxText(src)));
for (const src of invalid) check('the parser rejects ' + JSON.stringify(src), typeof parse.syntaxText(src) === 'string');
check('a quoted backslash-escaped quote is one word, not an open string', !parse.tokenize('echo "a\\"b"').some((token) => token.warning));

const fsNode = await import('node:fs');
const osNode = await import('node:os');
const pathNode = await import('node:path');
const sync = await import(web('sync-state.js'));
const nodeDisk = {
  readdir: (dir) => fsNode.readdirSync(dir, { withFileTypes: true }).map((entry) => ({ name: entry.name, isDirectory: entry.isDirectory() })),
  readBase64: (path) => fsNode.readFileSync(path).toString('base64'),
  write: (path, base64) => fsNode.writeFileSync(path, Buffer.from(base64, 'base64')),
  mkdir: (path) => fsNode.mkdirSync(path, { recursive: true }),
  exists: (path) => fsNode.existsSync(path),
  unlink: (path) => fsNode.unlinkSync(path),
  removeDirIfEmpty: (path) => { try { fsNode.rmdirSync(path); } catch {} },
};
const scratch = fsNode.mkdtempSync(pathNode.join(osNode.tmpdir(), 'sync-witness-'));
const b64 = (text) => Buffer.from(text).toString('base64');
const onDiskNames = (dir) => fsNode.readdirSync(dir).sort();
const reconciledOk = (fn) => { try { return fn(); } catch (err) { return 'threw: ' + err.message; } };

fsNode.writeFileSync(pathNode.join(scratch, 'gone.txt'), 'g');
fsNode.writeFileSync(pathNode.join(scratch, 'kept.txt'), 'k');
const before130 = sync.walkTree(nodeDisk, scratch);
fsNode.unlinkSync(pathNode.join(scratch, 'gone.txt'));
const afterOutside = reconciledOk(() => sync.reconcile(nodeDisk, scratch, before130, { files: { 'new.txt': b64('n') }, all: ['kept.txt', 'new.txt'] }));
check('a file deleted outside the line does not fail the next line', typeof afterOutside === 'object', String(afterOutside));
check('the next line keeps unchanged files and writes its new one', JSON.stringify(onDiskNames(scratch)) === JSON.stringify(['kept.txt', 'new.txt']), JSON.stringify(onDiskNames(scratch)));

const unchanged = sync.reconcile(nodeDisk, scratch, afterOutside, { files: {}, all: ['kept.txt', 'new.txt'] });
check('a reply that carries only changed files deletes no unchanged file', JSON.stringify(onDiskNames(scratch)) === JSON.stringify(['kept.txt', 'new.txt']) && Object.keys(unchanged).length === 2, JSON.stringify(onDiskNames(scratch)));

fsNode.renameSync(pathNode.join(scratch, 'new.txt'), pathNode.join(scratch, 'moved.txt'));
const afterMove = reconciledOk(() => sync.reconcile(nodeDisk, scratch, unchanged, { files: {}, all: ['kept.txt'] }));
check('a file moved outside the line is not unlinked twice', typeof afterMove === 'object' && JSON.stringify(onDiskNames(scratch)) === JSON.stringify(['kept.txt', 'moved.txt']), JSON.stringify(onDiskNames(scratch)));

fsNode.rmSync(scratch, { recursive: true, force: true });

console.log(`RESULT pass=${passes} fail=${failures}`);
process.exit(failures === 0 ? 0 : 1);

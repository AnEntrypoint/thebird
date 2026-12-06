import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitTop, splitSegments, splitPipes, takeRedirects, lookupAnswer, backgroundSplit, needsExpansion } from '../web/shell-split.js';

const BACKSLASH = String.fromCharCode(92);

test('an escaped separator is not a separator, and a quoted one is not either', () => {
  assert.equal(('a' + BACKSLASH + ';b').length, 4);
  assert.deepEqual(splitTop('a' + BACKSLASH + ';b', [';']), [{ op: null, text: 'a' + BACKSLASH + ';b' }]);
  assert.deepEqual(splitTop("'a;b';c", [';']), [{ op: null, text: "'a;b'" }, { op: ';', text: 'c' }]);
  assert.deepEqual(splitTop('"a' + BACKSLASH + '"b";c', [';']), [{ op: null, text: '"a' + BACKSLASH + '"b"' }, { op: ';', text: 'c' }]);
});

test('parentheses hold their separators until they close', () => {
  assert.deepEqual(splitTop('(a;b);c', [';']), [{ op: null, text: '(a;b)' }, { op: ';', text: 'c' }]);
  assert.deepEqual(splitTop('(a);b;c', [';']), [{ op: null, text: '(a)' }, { op: ';', text: 'b' }, { op: ';', text: 'c' }]);
});

test('a heredoc body stays with its header and is not split', () => {
  assert.deepEqual(splitSegments('cat << EOF\na;b'), [{ op: null, text: 'cat << EOF\na;b' }]);
  assert.deepEqual(splitSegments('cat << EOF;echo x\nbody'), [{ op: null, text: 'cat << EOF' }, { op: ';', text: 'echo x\nbody' }]);
  assert.deepEqual(splitPipes('cat << EOF\nhello'), ['cat << EOF\nhello']);
  assert.deepEqual(splitPipes('cat << EOF\na|b'), ['cat << EOF\na|b']);
});

test('a line without a heredoc header splits its body like any other line', () => {
  assert.deepEqual(splitSegments('echo a\nb;c'), [{ op: null, text: 'echo a\nb' }, { op: ';', text: 'c' }]);
});

test('a quoted word keeps its quotes and spaces as a redirect target', () => {
  assert.deepEqual(takeRedirects('echo "a b" > f').targets, { stdout: { target: 'f', append: false } });
  assert.equal(takeRedirects('echo "a b" > f').stripped, 'echo "a b"');
  assert.equal(takeRedirects("echo 'a b' > f").stripped, "echo 'a b'");
  assert.equal(takeRedirects('echo "a' + BACKSLASH + '"b" > f').stripped, 'echo "a' + BACKSLASH + '"b"');
});

test('an escaped angle bracket and an arrow inside a word are not redirects', () => {
  assert.equal(takeRedirects('echo a' + BACKSLASH + '>b > f').stripped, 'echo a' + BACKSLASH + '>b');
  assert.deepEqual(takeRedirects('a=>b'), { stripped: 'a=>b', targets: {} });
  assert.deepEqual(takeRedirects('a->b'), { stripped: 'a->b', targets: {} });
});

test('append, a descriptor and a duplicate are read as the redirect they are', () => {
  assert.deepEqual(takeRedirects('echo x >> f').targets, { stdout: { target: 'f', append: true } });
  assert.deepEqual(takeRedirects('cmd 2> err').targets, { stderr: { target: 'err', append: false } });
  assert.deepEqual(takeRedirects('cmd 2>&1 > f').targets, { stdout: { target: 'f', append: false } });
  assert.equal(takeRedirects('echo x >').targets.stdout.target, '');
});

test('which, command -v and type answer for a builtin and only for one name', () => {
  const builtins = new Set(['git']);
  assert.equal(lookupAnswer(['which', 'git'], builtins), 'git\n');
  assert.equal(lookupAnswer(['command', '-v', 'git'], builtins), 'git\n');
  assert.equal(lookupAnswer(['type', 'git'], builtins), 'git is a shell builtin\n');
  assert.equal(lookupAnswer(['which', 'nope'], builtins), null);
});

test('a trailing ampersand backgrounds the line and a double ampersand does not', () => {
  assert.deepEqual(backgroundSplit('sleep 3 &'), { foreground: '', background: 'sleep 3' });
  assert.deepEqual(backgroundSplit('a && b'), { foreground: 'a && b', background: null });
});

test('a double quote, a dollar, a glob or a backtick needs expansion', () => {
  assert.equal(needsExpansion('a"b'), true);
  assert.equal(needsExpansion('a`b`'), true);
  assert.equal(needsExpansion('plain'), false);
});

test('a separator inside double quotes is not a separator', () => {
  assert.deepEqual(splitTop('"a;b";c', [';']), [{ op: null, text: '"a;b"' }, { op: ';', text: 'c' }]);
});

test('and and or split a line and keep their operator', () => {
  assert.deepEqual(splitSegments('a && b'), [{ op: null, text: 'a ' }, { op: '&&', text: ' b' }]);
  assert.deepEqual(splitSegments('a || b'), [{ op: null, text: 'a ' }, { op: '||', text: ' b' }]);
});

test('a pipe line joins its or-branches and splits at the pipes', () => {
  assert.deepEqual(splitPipes('a || b | c'), ['a || b ', ' c']);
});

test('a quoted redirect target keeps its quotes and spaces', () => {
  assert.deepEqual(takeRedirects('echo x > "a b"'), { stripped: 'echo x', targets: { stdout: { target: '"a b"', append: false } } });
});

test('a greater-than sign inside quotes is text, not a redirect', () => {
  assert.deepEqual(takeRedirects('echo "a > b" > f'), { stripped: 'echo "a > b"', targets: { stdout: { target: 'f', append: false } } });
  assert.deepEqual(takeRedirects("echo 'a > b' > f"), { stripped: "echo 'a > b'", targets: { stdout: { target: 'f', append: false } } });
});

test('a duplicated descriptor leaves no residue in the line', () => {
  assert.equal(takeRedirects('cmd 2>&1 > f').stripped, 'cmd');
});

test('the text after a redirect target stays in the line', () => {
  assert.equal(takeRedirects('echo x > f g').stripped, 'echo x  g');
});

test('command with a flag other than -v answers nothing', () => {
  assert.equal(lookupAnswer(['command', '-x', 'git'], new Set(['git'])), null);
});

test('a trailing double ampersand is a foreground line', () => {
  assert.deepEqual(backgroundSplit('a &&'), { foreground: 'a &&', background: null });
});

test('a run of three greater-than signs leaves the last one as the redirect', () => {
  assert.deepEqual(takeRedirects('a >>> f').targets, { stdout: { target: 'f', append: false } });
});

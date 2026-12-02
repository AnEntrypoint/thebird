import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitSegments, splitPipes, takeRedirects, needsExpansion, lookupAnswer } from '../web/shell-split.js';

const texts = (src) => splitSegments(src).map((part) => [part.op, part.text.trim()]);

test('segments split at top level only', () => {
  assert.deepEqual(texts('cd /a && npm init -y; echo "x;y" || false'), [[null, 'cd /a'], ['&&', 'npm init -y'], [';', 'echo "x;y"'], ['||', 'false']]);
  assert.deepEqual(texts("node -e 'a && b'"), [[null, "node -e 'a && b'"]]);
  assert.deepEqual(texts('(a; b) && c'), [[null, '(a; b)'], ['&&', 'c']]);
});

test('pipes split outside quotes, keeping ||', () => {
  assert.deepEqual(splitPipes('git log | head -1').map((s) => s.trim()), ['git log', 'head -1']);
  assert.deepEqual(splitPipes('node -e "a|b"'), ['node -e "a|b"']);
});

test('redirects are taken outside quotes only', () => {
  assert.deepEqual(takeRedirects('npm init -y >/dev/null'), { stripped: 'npm init -y', targets: { stdout: { target: '/dev/null', append: false } } });
  assert.deepEqual(takeRedirects('npm i x >> log 2>/dev/null').targets, { stdout: { target: 'log', append: true }, stderr: { target: '/dev/null', append: false } });
  assert.equal(takeRedirects('node -e "a > b"').stripped, 'node -e "a > b"');
  assert.equal(takeRedirects('node -e (q)=>q').stripped, 'node -e (q)=>q');
  assert.equal(takeRedirects('curl x 2>&1').stripped, 'curl x');
});

test('expansion is needed for quotes, variables and globs', () => {
  assert.equal(needsExpansion('install express'), false);
  assert.equal(needsExpansion("pkg set a='b c'"), true);
  assert.equal(needsExpansion('x $HOME'), true);
});

test('builtin lookups are answered in the page', () => {
  const builtins = new Set(['qjs', 'npm']);
  assert.equal(lookupAnswer(['which', 'qjs'], builtins), 'qjs\n');
  assert.equal(lookupAnswer(['command', '-v', 'npm'], builtins), 'npm\n');
  assert.equal(lookupAnswer(['type', 'npm'], builtins), 'npm is a shell builtin\n');
  assert.equal(lookupAnswer(['which', 'ls'], builtins), null);
});

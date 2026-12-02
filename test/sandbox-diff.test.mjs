import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'web', 'sandbox-diff.cjs');

const run = (a, b) => {
  const dir = mkdtempSync(join(tmpdir(), 'sandbox-diff-'));
  try {
    writeFileSync(join(dir, 'a'), a);
    writeFileSync(join(dir, 'b'), b);
    return spawnSync(process.execPath, [tool, join(dir, 'a'), join(dir, 'b')], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test('a changed line prints the c form with the old and new lines', () => {
  const result = run('a\nb\n', 'a\nc\n');
  assert.equal(result.stdout, '2c2\n< b\n---\n> c\n');
  assert.equal(result.status, 1);
});

test('added and deleted lines print the a and d forms', () => {
  assert.equal(run('a\n', 'a\nb\n').stdout, '1a2\n> b\n');
  assert.equal(run('a\nb\n', 'a\n').stdout, '2d1\n< b\n');
});

test('identical files print nothing and exit 0', () => {
  const result = run('x\ny\n', 'x\ny\n');
  assert.equal(result.stdout, '');
  assert.equal(result.status, 0);
});

test('a file without a trailing newline still compares by line', () => {
  assert.equal(run('a\nb', 'a\nb\n').status, 0);
});

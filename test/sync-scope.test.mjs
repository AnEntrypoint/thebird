import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scopedTree } from '../web/sync-state.js';

const fakeDisk = (tree) => {
  const dirAt = (path) => {
    let node = tree;
    for (const part of path.split('/').filter(Boolean).slice(1)) node = node[part];
    return node;
  };
  return {
    readdir: (dir) => Object.entries(dirAt(dir)).map(([name, value]) => ({ name, isDirectory: typeof value === 'object' })),
    readBase64: (path) => {
      const parts = path.split('/').filter(Boolean);
      const name = parts.pop();
      let node = tree;
      for (const part of parts.slice(1)) node = node[part];
      return Buffer.from(node[name]).toString('base64');
    },
  };
};

test('the scoped sync skips node_modules, .thebird and .git at any depth', () => {
  const disk = fakeDisk({ 'index.html': 'home', app: { 'a.js': 'a', node_modules: { big: { 'x.js': 'y' } } }, '.thebird': { runtime: { 'npm.js': 'npm' } }, '.git': { HEAD: 'ref' } });
  const out = scopedTree(disk, '/workspace', { skip: ['node_modules', '.thebird', '.git'] });
  assert.deepEqual(Object.keys(out).sort(), ['app/', 'app/a.js', 'index.html']);
});

test('the scoped sync stops with a named error past its file limit', () => {
  const disk = fakeDisk({ 'a.txt': 'a', 'b.txt': 'b', 'c.txt': 'c' });
  assert.throws(() => scopedTree(disk, '/workspace', { maxFiles: 2 }), /workspace sync limit: more than 2 files/);
});

test('the scoped sync stops with a named error past its byte limit', () => {
  const disk = fakeDisk({ 'big.txt': 'x'.repeat(4096) });
  assert.throws(() => scopedTree(disk, '/workspace', { maxBytes: 1024 }), /workspace sync limit: more than 1024 bytes/);
});

test('the scoped sync refuses a root outside /workspace instead of walking the page disk', () => {
  const disk = fakeDisk({ 'a.txt': 'a' });
  assert.throws(() => scopedTree(disk, '/', {}), /workspace sync refuses \//);
});

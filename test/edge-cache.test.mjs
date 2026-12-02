import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readDecoded, writeDecoded, digestHex, keyUrl } from '../web/edge-cache.js';

const memoryCache = () => {
  const store = new Map();
  return {
    match: async (key) => { if (!/^https?:/.test(key)) throw new TypeError("Request scheme '" + key.split(':')[0] + "' is unsupported"); return store.has(key) ? new Response(store.get(key)) : undefined; },
    put: async (key, response) => { if (!/^https?:/.test(key)) throw new TypeError("Request scheme '" + key.split(':')[0] + "' is unsupported"); store.set(key, new Uint8Array(await response.arrayBuffer())); },
  };
};
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

test('a decoded blob round-trips through the cache when its digest matches the pin', async () => {
  const cache = memoryCache();
  const bytes = new TextEncoder().encode('engine bytes');
  await writeDecoded(cache, 'k', bytes);
  assert.deepEqual(await readDecoded(cache, 'k', sha(bytes)), bytes);
});

test('a cached blob whose digest does not match the pin is refused', async () => {
  const cache = memoryCache();
  await writeDecoded(cache, 'k', new TextEncoder().encode('tampered'));
  assert.equal(await readDecoded(cache, 'k', sha(new TextEncoder().encode('expected'))), null);
});

test('no cache means no hit and no error', async () => {
  assert.equal(await readDecoded(null, 'k', 'x'), null);
  assert.equal(await digestHex(new Uint8Array([1])) === undefined, false);
});

test('cache keys are same-origin http URLs, which Cache Storage accepts', () => {
  assert.match(keyUrl('decoded:abc'), /^https?:\/\//);
});

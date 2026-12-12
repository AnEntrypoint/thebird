import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ensureCraftWeb } from '../web/craft-web-loader.js';

const sampleZip = new Uint8Array(readFileSync(new URL('./fixtures/craft-sample.zip', import.meta.url)));
const ENDPOINT = 'https://api.github.com/repos/storytold/sample/releases?per_page=30';
const releases = (...tags) => tags.map((tag) => ({ tag_name: tag, draft: false, prerelease: false, assets: [{ name: 'sample-web-' + tag.replace(/^v/, '') + '.zip', browser_download_url: 'https://github.com/storytold/sample/releases/download/' + tag + '/sample-web-' + tag.replace(/^v/, '') + '.zip' }] }));

const memoryCaches = () => {
  const stores = new Map();
  return {
    open: async (name) => {
      if (!stores.has(name)) {
        const entries = new Map();
        stores.set(name, {
          match: async (path) => (entries.has(path) ? entries.get(path).clone() : undefined),
          put: async (path, response) => entries.set(path, response.clone()),
          delete: async (path) => entries.delete(path),
          keys: async () => [...entries.keys()].map((path) => ({ url: 'https://thebird.local' + path })),
        });
      }
      return stores.get(name);
    },
  };
};

const network = (list, assetBytes) => {
  const requests = [];
  const fetchImpl = async (url) => {
    requests.push(url);
    if (url === ENDPOINT) return new Response(JSON.stringify(list.value), { status: 200 });
    if (url.endsWith('.zip')) return new Response(assetBytes, { status: 200 });
    return new Response('nope', { status: 404 });
  };
  return { fetchImpl, requests };
};

test('a cold first open fetches the release asset once and serves the app from the cache', async () => {
  const list = { value: releases('v1.0.0') };
  const net = network(list, sampleZip);
  const caches = memoryCaches();
  const first = await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches });
  assert.equal(first.status, 'fetched');
  assert.equal(first.version, '1.0.0');
  assert.equal(net.requests.filter((url) => url.endsWith('.zip')).length, 1);
  const cache = await caches.open('thebird-craft-web-v1');
  assert.equal(await (await cache.match(first.root + 'index.html')).text(), '<h1>sample</h1>\n');
});

test('a cached second open makes no asset request', async () => {
  const list = { value: releases('v1.0.0') };
  const net = network(list, sampleZip);
  const caches = memoryCaches();
  await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches });
  net.requests.length = 0;
  const second = await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches });
  assert.equal(second.status, 'cached');
  assert.equal(second.fetches, 0);
  assert.equal(net.requests.filter((url) => url.endsWith('.zip')).length, 0);
});

test('a newer release refreshes the cache and removes the old version', async () => {
  const list = { value: releases('v1.0.0') };
  const net = network(list, sampleZip);
  const caches = memoryCaches();
  await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches });
  list.value = releases('v1.1.0', 'v1.0.0');
  const next = await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches });
  assert.equal(next.status, 'refreshed');
  assert.equal(next.version, '1.1.0');
  const cache = await caches.open('thebird-craft-web-v1');
  assert.equal(await cache.match('/thebird-craft-web-v1/sample/1.0.0/index.html'), undefined);
});

test('a release without the web asset is skipped for the newest one that has it', async () => {
  const list = { value: [{ tag_name: 'v2.0.0', draft: false, prerelease: false, assets: [{ name: 'sample-linux.AppImage', browser_download_url: 'x' }] }, ...releases('v1.0.0')] };
  const net = network(list, sampleZip);
  const result = await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches: memoryCaches() });
  assert.equal(result.version, '1.0.0');
});

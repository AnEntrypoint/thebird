import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ensureCraftWeb, switchCraftWeb, loadManifest } from '../web/craft-web-loader.js';

const sampleZip = new Uint8Array(readFileSync(new URL('./fixtures/craft-sample.zip', import.meta.url)));
const RELAY = 'https://thebird.local/__thebird/craft-web/manifest.json';
const PAGES = 'https://thebird.local/craft/manifest.json';
const sources = [
  { kind: 'relay', url: RELAY, assetBase: 'https://thebird.local/__thebird/craft-web/' },
  { kind: 'pages', url: PAGES, assetBase: 'https://thebird.local/craft/' },
];

const manifestFor = (version, file = 'sample-web-' + version + '.zip') => ({ version: 1, apps: { sample: { title: 'Sample', version, file: 'craft/sample/' + file, size: sampleZip.length } } });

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

const network = (state) => {
  const requests = [];
  const fetchImpl = async (url) => {
    requests.push(url);
    if (url === RELAY) return state.relayDown ? new Response('down', { status: 502 }) : new Response(JSON.stringify(state.manifest), { status: 200 });
    if (url === PAGES) return new Response(JSON.stringify(state.manifest), { status: 200 });
    if (url.endsWith('.zip')) return new Response(sampleZip, { status: 200 });
    return new Response('nope', { status: 404 });
  };
  return { fetchImpl, requests, zips: () => requests.filter((url) => url.endsWith('.zip')).length };
};

test('a cold first open fetches the asset once and serves the app from the cache', async () => {
  const state = { manifest: manifestFor('1.0.0') };
  const net = network(state);
  const caches = memoryCaches();
  const steps = [];
  const first = await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches, sources, onStep: (step) => steps.push(step.step) });
  assert.equal(first.status, 'fetched');
  assert.equal(first.fetches, 1);
  assert.equal(net.zips(), 1);
  const cache = await caches.open('thebird-craft-web-v2');
  assert.equal(await (await cache.match(first.root + 'index.html')).text(), '<h1>sample</h1>\n');
  assert.deepEqual(steps.filter((step) => ['manifest-request', 'asset-request', 'unpacking', 'cached'].includes(step)), ['manifest-request', 'asset-request', 'unpacking', 'cached']);
});

test('a cached second open makes no asset request', async () => {
  const state = { manifest: manifestFor('1.0.0') };
  const net = network(state);
  const caches = memoryCaches();
  await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches, sources });
  const zipsBefore = net.zips();
  const second = await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches, sources });
  assert.equal(second.status, 'cached');
  assert.equal(second.fetches, 0);
  assert.equal(net.zips(), zipsBefore);
});

test('a newer release caches beside the current build, keeps serving the current one, and switches only when asked', async () => {
  const state = { manifest: manifestFor('1.0.0') };
  const net = network(state);
  const caches = memoryCaches();
  const first = await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches, sources });
  state.manifest = manifestFor('1.1.0');
  const next = await ensureCraftWeb('sample', { fetchImpl: net.fetchImpl, caches, sources });
  assert.equal(next.status, 'pending-switch');
  assert.equal(next.version, '1.0.0');
  assert.equal(next.pending, '1.1.0');
  const cache = await caches.open('thebird-craft-web-v2');
  assert.ok(await cache.match(first.root + 'index.html'), 'the current build is still cached');
  const switched = await switchCraftWeb('sample', { caches });
  assert.equal(switched.status, 'switched');
  assert.equal(switched.version, '1.1.0');
  assert.equal(await cache.match(first.root + 'index.html'), undefined, 'the old build is removed after the switch');
});

test('when the local relay is down the page reads the Pages mirror', async () => {
  const state = { manifest: manifestFor('1.0.0'), relayDown: true };
  const net = network(state);
  const { manifest, source } = await loadManifest({ fetchImpl: net.fetchImpl, sources });
  assert.equal(source.kind, 'pages');
  assert.equal(manifest.apps.sample.version, '1.0.0');
});

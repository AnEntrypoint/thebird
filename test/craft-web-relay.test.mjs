import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCraftWebRelay } from '../src/craft-web-relay.js';
import { CRAFT_WEB_APPS } from '../src/craft-web-releases.js';

const releasesFor = (id) => [
  { tag_name: 'v2.0.0', draft: false, prerelease: false, assets: [{ name: id + '-linux.AppImage', browser_download_url: 'x' }] },
  { tag_name: 'v1.2.0', draft: false, prerelease: false, assets: [{ name: id + '-web-1.2.0.zip', browser_download_url: 'https://github.com/storytold/' + id + '/releases/download/v1.2.0/' + id + '-web-1.2.0.zip', size: 10, digest: 'sha256:abc' }] },
];

const fakeGithub = (calls) => async (url) => {
  calls.push(url);
  if (url.endsWith('.zip')) return new Response('zip-bytes', { status: 200, headers: { 'content-length': '9' } });
  const id = /storytold\/([a-z]+)\/releases/.exec(url)?.[1];
  if (id && CRAFT_WEB_APPS[id]) return new Response(JSON.stringify(releasesFor(id)), { status: 200 });
  return new Response('no', { status: 404 });
};

test('the manifest lists every app with its newest stable web build', async () => {
  const relay = createCraftWebRelay({ fetchImpl: fakeGithub([]), now: () => 0 });
  const manifest = await relay.manifest();
  assert.deepEqual(Object.keys(manifest.apps).sort(), Object.keys(CRAFT_WEB_APPS).sort());
  assert.equal(manifest.apps.wordcraft.version, '1.2.0');
  assert.equal(manifest.apps.wordcraft.file, 'wordcraft-web-1.2.0.zip');
});

test('an asset is proxied only when the manifest lists that file', async () => {
  const relay = createCraftWebRelay({ fetchImpl: fakeGithub([]), now: () => 0 });
  const found = await relay.asset('wordcraft', 'wordcraft-web-1.2.0.zip');
  assert.equal(found.status, 200);
  assert.equal(await new Response(found.body).text(), 'zip-bytes');
  assert.equal(await relay.asset('wordcraft', 'wordcraft-web-9.9.9.zip'), null);
});

test('the manifest is cached for ten minutes', async () => {
  const calls = [];
  let clock = 0;
  const relay = createCraftWebRelay({ fetchImpl: fakeGithub(calls), now: () => clock });
  await relay.manifest();
  const after = calls.length;
  clock = 5 * 60 * 1000;
  await relay.manifest();
  assert.equal(calls.length, after);
  clock = 11 * 60 * 1000;
  await relay.manifest();
  assert.ok(calls.length > after);
});

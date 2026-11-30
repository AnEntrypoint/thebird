import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeRequestHeaders } from '../web/edge-http-shim.js';

const NPM_HEADERS = {
  'npm-command': 'install',
  'npm-session': 'a1b2c3',
  'user-agent': 'npm/11.21.3 node/v24.1.0',
  'pacote-req-type': 'packument',
  'pacote-pkg-id': 'registry:express',
  accept: 'application/vnd.npm.install-v1+json; q=1.0, application/json; q=0.8, */*',
  authorization: 'Bearer token',
  'content-type': 'application/json',
};

test('npm request headers that are not CORS-safelisted are not sent from the page', () => {
  const kept = safeRequestHeaders(NPM_HEADERS);
  assert.deepEqual(Object.keys(kept).sort(), ['accept', 'content-type']);
  assert.equal(kept.accept, 'application/vnd.npm.install-v1+json; q=1.0, application/json; q=0.8, */*');
  assert.equal(kept['content-type'], 'application/json');
});

test('a tarball is fetched once and then served from the page cache', async () => {
  const { handleHttpRequest } = await import('../web/edge-http-shim.js');
  const entries = new Map();
  const store = { open: async () => ({ match: async (url) => (entries.has(url) ? new Response(entries.get(url).slice(), { status: 200 }) : undefined), put: async (url, response) => entries.set(url, new Uint8Array(await response.arrayBuffer())) }) };
  let fetches = 0;
  const fetchImpl = async () => { fetches += 1; return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'application/octet-stream', 'content-encoding': 'gzip' } }); };
  const request = { id: 1, method: 'GET', url: 'https://registry.npmjs.org/express/-/express-5.1.0.tgz', headers: {} };
  const first = await handleHttpRequest(request, fetchImpl, store);
  const second = await handleHttpRequest({ ...request, id: 2 }, fetchImpl, store);
  assert.equal(fetches, 1);
  assert.equal(first.body, second.body);
  assert.equal(second.status, 200);
  const packument = await handleHttpRequest({ id: 3, method: 'GET', url: 'https://registry.npmjs.org/express', headers: {} }, fetchImpl, store);
  assert.equal(fetches, 2);
  assert.equal(packument.status, 200);
});

test('the safelisted header names are kept in lower case and nothing else is added', () => {
  assert.deepEqual(safeRequestHeaders({ Accept: 'text/plain', 'Accept-Language': 'en' }), { accept: 'text/plain', 'accept-language': 'en' });
  assert.deepEqual(safeRequestHeaders({ accept: 'a"b' }), { accept: '*/*' });
  assert.deepEqual(safeRequestHeaders({}), {});
});

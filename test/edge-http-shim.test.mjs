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

test('the safelisted header names are kept in lower case and nothing else is added', () => {
  assert.deepEqual(safeRequestHeaders({ Accept: 'text/plain', 'Accept-Language': 'en' }), { accept: 'text/plain', 'accept-language': 'en' });
  assert.deepEqual(safeRequestHeaders({ accept: 'a"b' }), { accept: '*/*' });
  assert.deepEqual(safeRequestHeaders({}), {});
});

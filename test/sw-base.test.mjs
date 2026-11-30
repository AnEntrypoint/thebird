import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startRelay } from '../src/relay.js';

const registeredPath = (moduleUrl) => new URL('sw.js', new URL('../', moduleUrl)).pathname;

test('the service worker is registered under the app base, on the relay and on Pages', () => {
  assert.equal(registeredPath('http://127.0.0.1:4000/web/thebird-base.js'), '/sw.js');
  assert.equal(registeredPath('https://anentrypoint.github.io/thebird/web/thebird-base.js'), '/thebird/sw.js');
});

test('the relay answers the app base sw.js with a worker, so no registration 404s', async () => {
  const relay = await startRelay({ port: 0 });
  try {
    const response = await fetch(new URL('sw.js', relay.url));
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /javascript/);
    assert.match(await response.text(), /skipWaiting/);
  } finally {
    await relay.close?.();
  }
});

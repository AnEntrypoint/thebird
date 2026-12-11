import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultPolicy, permitted } from '../src/wisp.js';

test("the host's own addresses are permitted only on the configured local port ranges", () => {
  const policy = defaultPolicy({ THEBIRD_WISP_ALLOW_LOCAL_PORTS: '6100-6199, 7000' });
  for (const kind of ['loopback', 'private']) {
    assert.equal(permitted(kind, policy, 6100), true);
    assert.equal(permitted(kind, policy, 6199), true);
    assert.equal(permitted(kind, policy, 7000), true);
    assert.equal(permitted(kind, policy, 6099), false);
    assert.equal(permitted(kind, policy, 6200), false);
  }
  assert.equal(permitted('public', policy, 443), true);
});

test("without the variables, the host's own addresses stay blocked", () => {
  const policy = defaultPolicy({});
  assert.equal(permitted('loopback', policy, 6100), false);
  assert.equal(permitted('private', policy, 6100), false);
});

test('malformed ranges are ignored', () => {
  const policy = defaultPolicy({ THEBIRD_WISP_ALLOW_LOCAL_PORTS: 'abc,70000,9-3' });
  assert.deepEqual(policy.localPorts, []);
});

test('the all-loopback and all-private switches still allow every port', () => {
  assert.equal(permitted('loopback', defaultPolicy({ THEBIRD_WISP_ALLOW_LOOPBACK: '1' }), 6100), true);
  assert.equal(permitted('private', defaultPolicy({ THEBIRD_WISP_ALLOW_PRIVATE: '1' }), 6100), true);
});

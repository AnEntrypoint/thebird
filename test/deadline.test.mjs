import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withDeadline } from '../web/deadline.js';
import { connectPage, requestPage, settlePage } from '../web/npm-request.js';

test('a deadline rejects a promise that never settles, with the label and the time', async () => {
  await assert.rejects(withDeadline(new Promise(() => {}), 20, 'bash'), /bash did not answer within 0 s/);
});

test('a deadline passes through a promise that settles in time', async () => {
  assert.equal(await withDeadline(Promise.resolve(7), 1000, 'bash'), 7);
});

test('a page request with no answer fails at its deadline and a late answer is ignored', async () => {
  const sent = [];
  connectPage((message) => sent.push(message));
  await assert.rejects(requestPage({ name: 'bash-session' }, { timeoutMs: 20 }), /bash-session did not answer within 0 s/);
  assert.doesNotThrow(() => settlePage({ id: sent[0].id, ok: true, result: {} }));
});

test('a page request answered in time resolves with the answer', async () => {
  const sent = [];
  connectPage((message) => sent.push(message));
  const pending = requestPage({ name: 'bash-session' }, { timeoutMs: 1000 });
  settlePage({ id: sent[0].id, ok: true, result: { exitCode: 0 } });
  assert.deepEqual(await pending, { exitCode: 0 });
});

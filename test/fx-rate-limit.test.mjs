import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateLimitedFetch, retryDelayMs, budgetFrom, MAX_WAIT_MS } from '../web/fx-rate-limit.js';

const reply = (status, headers = {}, body = '{}') => new Response(body, { status, headers });

test('Retry-After seconds are honoured and capped', () => {
  assert.equal(retryDelayMs(reply(429, { 'retry-after': '3' }), 0), 3000);
  assert.equal(retryDelayMs(reply(429, { 'retry-after': '9999' }), 0), MAX_WAIT_MS);
});

test('a Retry-After date is honoured relative to now', () => {
  const now = Date.parse('2026-12-12T10:00:00Z');
  assert.equal(retryDelayMs(reply(429, { 'retry-after': 'Sat, 12 Dec 2026 10:00:05 GMT' }), 0, now), 5000);
});

test('without Retry-After the wait backs off exponentially', () => {
  assert.equal(retryDelayMs(reply(429), 0), 1000);
  assert.equal(retryDelayMs(reply(429), 2), 4000);
});

test('the budget is read from the limit headers', () => {
  assert.deepEqual(budgetFrom(reply(200, { 'x-ratelimit-remaining': '7', 'x-ratelimit-reset': '30' }), 1000), { remaining: 7, resetMs: 31000, seenAt: 1000 });
  assert.equal(budgetFrom(reply(200), 1000), null);
});

test('a rate-limited call waits as told, then succeeds on the same model', async () => {
  const waits = [];
  const replies = [reply(429, { 'retry-after': '2' }), reply(200, {}, 'ok')];
  const fetchLimited = rateLimitedFetch(async () => replies.shift(), { sleep: async () => {}, onWait: (w) => waits.push(w), state: {} });
  const response = await fetchLimited('https://gw.invalid/v1/chat', { body: JSON.stringify({ model: 'free-a' }) });
  assert.equal(await response.text(), 'ok');
  assert.deepEqual(waits.map((w) => [w.reason, w.delayMs]), [['rate-limited', 2000]]);
});

test('after the bounded tries the call moves to the next configured free model', async () => {
  const seen = [];
  const fetchLimited = rateLimitedFetch(async (url, init) => {
    seen.push(JSON.parse(init.body).model);
    return seen.length > 4 ? reply(200, {}, 'from-b') : reply(429);
  }, { fallbackModels: ['free-b'], sleep: async () => {}, onWait: () => {}, state: {} });
  const response = await fetchLimited('https://gw.invalid/v1/chat', { body: JSON.stringify({ model: 'free-a' }) });
  assert.equal(await response.text(), 'from-b');
  assert.deepEqual(seen, ['free-a', 'free-a', 'free-a', 'free-a', 'free-b']);
});

test('the wrapper never loops: with every model limited it returns the last 429', async () => {
  let calls = 0;
  const fetchLimited = rateLimitedFetch(async () => { calls += 1; return reply(429); }, { fallbackModels: ['free-b'], sleep: async () => {}, onWait: () => {}, state: {} });
  const response = await fetchLimited('https://gw.invalid/v1/chat', { body: JSON.stringify({ model: 'free-a' }) });
  assert.equal(response.status, 429);
  assert.equal(calls, 8);
});

test('a known exhausted budget is paced until its reset', async () => {
  const slept = [];
  const state = { remaining: 0, resetMs: 5000, seenAt: 0 };
  const fetchLimited = rateLimitedFetch(async () => reply(200, {}, 'ok'), { sleep: async (ms) => slept.push(ms), onWait: () => {}, state, now: () => 1000 });
  await fetchLimited('https://gw.invalid/v1/chat', { body: '{}' });
  assert.deepEqual(slept, [4000]);
});

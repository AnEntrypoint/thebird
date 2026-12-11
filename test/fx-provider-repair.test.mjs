import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeArguments, recordingFetch, repairStreamText } from '../web/fx-provider.js';

const sse = (pieces, finish = true) => [
  ...pieces.map((arguments_) => 'data: ' + JSON.stringify({ choices: [{ index: 0, delta: { tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: 'run_code', arguments: arguments_ } }] } }] })),
  ...(finish ? ['data: ' + JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] })] : []),
  'data: [DONE]',
  '',
].join('\n');

const collectArguments = (text) => {
  let joined = '';
  for (const line of text.split('\n')) {
    if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
    const json = JSON.parse(line.slice(5));
    for (const choice of json.choices) for (const call of choice.delta?.tool_calls ?? []) joined += call.function?.arguments ?? '';
  }
  return joined;
};

test('a truncated argument object is closed into valid JSON', () => {
  const fixed = completeArguments('{"code":"const os = require(\\"os\\"); return os.platform();"');
  assert.deepEqual(JSON.parse(fixed), { code: 'const os = require("os"); return os.platform();' });
});

test('a raw newline inside an argument string is escaped', () => {
  const fixed = completeArguments('{"path":"/workspace/a/index.html","content":"<h1>build ok</h1>\n<p>line two</p>"}');
  assert.equal(JSON.parse(fixed).content, '<h1>build ok</h1>\n<p>line two</p>');
});

test('a dangling key gets a null value and the open brace closes', () => {
  assert.deepEqual(JSON.parse(completeArguments('{"path":"/workspace/x","force":')), { path: '/workspace/x', force: null });
});

test('valid arguments are returned unchanged', () => {
  assert.equal(completeArguments('{"a":1}'), '{"a":1}');
});

test('an unrepairable fragment is reported as null', () => {
  assert.equal(completeArguments('{"a" 1 ]'), null);
});

test('a stream with truncated arguments is rewritten to one valid argument chunk before the finish chunk', () => {
  const text = sse(['{"path":"/workspace/buildcheck1/index.html","content":"<h1>build ok', '1</h1>"']);
  const repaired = repairStreamText(text);
  assert.deepEqual(JSON.parse(collectArguments(repaired)), { path: '/workspace/buildcheck1/index.html', content: '<h1>build ok1</h1>' });
  const lines = repaired.split('\n').filter((line) => line.startsWith('data:') && !line.includes('[DONE]')).map((line) => JSON.parse(line.slice(5)));
  const finishAt = lines.findIndex((json) => json.choices.some((choice) => choice.finish_reason));
  const argumentsAt = lines.findIndex((json) => json.choices.some((choice) => (choice.delta?.tool_calls ?? []).some((call) => call.function?.arguments)));
  assert.ok(argumentsAt >= 0 && argumentsAt < finishAt);
});

test('a stream whose arguments already parse is returned unchanged', () => {
  const text = sse(['{"a":', '1}']);
  assert.equal(repairStreamText(text), text);
});

test('a streamed request answered with a JSON body is returned unchanged and not retried', async () => {
  let calls = 0;
  const body = JSON.stringify({ choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }] });
  const inner = async () => { calls += 1; return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } }); };
  const { fetch } = recordingFetch(inner, 'k');
  const response = await fetch('https://gateway.invalid/v1/chat/completions', { method: 'POST', body: JSON.stringify({ stream: true }) });
  assert.equal(await response.text(), body);
  assert.equal(calls, 1);
});

test('a streamed body sent under a JSON content type is repaired and not retried more than twice', async () => {
  let calls = 0;
  const cut = sse(['{"path":"/workspace/x/index.html","content":"<h1>build ok'], false);
  const inner = async () => { calls += 1; return new Response(cut, { status: 200, headers: { 'content-type': 'application/json' } }); };
  const { fetch } = recordingFetch(inner, 'k');
  const response = await fetch('https://gateway.invalid/v1/chat/completions', { method: 'POST', body: JSON.stringify({ stream: true }) });
  const text = await response.text();
  assert.ok(text.includes('[DONE]'));
  assert.equal(calls, 3);
});

test('a stream with one valid and one truncated tool call keeps the arguments of the valid call', () => {
  const chunk = (index, args) => 'data: ' + JSON.stringify({ choices: [{ index: 0, delta: { tool_calls: [{ index, id: 'call_' + index, type: 'function', function: { name: 'run_code', arguments: args } }] } }] });
  const text = [
    chunk(0, '{"code":"return 1;"}'),
    chunk(1, '{"code":"const x = \\"a'),
    'data: ' + JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] }),
    'data: [DONE]',
    '',
  ].join('\n');
  const repaired = repairStreamText(text);
  const byIndex = new Map();
  for (const line of repaired.split('\n')) {
    if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
    for (const choice of JSON.parse(line.slice(5)).choices) for (const call of choice.delta?.tool_calls ?? []) byIndex.set(call.index, (byIndex.get(call.index) ?? '') + (call.function?.arguments ?? ''));
  }
  assert.deepEqual(JSON.parse(byIndex.get(0)), { code: 'return 1;' });
  assert.equal(JSON.parse(byIndex.get(1)).code, 'const x = "a');
});

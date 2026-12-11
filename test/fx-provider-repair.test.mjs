import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeArguments, repairStreamText } from '../web/fx-provider.js';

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

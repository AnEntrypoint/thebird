import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanToolName, cleanSseLine, cleanedResponse } from '../web/fx-tool-names.js';

test('a valid name is returned unchanged', () => {
  assert.equal(cleanToolName('run_code'), 'run_code');
  assert.equal(cleanToolName('gm.read-file'), 'gm.read-file');
});

test('a name with spaces or symbols is cleaned to the gateway charset', () => {
  assert.equal(cleanToolName('read file'), 'read_file');
  assert.equal(cleanToolName('run code!'), 'run_code');
  assert.equal(cleanToolName('  x  '), 'x');
});

test('a name that cleans to nothing becomes unknown_tool, and an empty name stays empty', () => {
  assert.equal(cleanToolName('!!!'), 'unknown_tool');
  assert.equal(cleanToolName(''), '');
});

test('a name longer than the gateway limit is cut to it', () => {
  assert.equal(cleanToolName('a'.repeat(200)).length, 128);
});

test('an SSE data line with a bad tool name is rewritten and reports the rewrite', () => {
  const seen = [];
  const line = 'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"name":"read file","arguments":"{}"}}]}}]}\n';
  const out = cleanSseLine(line, (from, to) => seen.push([from, to]));
  assert.equal(JSON.parse(out.slice(5)).choices[0].delta.tool_calls[0].function.name, 'read_file');
  assert.deepEqual(seen, [['read file', 'read_file']]);
  assert.ok(out.endsWith('\n'));
});

test('lines that are not tool-call data pass through untouched', () => {
  assert.equal(cleanSseLine('data: [DONE]\n'), 'data: [DONE]\n');
  assert.equal(cleanSseLine(': keep-alive\n'), ': keep-alive\n');
  const text = 'data: {"choices":[{"delta":{"content":"hi"}}]}\n';
  assert.equal(cleanSseLine(text), text);
});

test('a stream whose tool name is split across chunks is cleaned line by line', async () => {
  const encoder = new TextEncoder();
  const whole = 'data: {"choices":[{"delta":{"tool_calls":[{"function":{"name":"read file"}}]}}]}\n\ndata: [DONE]\n\n';
  const bytes = encoder.encode(whole);
  const chunks = [bytes.slice(0, 40), bytes.slice(40, 75), bytes.slice(75)];
  const body = new ReadableStream({ start(controller) { for (const chunk of chunks) controller.enqueue(chunk); controller.close(); } });
  const rewrites = [];
  const response = cleanedResponse(new Response(body, { headers: { 'content-type': 'text/event-stream' } }), (from, to) => rewrites.push(to));
  const text = await response.text();
  assert.match(text, /"name":"read_file"/);
  assert.match(text, /data: \[DONE\]/);
  assert.deepEqual(rewrites, ['read_file']);
});

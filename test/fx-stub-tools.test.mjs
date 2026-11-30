import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE_HOST_TOOLS, PAGE_HOST_TOOL_NAMES, createPageHostTools, hostToolExecutor, pageHostToolsJson } from '../web/fx-host-tools.js';
import { streamPlan } from '../scripts/fx-stub-gateway.mjs';

const userPrompt = (text) => [{ role: 'user', content: [{ type: 'text', text }] }];
const pageTools = PAGE_HOST_TOOLS.map(({ name, inputSchema }) => ({ name, inputSchema }));

test('the page advertises bash, ask and the thebird tools, each with an object input schema', () => {
  assert.deepEqual(PAGE_HOST_TOOL_NAMES, ['bash', 'ask', 'thebird_pane', 'thebird_run', 'thebird_ports', 'thebird_register', 'thebird_unregister']);
  for (const tool of PAGE_HOST_TOOLS) {
    assert.equal(tool.inputSchema.type, 'object');
    assert.equal(typeof tool.execute, 'function');
  }
});

test('the stub emits a tool call for a listed and advertised tool', () => {
  const plan = streamPlan({ prompt: userPrompt('[tool:bash] [input:{"command":"echo approval"}]'), tools: pageTools });
  assert.equal(plan.finish, 'tool-calls');
  assert.deepEqual(plan.events.at(-1), { type: 'tool-call', toolCallId: 'call_stub_1', toolName: 'bash', input: { command: 'echo approval' } });
});

test('the stub rejects a tool name that is not in the page list', () => {
  const plan = streamPlan({ prompt: userPrompt('[tool:WebSearch] [input:{}]'), tools: pageTools });
  assert.equal(plan.finish, 'stop');
  assert.ok(plan.events.every((event) => event.type !== 'tool-call'));
  assert.match(plan.events[0].delta, /tool-not-advertised=WebSearch/);
});

test('the stub rejects an unlisted name even when the request advertises it', () => {
  const plan = streamPlan({ prompt: userPrompt('[tool:rm] [input:{}]'), tools: [{ name: 'rm' }] });
  assert.ok(plan.events.every((event) => event.type !== 'tool-call'));
  assert.match(plan.events[0].delta, /tool-not-advertised=rm/);
});

test('a page tool reports that it is unavailable instead of running', () => {
  for (const tool of PAGE_HOST_TOOLS.filter((candidate) => !candidate.name.startsWith('thebird_'))) {
    assert.match(tool.execute().content, /is not available on the thebird page yet/);
  }
});

test('a wired bash tool runs through the page shell and reports the exit status', async () => {
  const tools = createPageHostTools({ bash: async (command) => ({ exitCode: command === 'true' ? 0 : 7, output: command === 'true' ? 'ok\n' : 'bad\n' }) });
  const bash = tools.find((tool) => tool.name === 'bash');
  assert.deepEqual(await bash.execute({ command: 'true' }), { content: 'ok\n', isError: false });
  assert.deepEqual(await bash.execute({ command: 'false' }), { content: 'bad\n', isError: true });
});

test('thebird_register posts the webserver to the registry endpoint and thebird_unregister deletes it', async () => {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    if (init === undefined) return { ok: true, json: async () => ({ name: 'thebird' }) };
    calls.push({ url, method: init.method, body: JSON.parse(init.body) });
    return { ok: true, json: async () => ({ ok: true, entry: { id: 'witness-app' } }) };
  };
  try {
    const register = PAGE_HOST_TOOLS.find((tool) => tool.name === 'thebird_register');
    const unregister = PAGE_HOST_TOOLS.find((tool) => tool.name === 'thebird_unregister');
    assert.match((await register.execute({ id: 'witness-app' })).content, /witness-app/);
    await unregister.execute({ id: 'witness-app' });
    assert.deepEqual(calls.map(({ method, body }) => ({ method, body })), [
      { method: 'POST', body: { id: 'witness-app' } },
      { method: 'DELETE', body: { id: 'witness-app' } },
    ]);
    assert.ok(calls.every((call) => new URL(call.url).pathname.endsWith('/__thebird/registry')));
  } finally {
    globalThis.fetch = original;
  }
});

test('the host tool executor dispatches by name and fails unknown tools', async () => {
  const tools = createPageHostTools({ ask: async (question) => 'answer to ' + question });
  const execute = hostToolExecutor(tools);
  assert.deepEqual(await execute('ask', { question: 'why' }), { content: 'answer to why' });
  assert.match((await execute('rm', {})).content, /unknown host tool: rm/);
});

test('the host-tool JSON handed to fx_terminal_initialize parses and names exactly the stubbed tools', () => {
  const parsed = JSON.parse(pageHostToolsJson());
  assert.deepEqual(parsed.tools.map((tool) => tool.name), PAGE_HOST_TOOL_NAMES);
  for (const tool of parsed.tools) {
    assert.equal(typeof tool.description, 'string');
    assert.equal(tool.inputSchema.type, 'object');
    assert.equal(tool.execute, undefined);
  }
});

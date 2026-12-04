import { createServer } from 'node:http';
import { PAGE_HOST_TOOL_NAMES } from '../web/fx-host-tools.js';

export const FX_STUB_KEY = 'thebird-stub-key';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
};

const lastUserText = (prompt) => {
  const message = [...(Array.isArray(prompt) ? prompt : [])].reverse().find((item) => item?.role === 'user');
  const part = (message?.content ?? []).find((item) => item?.type === 'text');
  return typeof part?.text === 'string' ? part.text : '';
};

const hasToolResult = (prompt) => {
  const items = Array.isArray(prompt) ? prompt : [];
  const lastUser = items.reduce((at, item, index) => (item?.role === 'user' ? index : at), -1);
  return items.slice(lastUser + 1).some((item) => item?.role === 'tool');
};

const directive = (text, pattern) => text.match(pattern)?.[1];

export const sseEvent = (event) => `data: ${JSON.stringify(event)}\n\n`;

export function streamPlan({ prompt, tools = [] }) {
  const text = lastUserText(prompt);
  const toolName = directive(text, /\[tool:([\w.-]+)\]/);
  const toolInput = directive(text, /\[input:(\{.*?\})\]/);
  const lines = Number(directive(text, /\[lines:(\d+)\]/) ?? 0);
  const answered = hasToolResult(prompt);
  const advertised = (PAGE_HOST_TOOL_NAMES.includes(toolName) || toolName === 'run_code') && tools.some((tool) => tool?.name === toolName);
  if (toolName && !answered && advertised) {
    let input = {};
    try { input = toolInput ? JSON.parse(toolInput) : {}; } catch { input = {}; }
    return {
      events: [
        { type: 'tool-input-start', id: 'call_stub_1', toolName },
        { type: 'tool-input-delta', id: 'call_stub_1', delta: JSON.stringify(input) },
        { type: 'tool-input-end', id: 'call_stub_1' },
        { type: 'tool-call', toolCallId: 'call_stub_1', toolName, input },
      ],
      finish: 'tool-calls',
    };
  }
  const stream = text.match(/\[stream:(\d+):(\d+):(\d+)\]/);
  if (stream) {
    const [count, size, delayMs] = stream.slice(1).map(Number);
    const chunk = 'x'.repeat(size);
    const events = Array.from({ length: count }, (_, index) => ({ type: 'text-delta', id: 't', delta: index + 1 + ':' + chunk + '\n' }));
    events.push({ type: 'text-delta', id: 't', delta: 'END-OF-STREAM' });
    return { events, finish: 'stop', delayMs };
  }
  if (lines > 0) {
    const body = Array.from({ length: lines }, (_, index) => `line ${index + 1}`).join('\n');
    return { events: [{ type: 'text-delta', id: 't', delta: body }], finish: 'stop' };
  }
  const suffix = answered ? ' tool-result=seen' : '';
  const refused = toolName && !advertised ? ` tool-not-advertised=${toolName}` : '';
  return {
    events: [{ type: 'text-delta', id: 't', delta: `stub gateway answer: prompt=${text} streaming=true authorized=true${suffix}${refused}` }],
    finish: 'stop',
  };
}

function openaiChat(req, res, requestLog) {
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', () => {
    const authorized = req.headers.authorization === `Bearer ${FX_STUB_KEY}`;
    let request = {};
    try { request = JSON.parse(body); } catch { request = {}; }
    const tools = (request.tools ?? []).map((tool) => tool?.function?.name ?? tool?.name);
    requestLog.push({ method: req.method, url: req.url, authorized, streaming: request.stream === true, tools, model: request.model ?? null, auth: (req.headers.authorization ?? '').slice(0, 14), lastUser: (Array.isArray(request.messages) ? request.messages : []).filter((item) => item?.role === 'user').map((item) => (typeof item?.content === 'string' ? item.content : JSON.stringify(item?.content ?? ''))).map((text) => ({ length: text.length, hasTool: text.includes('[tool:run_code]'), hasInput: text.includes('[input:'), tail: text.slice(-260) })).slice(-1) });
    if (!authorized) {
      res.writeHead(401, { ...CORS, 'content-type': 'application/json' });
      return res.end(JSON.stringify({ error: { message: 'invalid api key' } }));
    }
    const chunk = (delta, finish) => `data: ${JSON.stringify({ id: 'stub', object: 'chat.completion.chunk', created: 0, model: request.model ?? 'stub', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
    const messages = Array.isArray(request.messages) ? request.messages : [];
    const lastUser = messages.reduce((at, item, index) => (item?.role === 'user' ? index : at), -1);
    const userText = messages.slice(lastUser, lastUser + 1).map((item) => (typeof item?.content === 'string' ? item.content : (item?.content ?? []).map((part) => part?.text ?? '').join(''))).join('\n');
    const answered = messages.slice(lastUser + 1).some((item) => item?.role === 'tool');
    const toolName = directive(userText, /\[tool:([\w.-]+)\]/);
    const toolInput = directive(userText, /\[input:(\{.*?\})\]/);
    const advertised = Boolean(toolName) && (request.tools ?? []).some((tool) => (tool?.function?.name ?? tool?.name) === toolName);
    requestLog.push({ toolResults: messages.filter((item) => item?.role === 'tool').map((item) => JSON.stringify(item).slice(0, 500)) });
    requestLog.push({ emitted: { toolName: toolName ?? null, advertised, answered, args: (toolInput ?? '').slice(0, 400), toolsSeen: (request.tools ?? []).map((tool) => tool?.function?.name ?? tool?.name) } });
    res.writeHead(200, { ...CORS, 'content-type': 'text/event-stream' });
    if (toolName && !answered && advertised) {
      res.write(chunk({ role: 'assistant', tool_calls: [{ index: 0, id: 'call_stub_1', type: 'function', function: { name: toolName, arguments: toolInput ?? '{}' } }] }, null));
      res.write(chunk({}, 'tool_calls'));
    } else {
      res.write(chunk({ role: 'assistant', content: 'stub provider answer' }, null));
      res.write(chunk({}, 'stop'));
    }
    res.end('data: [DONE]\n\n');
  });
}

export function startFxStubGateway({ port = 0, host = '127.0.0.1' } = {}) {
  const seen = [];
  const streams = [];
  const requestLog = [];
  const server = createServer((req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS);
      return res.end();
    }
    if (req.method === 'POST' && req.url === '/openai/v1/chat/completions') return openaiChat(req, res, requestLog);
    if (req.method !== 'POST' || req.url !== '/v4/ai/language-model') {
      res.writeHead(404, { ...CORS, 'content-type': 'application/json' });
      return res.end(JSON.stringify({ error: { message: 'unknown endpoint' } }));
    }
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      const streaming = req.headers['ai-language-model-streaming'] === 'true';
      const authorized = req.headers.authorization === `Bearer ${FX_STUB_KEY}`;
      let request = {};
      try {
        request = JSON.parse(body);
      } catch {
        request = {};
      }
      const prompt = lastUserText(request.prompt);
      requestLog.push({ method: req.method, url: req.url, authorized, streaming, auth: (req.headers.authorization ?? '').slice(0, 14) });
      seen.push({ streaming, authorized, prompt, roles: (Array.isArray(request.prompt) ? request.prompt : []).map((item) => item?.role), tools: (request.tools ?? []).map((tool) => tool?.name) });
      if (!authorized) {
        res.writeHead(401, { ...CORS, 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: { message: 'invalid api key' } }));
      }
      if (!streaming) {
        res.writeHead(400, { ...CORS, 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: { message: 'stub expects a streaming request' } }));
      }
      const plan = streamPlan(request);
      res.writeHead(200, { ...CORS, 'content-type': 'text/event-stream' });
      const record = { prompt, tools: (request.tools ?? []).map((tool) => tool?.name ?? tool?.function?.name), events: plan.events.length, written: 0, closedEarly: false, startedAt: Date.now(), ms: 0 };
      streams.push(record);
      let finished = false;
      res.on('close', () => { record.ms = Date.now() - record.startedAt; if (!finished) record.closedEarly = true; });
      (async () => {
        for (const event of plan.events) {
          if (res.destroyed) return;
          res.write(sseEvent(event));
          record.written += 1;
          if (plan.delayMs) await new Promise((done) => setTimeout(done, plan.delayMs));
        }
        res.end(sseEvent({ type: 'finish', finishReason: { unified: plan.finish } }));
        finished = true;
      })();
    });
  });
  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, host, () => ok({
      url: `http://${host}:${server.address().port}/v4/ai/language-model`,
      providerUrl: `http://${host}:${server.address().port}/openai/v1/chat/completions`,
      seen,
      streams,
      requestLog,
      close: () => new Promise((done) => server.close(done)),
    }));
  });
}

import { createServer } from 'node:http';
import { PLANS } from './fx-corpus-plans.mjs';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };

const contentText = (content) => (typeof content === 'string' ? content : Array.isArray(content) ? content.map((part) => part?.text ?? '').join(' ') : '');

const lastUserIndex = (messages) => messages.map((message) => message?.role).lastIndexOf('user');

export const lastUserText = (messages) => contentText(messages[lastUserIndex(messages)]?.content);

export const answered = (messages) => messages.slice(lastUserIndex(messages) + 1).some((message) => message?.role === 'tool');

export const cutMode = (text) => text.match(/\[cut:([\w-]+)\]/)?.[1] ?? 'none';

const chunk = (delta, finishReason = null) => ({ id: 'chatcmpl-stub', object: 'chat.completion.chunk', created: 0, model: 'stub/model', choices: [{ index: 0, delta, finish_reason: finishReason }] });

const frame = (value) => `data: ${JSON.stringify(value)}\n\n`;

export function plan({ messages, tools }) {
  const planId = lastUserText(messages).match(/\[plan:([\w-]+)\]/)?.[1];
  if (planId && PLANS[planId]) {
    const { steps, answer } = PLANS[planId];
    const done = messages.slice(lastUserIndex(messages) + 1).filter((message) => message?.role === 'tool').length;
    if (done < steps.length) {
      const step = steps[done];
      const toolName = step.tool ?? 'bash';
      const name = tools.find((tool) => (tool.function?.name ?? tool.name) === toolName)?.function?.name ?? toolName;
      const args = step.args ?? { command: step.command };
      return { frames: [chunk({ role: 'assistant', tool_calls: [{ index: 0, id: 'call_plan_' + done, type: 'function', function: { name, arguments: JSON.stringify(args) } }] }), chunk({}, 'tool_calls')], mode: 'plan' };
    }
    return { frames: [chunk({ role: 'assistant', content: answer }), chunk({}, 'stop')], mode: 'answer' };
  }
  if (answered(messages)) {
    return { frames: [chunk({ role: 'assistant', content: 'tool-result=seen' }), chunk({}, 'stop')], mode: 'answer' };
  }
  const name = tools[0]?.function?.name ?? tools[0]?.name ?? 'thebird_ports';
  return {
    frames: [
      chunk({ role: 'assistant', tool_calls: [{ index: 0, id: 'call_stub_1', type: 'function', function: { name, arguments: '' } }] }),
      chunk({ tool_calls: [{ index: 0, function: { arguments: '{"lines"' } }] }),
      chunk({ tool_calls: [{ index: 0, function: { arguments: ':3}' } }] }),
      chunk({}, 'tool_calls'),
    ],
    mode: cutMode(lastUserText(messages)),
  };
}

export function startFxStubOpenAi({ host = '127.0.0.1' } = {}) {
  const streams = [];
  const server = createServer((req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS);
      return res.end();
    }
    if (req.method !== 'POST' || req.url !== '/v1/chat/completions') {
      res.writeHead(404, CORS);
      return res.end();
    }
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      let request = {};
      try {
        request = JSON.parse(body);
      } catch {
        request = {};
      }
      const messages = Array.isArray(request.messages) ? request.messages : [];
      const { frames, mode } = plan({ messages, tools: request.tools ?? [] });
      const record = { mode, framesWritten: 0, completed: false, cut: false, toolMessages: messages.filter((message) => message?.role === 'tool').map((message) => contentText(message?.content)) };
      streams.push(record);
      res.writeHead(200, { ...CORS, 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      const cutMidCall = mode === 'mid-call' && frames.length > 2;
      const count = cutMidCall ? 2 : frames.length;
      for (const value of frames.slice(0, count)) {
        res.write(frame(value));
        record.framesWritten += 1;
      }
      if (cutMidCall) {
        record.cut = true;
        res.destroy();
        return;
      }
      if (mode !== 'after-finish' && mode !== 'answer') res.write('data: [DONE]\n\n');
      record.completed = mode !== 'after-finish';
      res.end();
    });
  });
  return new Promise((resolve) => {
    server.listen(0, host, () => resolve({ port: server.address().port, streams, close: () => new Promise((done) => server.close(done)) }));
  });
}

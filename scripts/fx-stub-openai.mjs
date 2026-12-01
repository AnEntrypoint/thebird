import { createServer } from 'node:http';
import { CORS_HEADERS, streamFor, contentText, frame } from './fx-stub-plan.mjs';

const CORS = CORS_HEADERS;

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
      const { frames, mode, done, cut } = streamFor({ messages, tools: request.tools ?? [] });
      const record = { mode, framesWritten: 0, completed: false, cut, toolMessages: messages.filter((message) => message?.role === 'tool').map((message) => contentText(message?.content)), messages: messages.map((message) => ({ role: message?.role ?? '', text: contentText(message?.content), toolCalls: (message?.tool_calls ?? []).length })) };
      streams.push(record);
      res.writeHead(200, { ...CORS, 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      for (const value of frames) {
        res.write(frame(value));
        record.framesWritten += 1;
      }
      if (cut) {
        res.destroy();
        return;
      }
      if (done) res.write('data: [DONE]\n\n');
      record.completed = done;
      res.end();
    });
  });
  return new Promise((resolve) => {
    server.listen(0, host, () => resolve({ port: server.address().port, streams, close: () => new Promise((done) => server.close(done)) }));
  });
}

import { build } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const ENTRY = `import { streamFor, contentText } from './fx-stub-plan.mjs';
const encoder = new TextEncoder();
const realFetch = window.fetch.bind(window);
window.__stubInstalled = true;
const streamResponse = (text, cut) => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(text));
      if (cut) controller.error(new TypeError('network error: the stub cut the stream'));
      else controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
};
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  (window.__fetchLog ??= []).push(String(url).slice(0, 140));
  if (!url.startsWith('https://stub.invalid/')) return realFetch(input, init);
  const body = init?.body;
  const requestText = typeof body === 'string' ? body : body instanceof ArrayBuffer || ArrayBuffer.isView(body) ? new TextDecoder().decode(body) : input instanceof Request ? await input.text() : '{}';
  const request = JSON.parse(requestText || '{}');
  const messages = request.messages ?? [];\n  const { frames, done, cut } = streamFor({ messages, tools: request.tools ?? [] });\n  (window.__stubRecords ??= []).push({ mode: cut ? 'mid-call' : 'normal', toolMessages: messages.filter((message) => message?.role === 'tool').map((message) => contentText(message?.content)), messages: messages.map((message) => ({ role: message?.role ?? '', text: contentText(message?.content), toolCalls: (message?.tool_calls ?? []).length })) });
  const text = frames.map((value) => 'data: ' + JSON.stringify(value) + '\\n\\n').join('') + (done ? 'data: [DONE]\\n\\n' : '');
  return streamResponse(text, cut);
};`;

export async function stubPageScript() {
  const result = await build({
    stdin: { contents: ENTRY, resolveDir: here, sourcefile: 'fx-stub-page-entry.js', loader: 'js' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
  });
  return result.outputFiles[0].text;
}

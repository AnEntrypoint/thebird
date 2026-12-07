import { SHIM_PATH, SHIM_SOURCE } from './edge-http-shim.js';
import { startEdge } from './edge-in-page.js';

const SERVER_ROOT = '/workspace/.thebird/servers';
const running = new Map();
let nextId = 1;

const readyEdge = async () => {
  await startEdge();
  const status = globalThis.THEBIRD_EDGE;
  if (status.state !== 'ready') throw new Error('the edge engine is not ready: ' + (status.error ?? status.state));
  return status;
};

export const hasBackground = (port) => running.has(port);

export const startBackground = async (port, files, entry = 'server.js') => {
  if (running.has(port)) return;
  const status = await readyEdge();
  const dir = `${SERVER_ROOT}/${port}`;
  await status.fs.mkdir(dir, { recursive: true });
  await status.fs.writeText(SHIM_PATH, SHIM_SOURCE);
  for (const [name, text] of Object.entries(files)) await status.fs.writeText(`${dir}/${name}`, text);
  const proc = await status.spawn(['--require', SHIM_PATH, entry], { cwd: dir, stdin: 'pipe' });
  const state = { proc, pending: new Map(), onListen: null };
  const listening = new Promise((resolve) => { state.onListen = resolve; });
  running.set(port, state);
  (async () => {
    for await (const line of proc.stdout.lines()) {
      if (line.startsWith('HTTPLISTEN ')) state.onListen?.();
      else if (line.startsWith('HTTPOUT ')) {
        const reply = JSON.parse(line.slice('HTTPOUT '.length));
        const settle = state.pending.get(reply.id);
        state.pending.delete(reply.id);
        settle?.(reply);
      }
    }
    running.delete(port);
  })().catch(() => running.delete(port));
  await Promise.race([listening, new Promise((_, reject) => setTimeout(() => reject(new Error('the background server did not listen on port ' + port + ' within 120 s')), 120000))]);
};

export const backgroundRequest = (port, request, timeoutMs = 20000) => {
  const state = running.get(port);
  if (!state) return Promise.reject(new Error('no background server is running on port ' + port));
  const id = 'in-' + nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      state.pending.delete(id);
      reject(new Error('the background server did not answer within ' + timeoutMs / 1000 + ' s'));
    }, timeoutMs);
    state.pending.set(id, (reply) => { clearTimeout(timer); resolve({ status: reply.status, headers: reply.headers, body: reply.body }); });
    state.proc.stdin.write(JSON.stringify({ kind: 'in', id, port, method: request.method, url: request.path, headers: request.headers ?? {}, body: request.body ?? '' }) + '\n').catch((error) => {
      clearTimeout(timer);
      state.pending.delete(id);
      reject(error);
    });
  });
};

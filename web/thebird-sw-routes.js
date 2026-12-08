const DB_NAME = 'thebird-server';
const STORE = 'webservers';
const NO_STORE = { 'cache-control': 'no-store' };
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;
const FRESH_MS = 5000;
const DEFAULT_LINES = 60;
const MAX_LINES = 500;
const PROTOCOL_VERSION = '2024-11-05';
const SERVER_INFO = { name: 'thebird', version: '0.2.0' };
const PROMPTS = ['Use npm, bash and normal Node files. Register with: POST __thebird/registry {id, title, description, files}.'];
const MIME = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json',
  svg: 'image/svg+xml',
  png: 'image/png',
  txt: 'text/plain; charset=utf-8',
};
const encoder = new TextEncoder();
const streams = new Set();
let latest = null;
let database = null;

const open = () => {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
};

const transact = async (mode, work) => {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
};

const rows = () => transact('readonly', (store) => store.getAll());
const row = (id) => transact('readonly', (store) => store.get(id));
const save = (entry) => transact('readwrite', (store) => store.put(entry));
const drop = (id) => transact('readwrite', (store) => store.delete(id));

const describe = ({ id, title, description, registeredAt, port }) => ({ id, title, description, registeredAt, url: `sites/${id}/`, app: port ? { state: 'background', port } : { state: 'static', port: null } });
const servers = async () => (await rows()).map(describe);

const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { ...NO_STORE, 'content-type': 'application/json; charset=utf-8' } });
const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

const frame = (name, data) => encoder.encode(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);

const broadcast = (name, data) => {
  const bytes = frame(name, data);
  for (const stream of streams) {
    try {
      stream.enqueue(bytes);
    } catch {
      streams.delete(stream);
    }
  }
};

const events = async () => {
  const connected = { type: 'connected', servers: await servers() };
  let stream = null;
  const body = new ReadableStream({
    start(controller) {
      stream = controller;
      streams.add(controller);
      controller.enqueue(frame('webservers', connected));
    },
    cancel() {
      streams.delete(stream);
    },
  });
  return new Response(body, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' } });
};

const register = async (body) => {
  if (typeof body.id !== 'string' || !ID_PATTERN.test(body.id)) return json({ error: 'invalid webserver id' }, 400);
  const entry = { id: body.id, title: body.title ?? body.id, description: body.description ?? '', registeredAt: new Date().toISOString(), files: body.files ?? null, port: Number.isInteger(body.port) && body.port > 0 ? body.port : null };
  await save(entry);
  broadcast('registered', { id: entry.id, port: entry.port, files: entry.files });
  return json({ ok: true, entry: describe(entry) });
};

const unregister = async (body) => {
  const existing = await row(body.id);
  if (existing) await drop(body.id);
  broadcast('unregistered', { id: body.id });
  return json({ ok: existing !== undefined });
};

const decode = (data) => Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
const typeOf = (path) => MIME[path.split('.').pop()] ?? 'application/octet-stream';

const BRIDGE_TIMEOUT_MS = 20000;

const bridge = async (port, request, rest) => {
  const url = new URL(request.url);
  const [client] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (!client) return json({ error: 'no page is open to serve the background server' }, 503);
  const channel = new MessageChannel();
  const answer = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('the background server did not answer within ' + BRIDGE_TIMEOUT_MS / 1000 + ' s')), BRIDGE_TIMEOUT_MS);
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timer);
      if (data.ok) resolve(data.response);
      else reject(new Error(data.error));
    };
  });
  client.postMessage({ bridge: { port, method: request.method, path: '/' + rest + url.search, headers: Object.fromEntries(request.headers) } }, [channel.port2]);
  try {
    const response = await answer;
    return new Response(response.body ?? '', { status: response.status ?? 200, headers: response.headers ?? {} });
  } catch (error) {
    return json({ error: error.message }, 502);
  }
};

const site = async (id, rest, request) => {
  const entry = await row(id);
  if (!entry) return json({ error: 'unknown webserver' }, 404);
  if (entry.port) return bridge(entry.port, request, rest);
  const path = rest === '' || rest.endsWith('/') ? `${rest}index.html` : rest;
  const file = entry.files?.[path];
  if (!file && path === 'favicon.ico') return new Response(new Uint8Array(0), { headers: { 'content-type': 'image/x-icon', ...NO_STORE } });
  if (!file) return json({ error: 'not found' }, 404);
  const bytes = file.encoding === 'base64' ? decode(file.data) : file.data;
  return new Response(bytes, { headers: { 'content-type': typeOf(path), ...NO_STORE } });
};

const toolDescriptions = [
  { name: 'thebird_pane', description: 'Read the last lines of the thebird terminal screen from the latest page snapshot (read-only).', inputSchema: { type: 'object', properties: { lines: { type: 'number', minimum: 1, maximum: MAX_LINES } }, additionalProperties: false } },
  { name: 'thebird_run', description: 'Read the latest run snapshot: busy state, current command, cwd, last exit code, engine states and fx status (read-only).', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'thebird_ports', description: 'List the apps and open ports that the Node app supervisor reports (read-only).', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
];

const isFresh = () => latest !== null && Date.now() - latest.updatedAt <= FRESH_MS;

const paneTool = (args) => {
  const pane = latest?.pane ?? {};
  const screen = Array.isArray(pane.lines) ? pane.lines.map(String) : [];
  const count = Number.isFinite(args.lines) ? Math.min(MAX_LINES, Math.max(1, Math.trunc(args.lines))) : DEFAULT_LINES;
  return { updatedAt: latest?.updatedAt ?? null, current: isFresh(), stale: !isFresh(), cols: pane.cols ?? null, rows: pane.rows ?? null, cursor: pane.cursor ?? null, lines: screen.slice(-count) };
};

const runTool = () => {
  if (latest === null) return { updatedAt: null, current: false, stale: true };
  return { ...(latest.run ?? {}), updatedAt: latest.updatedAt, current: isFresh(), stale: !isFresh(), ...(latest.fx === undefined ? {} : { fx: latest.fx }) };
};

const portsTool = async () => ({ apps: await servers() });

const toolHandlers = { thebird_pane: paneTool, thebird_run: runTool, thebird_ports: portsTool };

const rpc = async (message) => {
  const id = message.id ?? null;
  if (message.method === 'initialize') return { jsonrpc: '2.0', id, result: { protocolVersion: PROTOCOL_VERSION, serverInfo: SERVER_INFO, capabilities: { tools: {} } } };
  if (message.method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: toolDescriptions } };
  if (message.method === 'tools/call') {
    const name = message.params?.name;
    if (typeof name !== 'string' || !Object.hasOwn(toolHandlers, name)) return rpcError(id, -32602, 'unknown tool: ' + String(name));
    const value = await toolHandlers[name](message.params.arguments ?? {});
    return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(value) }] } };
  }
  return rpcError(id, -32601, 'method not found: ' + message.method);
};

const parseBody = (text) => {
  try {
    return JSON.parse(text || '{}');
  } catch {
    return null;
  }
};

const mirror = (url, method, text) => fetch(url, { method, headers: { 'content-type': 'application/json' }, body: text }).catch(() => {});

export async function serveThebird(request, path, mirrored) {
  const write = request.method !== 'GET' && request.method !== 'HEAD';
  const text = write ? await request.text() : '';
  const body = write ? parseBody(text) : null;
  if (write && body === null) return json({ error: 'request body is not JSON' }, 400);
  const mirrorWrite = (response) => {
    if (mirrored && write) mirror(request.url, request.method, text);
    return response;
  };
  const [head, ...rest] = path.split('/');
  if (path === 'state') {
    if (request.method === 'GET') return json(latest ?? {});
    latest = { ...body, updatedAt: Date.now() };
    return mirrorWrite(json({ ok: true }));
  }
  if (path === 'registry') {
    if (request.method === 'GET') return json({ version: 1, servers: await servers(), prompts: PROMPTS });
    if (request.method === 'POST') return mirrorWrite(await register(body));
    if (request.method === 'DELETE') return mirrorWrite(await unregister(body));
  }
  if (path === 'events' && request.method === 'GET') return events();
  if (path === 'progress' && request.method === 'POST') {
    broadcast('progress', body);
    return mirrorWrite(json({ ok: true, progress: body }));
  }
  if (path === 'mcp' && request.method === 'GET') return json({ version: 1, endpoints: (await servers()).map((server) => `__thebird/mcp/${server.id}`) });
  if (path === 'mcp/thebird') {
    if (request.method === 'GET') return json({ version: 1, name: 'thebird', transport: 'json-rpc-post', endpoint: '__thebird/mcp/thebird', tools: toolDescriptions.map(({ name, description }) => ({ name, description })) });
    if (request.method === 'POST') return json(await rpc(body));
  }
  if (head === 'sites' && rest.length > 0 && request.method === 'GET') return site(rest[0], rest.slice(1).join('/'), request);
  return json({ error: `not available in the Pages build: ${path}` }, 501);
}

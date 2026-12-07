const SHIM_SOURCE = String.raw`const http = require('http');
const https = require('https');
const { EventEmitter } = require('events');
const pending = new Map();
let nextId = 1;
let buffer = '';
const DROPPED = new Set(['host', 'connection', 'content-length', 'user-agent', 'accept-encoding', 'transfer-encoding', 'te', 'upgrade', 'keep-alive', 'expect', 'via']);
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  let end = buffer.indexOf('\n');
  while (end >= 0) {
    const reply = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if (reply.kind === 'in') { dispatchIncoming(reply); end = buffer.indexOf('\n'); continue; }
    const settle = pending.get(reply.id);
    pending.delete(reply.id);
    process.stderr.write('SHIM trace reply ' + reply.id + ' status ' + reply.status + ' error ' + (reply.error || '') + '\n');
    if (settle) settle(reply);
    end = buffer.indexOf('\n');
  }
  if (pending.size === 0 && servers.size === 0) { process.stderr.write('SHIM trace pause\n'); process.stdin.unref?.();
  try { process.stdin.pause(); } catch (error) { process.stderr.write('SHIM trace pause failed ' + error.message + '\n'); } }
});
process.stdin.pause();
process.stdin.unref?.();
process.on('uncaughtException', (error) => { process.stderr.write('SHIM uncaught ' + ((error && error.stack) || error) + '\n'); process.exit(1); });
process.on('unhandledRejection', (error) => { process.stderr.write('SHIM unhandled ' + ((error && error.stack) || error) + '\n'); });
const fakeSocket = () => ({ remoteAddress: '', encrypted: true, setTimeout() { return this; }, setKeepAlive() { return this; }, setNoDelay() { return this; }, on() { return this; }, once() { return this; }, emit() { return false; }, destroy() { return this; }, ref() { return this; }, unref() { return this; } });
const roundTrip = (request) => new Promise((resolve) => {
  const id = nextId++;
  pending.set(id, resolve);
  process.stderr.write('SHIM trace resume ' + id + '\n');
  process.stdin.ref?.();
  try { process.stdin.resume(); } catch (error) { process.stderr.write('SHIM trace resume failed ' + error.message + '\n'); }
  process.stderr.write('SHIM trace request ' + id + ' ' + request.method + ' ' + request.url + '\n');
  process.stdout.write('HTTPREQ ' + JSON.stringify(Object.assign({ id }, request)) + '\n');
});
const hostOf = (options) => (options.hostname || options.host || 'localhost').replace(/:\d+$/, '');
const urlOf = (protocol, options) => {
  if (typeof options === 'string') return options;
  if (options && typeof options.href === 'string') return options.href;
  const port = options.port ? ':' + options.port : '';
  return (options.protocol || protocol) + '//' + hostOf(options) + port + (options.path || '/');
};
class ClientRequest extends EventEmitter {
  constructor(url, options, callback) {
    super();
    this.url = url;
    this.method = String(options.method || 'GET').toUpperCase();
    this.headers = Object.assign({}, options.headers || {});
    this.chunks = [];
    this.finished = false;
    if (callback) this.once('response', callback);
    process.nextTick(() => this.emit('socket', fakeSocket()));
  }
  setHeader(name, value) { this.headers[String(name).toLowerCase()] = value; }
  getHeader(name) { return this.headers[String(name).toLowerCase()]; }
  removeHeader(name) { delete this.headers[String(name).toLowerCase()]; }
  setTimeout() { return this; }
  setNoDelay() { return this; }
  setSocketKeepAlive() { return this; }
  write(chunk, encoding, callback) {
    if (typeof encoding === 'function') { callback = encoding; encoding = undefined; }
    if (chunk) this.chunks.push(Buffer.from(chunk, encoding));
    if (callback) callback();
    return true;
  }
  end(chunk, encoding, callback) {
    if (typeof chunk === 'function') { callback = chunk; chunk = undefined; }
    if (typeof encoding === 'function') { callback = encoding; encoding = undefined; }
    if (chunk) this.chunks.push(Buffer.from(chunk, encoding));
    if (this.finished) return this;
    this.finished = true;
    const headers = {};
    for (const [key, value] of Object.entries(this.headers)) if (!DROPPED.has(key)) headers[key] = String(value);
    const body = this.chunks.length ? Buffer.concat(this.chunks).toString('base64') : '';
    roundTrip({ method: this.method, url: this.url, headers, body }).then((reply) => {
      if (reply.error) {
        const error = new Error(reply.error);
        error.code = 'ECONNRESET';
        this.emit('error', error);
        return;
      }
      const response = new (require('stream').Readable)({ read() {} });
      response.statusCode = reply.status;
      response.statusMessage = reply.statusText || '';
      response.headers = reply.headers;
      response.rawHeaders = Object.entries(reply.headers).flat();
      response.url = this.url;
      response.socket = fakeSocket();
      response.connection = response.socket;
      response.complete = true;
      response.trailers = {};
      response.rawTrailers = [];
      response.httpVersion = '1.1';
      response.httpVersionMajor = 1;
      response.httpVersionMinor = 1;
      response.readable = true;
      response.push(Buffer.from(reply.body, 'base64'));
      response.push(null);
      response.once('end', () => { process.stderr.write('SHIM trace end ' + this.url + '\n'); response.emit('close'); });
      this.emit('response', response);
    });
    if (callback) callback();
    return this;
  }
  abort() { this.destroyed = true; }
  destroy() { this.destroyed = true; return this; }
}
class Agent {
  constructor(options) { this.options = options || {}; }
}
const requestFor = (protocol) => (input, options, callback) => {
  if (typeof options === 'function') { callback = options; options = undefined; }
  const isUrl = typeof input === 'string' || (input && typeof input.href === 'string');
  const opts = isUrl ? (options || {}) : input;
  return new ClientRequest(urlOf(protocol, input), opts, callback);
};
const getFor = (protocol) => (input, options, callback) => {
  const request = requestFor(protocol)(input, options, callback);
  request.end();
  return request;
};
const servers = new Map();
const serverFor = (handler) => ({ handler, listen(port, callback) { servers.set(Number(port), handler); process.stdout.write('HTTPLISTEN ' + JSON.stringify({ port: Number(port) }) + '\n'); process.stdin.ref?.(); try { process.stdin.resume(); } catch (error) { process.stderr.write('SHIM listen resume failed ' + error.message + '\n'); } if (callback) callback(); return this; }, close(callback) { if (callback) callback(); return this; }, address() { return { port: null }; }, on() { return this; }, once() { return this; } });
http.createServer = (...args) => serverFor(typeof args[args.length - 1] === 'function' ? args[args.length - 1] : undefined);
const dispatchIncoming = (msg) => {
  const handler = servers.get(Number(msg.port));
  const req = new EventEmitter();
  req.method = msg.method;
  req.url = msg.url;
  req.headers = msg.headers || {};
  req.httpVersion = '1.1';
  req.socket = fakeSocket();
  const res = new EventEmitter();
  res.statusCode = 200;
  res.headers = {};
  res.body = '';
  res.socket = req.socket;
  res.setHeader = (name, value) => { res.headers[String(name).toLowerCase()] = value; return res; };
  res.getHeader = (name) => res.headers[String(name).toLowerCase()];
  res.writeHead = (code, headers) => { res.statusCode = code; Object.assign(res.headers, headers || {}); return res; };
  res.write = (chunk) => { res.body += String(chunk); return true; };
  res.end = (chunk) => { if (chunk !== undefined) res.body += String(chunk); process.stdout.write('HTTPOUT ' + JSON.stringify({ id: msg.id, status: res.statusCode, headers: res.headers, body: res.body }) + '\n'); return res; };
  if (!handler) { res.statusCode = 404; res.end('no server on this port'); return; }
  handler(req, res);
  setImmediate(() => { if (msg.body) req.emit('data', msg.body); req.emit('end'); });
};
for (const [mod, protocol] of [[https, 'https:'], [http, 'http:']]) {
  mod.request = requestFor(protocol);
  mod.get = getFor(protocol);
  mod.Agent = Agent;
  mod.globalAgent = new Agent();
}
`;

export const SHIM_PATH = '/workspace/.thebird/runtime/edge-http-shim.cjs';

export { SHIM_SOURCE };

const FORBIDDEN_REPLY = /^(content-encoding|content-length|transfer-encoding)$/i;

const acceptValue = (value) => (/["():<>?@[\\\]{}]/.test(String(value)) ? '*/*' : String(value));

const SAFE_REQUEST_HEADERS = new Set(['accept', 'accept-language', 'content-language', 'content-type']);

export const safeRequestHeaders = (headers = {}) => {
  const kept = {};
  for (const [key, value] of Object.entries(headers)) {
    const name = key.toLowerCase();
    if (SAFE_REQUEST_HEADERS.has(name)) kept[name] = name === 'accept' ? acceptValue(value) : String(value);
  }
  return kept;
};

const bytesToBase64 = (bytes) => {
  let text = '';
  for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...bytes.subarray(at, at + 8192));
  return btoa(text);
};

const base64ToBytes = (encoded) => Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));

const TARBALL = /\/-\/[^/?#]+\.tgz(?:[?#]|$)/;
const TARBALL_CACHE = 'thebird-npm-tarballs';

export const handleHttpRequest = async (request, fetchImpl = fetch, cacheStore = globalThis.caches) => {
  try {
    const headers = new Headers(safeRequestHeaders(request.headers));
    const init = { method: request.method, headers, redirect: 'follow' };
    if (request.body && request.method !== 'GET' && request.method !== 'HEAD') init.body = base64ToBytes(request.body);
    const cache = cacheStore && request.method === 'GET' && TARBALL.test(request.url) ? await cacheStore.open(TARBALL_CACHE) : null;
    const began = performance.now();
    const hit = cache ? await cache.match(request.url) : undefined;
    const response = hit ?? await fetchImpl(request.url, init);
    const fetched = performance.now();
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (cache && !hit && response.ok) await cache.put(request.url, new Response(bytes.slice(), { status: 200, headers: { 'content-type': response.headers.get('content-type') ?? 'application/octet-stream' } }));
    const read = performance.now();
    const replyHeaders = {};
    response.headers.forEach((value, key) => {
      if (!FORBIDDEN_REPLY.test(key)) replyHeaders[key] = value;
    });
    const body = bytesToBase64(bytes);
    const encoded = performance.now();
    return { id: request.id, status: response.status, statusText: response.statusText, headers: replyHeaders, body, timing: { fetchMs: Math.round(fetched - began), readMs: Math.round(read - fetched), encodeMs: Math.round(encoded - read) } };
  } catch (error) {
    return { id: request.id, error: String(error?.message ?? error) };
  }
};

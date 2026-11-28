import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { once } from 'node:events';
import { WISP_PATH, classify, handleWispUpgrade } from '../src/wisp.js';
import { startRelay } from '../src/relay.js';

const TYPE = { connect: 1, data: 2, continue: 3, close: 4 };
const REASON_BLOCKED = 0x48;

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
const closeServer = (server) => new Promise((resolve) => { server.closeAllConnections?.(); server.close(() => resolve()); });

const packet = (type, stream, payload = Buffer.alloc(0)) => {
  const head = Buffer.alloc(5);
  head[0] = type;
  head.writeUInt32LE(stream, 1);
  return Buffer.concat([head, payload]);
};

const connectPayload = (host, port) => {
  const head = Buffer.alloc(3);
  head[0] = 1;
  head.writeUInt16LE(port, 1);
  return Buffer.concat([head, Buffer.from(host)]);
};

const wispClient = async (url) => {
  const socket = new WebSocket(url);
  socket.binaryType = 'arraybuffer';
  const queue = [];
  const waiting = [];
  socket.onmessage = (event) => {
    const bytes = Buffer.from(event.data);
    const reader = waiting.shift();
    if (reader) reader(bytes);
    else queue.push(bytes);
  };
  await once(socket, 'open');
  return {
    send: (type, stream, payload) => socket.send(packet(type, stream, payload)),
    next: () => (queue.length ? Promise.resolve(queue.shift()) : new Promise((resolve) => waiting.push(resolve))),
    close: () => socket.close(),
  };
};

const upgradeStatus = (port, headers) => new Promise((resolve) => {
  const req = request({ host: '127.0.0.1', port, path: WISP_PATH, headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==', ...headers } });
  req.on('upgrade', (res, socket) => { socket.destroy(); resolve(res.statusCode); });
  req.on('response', (res) => { res.resume(); resolve(res.statusCode); });
  req.end();
});

const hosts = (policy) => {
  const server = createServer();
  server.on('upgrade', (req, socket, head) => handleWispUpgrade(req, socket, head, { policy }));
  return server;
};

let echo;
let echoPort;
let open;
let openPort;
let closed;
let closedPort;

before(async () => {
  echo = createNetServer((socket) => socket.pipe(socket));
  echoPort = await listen(echo);
  open = hosts({ loopback: true, private: true });
  openPort = await listen(open);
  closed = hosts({ loopback: false, private: false });
  closedPort = await listen(closed);
});

after(async () => {
  await Promise.all([closeServer(echo), closeServer(open), closeServer(closed)]);
});

test('classify names loopback, private, link-local and public addresses for both families', () => {
  const table = { '127.0.0.1': 'loopback', '10.1.2.3': 'private', '172.16.0.1': 'private', '172.32.0.1': 'public', '192.168.1.1': 'private', '169.254.169.254': 'link-local', '0.0.0.0': 'unspecified', '93.184.216.34': 'public', '::1': 'loopback', 'fe80::1': 'link-local', 'fd00::1': 'private', '::ffff:127.0.0.1': 'loopback', '2606:4700::1111': 'public' };
  for (const [address, kind] of Object.entries(table)) assert.equal(classify(address), kind, address);
});

test('the server opens with a CONTINUE on stream 0 that carries its buffer size', async () => {
  const client = await wispClient(`ws://127.0.0.1:${openPort}${WISP_PATH}`);
  const first = await client.next();
  assert.equal(first[0], TYPE.continue);
  assert.equal(first.readUInt32LE(1), 0);
  assert.equal(first.readUInt32LE(5), 128);
  client.close();
});

test('a TCP stream to an allowed address echoes a 1 MiB payload back whole', async () => {
  const client = await wispClient(`ws://127.0.0.1:${openPort}${WISP_PATH}`);
  await client.next();
  client.send(TYPE.connect, 7, connectPayload('127.0.0.1', echoPort));
  const body = Buffer.alloc(1024 * 1024, 0x61);
  for (let offset = 0; offset < body.length; offset += 16384) client.send(TYPE.data, 7, body.subarray(offset, offset + 16384));
  let received = 0;
  while (received < body.length) {
    const message = await client.next();
    if (message[0] === TYPE.data && message.readUInt32LE(1) === 7) received += message.length - 5;
  }
  assert.equal(received, body.length);
  client.close();
});

test('the default policy blocks loopback, and link-local is blocked even when everything else is allowed', async () => {
  const shut = await wispClient(`ws://127.0.0.1:${closedPort}${WISP_PATH}`);
  await shut.next();
  shut.send(TYPE.connect, 1, connectPayload('127.0.0.1', echoPort));
  const refused = await shut.next();
  assert.equal(refused[0], TYPE.close);
  assert.equal(refused[5], REASON_BLOCKED);
  shut.close();
  const wide = await wispClient(`ws://127.0.0.1:${openPort}${WISP_PATH}`);
  await wide.next();
  wide.send(TYPE.connect, 2, connectPayload('169.254.169.254', 80));
  const metadata = await wide.next();
  assert.equal(metadata[0], TYPE.close);
  assert.equal(metadata[5], REASON_BLOCKED);
  wide.close();
});

test('a cross-origin upgrade is refused, and a same-origin one is accepted', async () => {
  assert.equal(await upgradeStatus(openPort, { origin: 'http://evil.example' }), 403);
  assert.equal(await upgradeStatus(openPort, { origin: `http://127.0.0.1:${openPort}` }), 101);
});

test('the relay serves the WISP route, and a stream through it reaches an allowed loopback target', async () => {
  process.env.THEBIRD_WISP_ALLOW_LOOPBACK = '1';
  const relay = await startRelay({ port: 0, log: () => {} });
  try {
    const client = await wispClient(relay.url.replace('http:', 'ws:') + WISP_PATH.slice(1));
    await client.next();
    client.send(TYPE.connect, 3, connectPayload('127.0.0.1', echoPort));
    client.send(TYPE.data, 3, Buffer.from('through-the-relay'));
    const reply = await client.next();
    assert.equal(reply[0], TYPE.data);
    assert.equal(reply.subarray(5).toString(), 'through-the-relay');
    client.close();
  } finally {
    delete process.env.THEBIRD_WISP_ALLOW_LOOPBACK;
    await relay.close();
  }
});

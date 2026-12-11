import { createHash } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { connect, isIP } from 'node:net';

export const WISP_PATH = '/__thebird/wisp';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const BUFFER_PACKETS = 128;
const CONTINUE_EVERY = 32;
const MAX_MESSAGE_BYTES = 4 * 1024 * 1024;
const PACKET = { connect: 1, data: 2, continue: 3, close: 4 };
const REASON = { voluntary: 0x02, networkError: 0x03, invalid: 0x41, unreachable: 0x42, refused: 0x44, blocked: 0x48 };
const OPCODE = { continuation: 0, text: 1, binary: 2, close: 8, ping: 9, pong: 10 };

const dotted = (address) => address.split('.').map(Number);

export function classify(address) {
  if (isIP(address) === 4) {
    const [first, second] = dotted(address);
    if (first === 0) return 'unspecified';
    if (first === 127) return 'loopback';
    if (first === 169 && second === 254) return 'link-local';
    if (first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168) || (first === 100 && second >= 64 && second <= 127)) return 'private';
    return 'public';
  }
  const lower = address.toLowerCase();
  if (lower === '::1') return 'loopback';
  if (lower === '::') return 'unspecified';
  if (lower.startsWith('::ffff:') && isIP(lower.slice(7)) === 4) return classify(lower.slice(7));
  if (/^fe[89ab]/.test(lower)) return 'link-local';
  if (/^f[cd]/.test(lower)) return 'private';
  return 'public';
}

const parsePortRanges = (text = '') => text.split(',').map((part) => part.trim()).filter(Boolean).map((part) => {
  const [low, high = low] = part.split('-').map(Number);
  return [low, high];
}).filter(([low, high]) => Number.isInteger(low) && Number.isInteger(high) && low >= 1 && high <= 65535 && low <= high);

export const defaultPolicy = (env = process.env) => ({
  loopback: env.THEBIRD_WISP_ALLOW_LOOPBACK === '1',
  localPorts: parsePortRanges(env.THEBIRD_WISP_ALLOW_LOCAL_PORTS),
  private: env.THEBIRD_WISP_ALLOW_PRIVATE === '1',
});

const onLocalPort = (policy, port) => (policy.localPorts ?? []).some(([low, high]) => port >= low && port <= high);

export const permitted = (kind, policy, port) => kind === 'public'
  || (kind === 'loopback' && (policy.loopback || onLocalPort(policy, port)))
  || (kind === 'private' && (policy.private || onLocalPort(policy, port)));

const frame = (opcode, payload) => {
  const length = payload.length;
  const header = length < 126 ? Buffer.from([0x80 | opcode, length]) : length < 65536 ? Buffer.from([0x80 | opcode, 126, length >> 8, length & 255]) : Buffer.concat([Buffer.from([0x80 | opcode, 127]), Buffer.alloc(8)]);
  if (length >= 65536) header.writeBigUInt64BE(BigInt(length), 2);
  return Buffer.concat([header, payload]);
};

const packet = (type, stream, payload = Buffer.alloc(0)) => {
  const head = Buffer.alloc(5);
  head[0] = type;
  head.writeUInt32LE(stream, 1);
  return Buffer.concat([head, payload]);
};

const CONTINUE_PAYLOAD = Buffer.alloc(4);
CONTINUE_PAYLOAD.writeUInt32LE(BUFFER_PACKETS);

const sameOrigin = (req) => {
  const origin = req.headers.origin;
  return origin === undefined || origin === `http://${req.headers.host}` || origin === `https://${req.headers.host}`;
};

export function handleWispUpgrade(req, socket, head, { policy = defaultPolicy(), resolve = (host) => lookup(host).then((entry) => entry.address) } = {}) {
  const key = req.headers['sec-websocket-key'];
  if (req.method !== 'GET' || String(req.headers.upgrade).toLowerCase() !== 'websocket' || !key || req.headers['sec-websocket-version'] !== '13') return socket.end('HTTP/1.1 400 Bad Request\r\nconnection: close\r\n\r\n');
  if (!sameOrigin(req)) return socket.end('HTTP/1.1 403 Forbidden\r\nconnection: close\r\n\r\n');
  const accept = createHash('sha1').update(key + GUID).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nupgrade: websocket\r\nconnection: Upgrade\r\nsec-websocket-accept: ${accept}\r\n\r\n`);
  const streams = new Map();
  let pending = head?.length ? Buffer.from(head) : Buffer.alloc(0);
  let message = [];
  let messageBytes = 0;
  let messageOpcode = 0;
  let open = true;
  const send = (opcode, payload) => { if (open && !socket.destroyed) socket.write(frame(opcode, payload)); };
  const sendPacket = (type, stream, payload) => send(OPCODE.binary, packet(type, stream, payload));
  const closeStream = (id, reason) => {
    const entry = streams.get(id);
    if (!entry) return;
    streams.delete(id);
    entry.target?.destroy();
    sendPacket(PACKET.close, id, Buffer.from([reason]));
  };
  const openStream = async (id, payload) => {
    if (payload.length < 3 || payload[0] !== 1) return sendPacket(PACKET.close, id, Buffer.from([REASON.invalid]));
    const port = payload.readUInt16LE(1);
    const host = payload.subarray(3).toString('utf8');
    const entry = { target: null, received: 0, blocked: false };
    streams.set(id, entry);
    let address;
    try {
      address = isIP(host) ? host : await resolve(host);
    } catch {
      return closeStream(id, REASON.unreachable);
    }
    if (!streams.has(id)) return;
    if (port === 0 || !permitted(classify(address), policy, port)) return closeStream(id, REASON.blocked);
    entry.target = connect({ host: address, port });
    entry.target.on('data', (chunk) => sendPacket(PACKET.data, id, chunk));
    entry.target.on('end', () => closeStream(id, REASON.voluntary));
    entry.target.on('error', (error) => closeStream(id, error.code === 'ECONNREFUSED' ? REASON.refused : REASON.networkError));
    entry.target.on('drain', () => { if (entry.blocked) { entry.blocked = false; sendPacket(PACKET.continue, id, CONTINUE_PAYLOAD); } });
  };
  const onPacket = (bytes) => {
    if (bytes.length < 5) return;
    const type = bytes[0];
    const id = bytes.readUInt32LE(1);
    const payload = bytes.subarray(5);
    if (type === PACKET.connect) return void openStream(id, payload);
    const entry = streams.get(id);
    if (!entry) return;
    if (type === PACKET.close) {
      streams.delete(id);
      return void entry.target?.destroy();
    }
    if (type !== PACKET.data || !entry.target) return;
    entry.received += 1;
    const flushed = entry.target.write(payload);
    if (!flushed) entry.blocked = true;
    else if (entry.received % CONTINUE_EVERY === 0) sendPacket(PACKET.continue, id, CONTINUE_PAYLOAD);
  };
  const end = () => {
    if (!open) return;
    open = false;
    for (const entry of streams.values()) entry.target?.destroy();
    streams.clear();
    socket.destroy();
  };
  const onFrame = (fin, opcode, payload) => {
    if (opcode === OPCODE.close) {
      send(OPCODE.close, payload.subarray(0, 2));
      return end();
    }
    if (opcode === OPCODE.ping) return send(OPCODE.pong, payload);
    if (opcode === OPCODE.pong) return;
    if (opcode !== OPCODE.continuation) {
      message = [];
      messageBytes = 0;
      messageOpcode = opcode;
    }
    message.push(payload);
    messageBytes += payload.length;
    if (messageBytes > MAX_MESSAGE_BYTES) return end();
    if (!fin) return;
    const whole = Buffer.concat(message);
    message = [];
    messageBytes = 0;
    if (messageOpcode === OPCODE.binary) onPacket(whole);
  };
  const drain = () => {
    for (;;) {
      if (pending.length < 2) return;
      const fin = (pending[0] & 0x80) !== 0;
      const opcode = pending[0] & 0x0f;
      const masked = (pending[1] & 0x80) !== 0;
      let length = pending[1] & 0x7f;
      let offset = 2;
      if (length === 126) {
        if (pending.length < 4) return;
        length = pending.readUInt16BE(2);
        offset = 4;
      } else if (length === 127) {
        if (pending.length < 10) return;
        length = Number(pending.readBigUInt64BE(2));
        offset = 10;
      }
      if (!masked || length > MAX_MESSAGE_BYTES) return end();
      if (pending.length < offset + 4 + length) return;
      const mask = pending.subarray(offset, offset + 4);
      const payload = Buffer.from(pending.subarray(offset + 4, offset + 4 + length));
      for (let index = 0; index < payload.length; index += 1) payload[index] ^= mask[index & 3];
      pending = pending.subarray(offset + 4 + length);
      onFrame(fin, opcode, payload);
      if (!open) return;
    }
  };
  socket.on('data', (chunk) => { pending = pending.length ? Buffer.concat([pending, chunk]) : chunk; drain(); });
  socket.on('close', end);
  socket.on('error', end);
  sendPacket(PACKET.continue, 0, CONTINUE_PAYLOAD);
  drain();
}

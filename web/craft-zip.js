const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

const decoder = new TextDecoder('utf-8');

const findEnd = (view) => {
  for (let at = view.byteLength - 22; at >= Math.max(0, view.byteLength - 22 - 65557); at -= 1) {
    if (view.getUint32(at, true) === EOCD) return at;
  }
  throw new Error('not a zip: no end of central directory');
};

const inflate = async (bytes) => {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

export const listZip = (bytes) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = findEnd(view);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const entries = [];
  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(at, true) !== CENTRAL) throw new Error('corrupt central directory');
    const method = view.getUint16(at + 10, true);
    const compressedSize = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const offset = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    entries.push({ name, method, compressedSize, size, offset });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
};

export const readZipEntry = async (bytes, entry) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(entry.offset, true) !== LOCAL) throw new Error('corrupt local header for ' + entry.name);
  const nameLength = view.getUint16(entry.offset + 26, true);
  const extraLength = view.getUint16(entry.offset + 28, true);
  const start = entry.offset + 30 + nameLength + extraLength;
  const data = bytes.subarray(start, start + entry.compressedSize);
  if (entry.method === 0) return new Uint8Array(data);
  if (entry.method === 8) return inflate(data);
  throw new Error('unsupported zip method ' + entry.method + ' for ' + entry.name);
};

export const unzipAll = async (bytes, { keep = () => true } = {}) => {
  const files = new Map();
  for (const entry of listZip(bytes)) {
    if (entry.name.endsWith('/') || !keep(entry.name)) continue;
    files.set(entry.name, await readZipEntry(bytes, entry));
  }
  return files;
};

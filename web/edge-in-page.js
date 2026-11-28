import init, { decompress } from './vendor/brotli/brotli_dec_wasm.js';

const BASE = new URL('./vendor/edge/', import.meta.url);
const WISP_PATH = '/__thebird/wisp';

const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

const readAll = async (response, expected) => {
  const reader = response.body.getReader();
  const whole = new Uint8Array(expected);
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    whole.set(value, length);
    length += value.length;
  }
  if (length !== expected) throw new Error(`edge engine arrived as ${length} bytes, expected ${expected}`);
  return whole;
};

const wispUrl = () => new URL(WISP_PATH, location.href).href.replace(/^http/, 'ws');

const status = { state: 'idle', marks: {}, bytes: {}, requests: 0 };

const mark = (name) => {
  status.marks[name] = Math.round(performance.now());
};

const publish = (state) => {
  status.state = state;
  document.body.dataset.edge = state;
};

const load = async () => {
  publish('loading');
  mark('start');
  const manifest = await (await fetch(new URL('manifest.json', BASE), { cache: 'no-cache' })).json();
  status.manifest = { engine: manifest.engine, package: manifest.package, sharedPin: manifest.sharedPin };
  const response = await fetch(new URL(manifest.engine.file, BASE));
  if (!response.ok) throw new Error(`edge engine answered ${response.status}`);
  status.requests += 1;
  const compressed = await readAll(response, manifest.engine.bytes);
  status.bytes.compressed = compressed.length;
  mark('fetched');
  await init();
  const webc = decompress(compressed);
  status.bytes.webc = webc.length;
  mark('decoded');
  if (hex(await crypto.subtle.digest('SHA-256', webc)) !== manifest.webc.sha256) throw new Error('edge engine does not match its pinned digest');
  mark('verified');
  const sdk = await import(new URL(`${manifest.sdk.dir}/dist/index.js`, BASE).href);
  mark('sdk');
  const wasmer = new sdk.Wasmer();
  const sandbox = await wasmer.sandboxes.create({ packages: [webc], network: { mode: 'wisp', url: wispUrl() } });
  mark('ready');
  status.run = async (args) => {
    const output = await sandbox.command('node', args).run();
    return { exitCode: output.exitCode, stdout: output.text(), stderr: output.stderr.text() };
  };
  publish('ready');
};

let started = null;

export function startEdge() {
  started ??= load().catch((error) => {
    status.error = String(error?.message ?? error);
    publish('failed');
  });
  status.ready = started;
  return started;
}

globalThis.THEBIRD_EDGE = status;

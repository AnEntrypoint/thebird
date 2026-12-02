import init, { decompress } from './vendor/brotli/brotli_dec_wasm.js';

const CACHE = 'thebird-fx-wasm';
const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

let brotliReady = null;
const brotli = () => {
  brotliReady ??= init({ module_or_path: new URL('./vendor/brotli/brotli_dec_wasm_bg.wasm', import.meta.url) }).then(() => decompress);
  return brotliReady;
};

const expectedDigest = async (name) => {
  const manifest = await fetch(new URL('./vendor/fx/manifest.json', import.meta.url), { cache: 'no-cache' }).then((response) => response.json());
  const entry = name === 'fx-term.wasm' ? manifest.term : manifest.wasm;
  return entry.sha256;
};

export async function fxWasm(url) {
  const name = String(url).split('/').pop();
  try {
    const digest = await expectedDigest(name);
    const cache = globalThis.caches ? await caches.open(CACHE) : null;
    const key = new URL(`./vendor/fx/${name}?sha256=${digest}`, import.meta.url).href;
    const cached = cache ? await cache.match(key) : undefined;
    if (cached) return cached;
    const compressed = await fetch(new URL(`./vendor/fx/${name}.br`, import.meta.url));
    if (!compressed.ok) return url;
    const bytes = (await brotli())(new Uint8Array(await compressed.arrayBuffer()));
    if (hex(await crypto.subtle.digest('SHA-256', bytes)) !== digest) return url;
    const response = new Response(bytes, { headers: { 'content-type': 'application/wasm' } });
    if (cache) await cache.put(key, response.clone());
    return response;
  } catch {
    return url;
  }
}

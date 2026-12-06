import init, { decompress } from './vendor/brotli/brotli_dec_wasm.js';

const MANIFEST = 'thebird-package.json';
const CACHE_PREFIX = 'thebird-site-';
const MANIFEST_ATTEMPTS = 3;

const digest = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
const scoped = (path, scope) => new URL(path, scope).href;

async function fetchManifest(scope) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(scoped(MANIFEST, scope), { cache: 'no-cache' }).catch(() => null);
    if (response?.ok) return response.json();
    if (response?.status === 404) return null;
    if (attempt === MANIFEST_ATTEMPTS) throw new Error('manifest ' + (response ? 'HTTP ' + response.status : 'network error'));
    await new Promise((ok) => setTimeout(ok, 250 * 2 ** (attempt - 1)));
  }
}

async function run(scope) {
  const manifest = await fetchManifest(scope);
  if (!manifest) throw new Error('the site package manifest is missing');
  const packageUrl = scoped(manifest.package.split('/').pop(), scope);
  const cache = await caches.open(CACHE_PREFIX + manifest.packageSha256);
  let response = await cache.match(packageUrl);
  if (!response) {
    response = await fetch(packageUrl);
    if (!response.ok) throw new Error('package HTTP ' + response.status);
    await cache.put(packageUrl, response.clone());
  }
  const packed = new Uint8Array(await response.arrayBuffer());
  if (await digest(packed) !== manifest.packageSha256) throw new Error('package sha256 does not match the manifest');
  await init();
  const tar = decompress(packed);
  const bytes = tar.byteOffset === 0 && tar.byteLength === tar.buffer.byteLength ? tar.buffer : tar.slice().buffer;
  self.postMessage({ ok: true, tar: bytes, fileCount: manifest.fileCount }, [bytes]);
}

self.onmessage = ({ data }) => {
  run(data.scope).catch((error) => self.postMessage({ ok: false, error: String(error?.message ?? error) }));
};

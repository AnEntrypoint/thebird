const CACHE = 'thebird-edge-decoded-v1';

export const keyUrl = (key) => new URL(`./edge-cache/${encodeURIComponent(key)}`, globalThis.location?.href ?? 'https://thebird.invalid/').href;

const digestOf = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((byte) => byte.toString(16).padStart(2, '0')).join('');

export const openDecodedCache = async (caches = globalThis.caches) => (caches ? caches.open(CACHE) : null);

export const readDecoded = async (cache, key, sha256) => {
  if (!cache) return null;
  const hit = await cache.match(keyUrl(key));
  if (!hit) return null;
  const bytes = new Uint8Array(await hit.arrayBuffer());
  return (await digestOf(bytes)) === sha256 ? bytes : null;
};

export const writeDecoded = async (cache, key, bytes) => {
  if (!cache) return;
  await cache.put(keyUrl(key), new Response(bytes, { headers: { 'content-type': 'application/octet-stream' } }));
};

export const digestHex = digestOf;

import { unzipAll } from './craft-zip.js';

export const CACHE_NAME = 'thebird-craft-web-v2';
const RELAY_MANIFEST = '__thebird/craft-web/manifest.json';
const PAGES_MANIFEST = 'craft/manifest.json';

const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png', svg: 'image/svg+xml', ico: 'image/x-icon', ttf: 'font/ttf', otf: 'font/otf', woff2: 'font/woff2', txt: 'text/plain', md: 'text/markdown' };
const mimeOf = (name) => MIME[name.split('.').pop().toLowerCase()] ?? 'application/octet-stream';
const stripTopFolder = (name) => name.slice(name.indexOf('/') + 1);
const emit = (onStep, step, detail = {}) => onStep({ step, at: Date.now(), ...detail });

export const manifestSources = (root = new URL('../', import.meta.url)) => [
  { kind: 'relay', url: new URL(RELAY_MANIFEST, root).href, assetBase: new URL('__thebird/craft-web/', root).href },
  { kind: 'pages', url: new URL(PAGES_MANIFEST, root).href, assetBase: new URL('craft/', root).href },
];

export const loadManifest = async ({ fetchImpl = fetch, sources = manifestSources(), onStep = () => {} } = {}) => {
  let lastError = null;
  for (const source of sources) {
    emit(onStep, 'manifest-request', { source: source.kind, url: source.url });
    try {
      const response = await fetchImpl(source.url);
      if (!response.ok) throw new Error(source.kind + ' manifest HTTP ' + response.status);
      const manifest = await response.json();
      emit(onStep, 'manifest-ready', { source: source.kind, apps: Object.keys(manifest.apps ?? {}).length });
      return { manifest, source };
    } catch (error) {
      lastError = error;
      emit(onStep, 'manifest-failed', { source: source.kind, error: String(error.message ?? error) });
    }
  }
  throw new Error('no craft manifest answered: ' + (lastError?.message ?? 'unknown'));
};

const metaKey = (root, id) => root + id + '/meta.json';

const readMeta = async (cache, root, id) => {
  const hit = await cache.match(metaKey(root, id));
  return hit ? hit.json() : null;
};

const storeVersion = async (cache, root, id, version, files) => {
  const base = root + id + '/' + version + '/';
  for (const [name, bytes] of files) await cache.put(base + stripTopFolder(name), new Response(bytes, { headers: { 'content-type': mimeOf(name) } }));
  return base;
};

const dropVersion = async (cache, root, id, version) => {
  const base = root + id + '/' + version + '/';
  for (const key of (await cache.keys()).map((request) => new URL(request.url).pathname)) if (key.startsWith(base)) await cache.delete(key);
};

export const ensureCraftWeb = async (id, { fetchImpl = fetch, caches = globalThis.caches, cacheName = CACHE_NAME, sources, onStep = () => {} } = {}) => {
  const cache = await caches.open(cacheName);
  const root = '/' + cacheName + '/';
  const { manifest, source } = await loadManifest({ fetchImpl, sources, onStep });
  const latest = manifest.apps?.[id];
  if (!latest) throw new Error('the craft manifest has no web build for ' + id);
  const meta = await readMeta(cache, root, id);
  if (meta?.current === latest.version) {
    emit(onStep, 'served-from-cache', { id, version: meta.current, fetches: 0 });
    return { id, status: 'cached', version: meta.current, fetches: 0, root: root + id + '/' + meta.current + '/' };
  }
  emit(onStep, 'asset-request', { id, version: latest.version, source: source.kind });
  const response = await fetchImpl(source.assetBase + id + '/' + latest.file.split('/').pop());
  if (!response.ok) throw new Error(id + ': asset HTTP ' + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  emit(onStep, 'asset-received', { id, bytes: bytes.length });
  const files = await unzipAll(bytes);
  emit(onStep, 'unpacking', { id, files: files.size });
  const base = await storeVersion(cache, root, id, latest.version, files);
  emit(onStep, 'cached', { id, version: latest.version });
  if (!meta) {
    await cache.put(metaKey(root, id), new Response(JSON.stringify({ id, current: latest.version, pending: null }), { headers: { 'content-type': 'application/json' } }));
    return { id, status: 'fetched', version: latest.version, fetches: 1, root: base };
  }
  const pending = { id, current: meta.current, pending: latest.version };
  await cache.put(metaKey(root, id), new Response(JSON.stringify(pending), { headers: { 'content-type': 'application/json' } }));
  emit(onStep, 'switch-offered', { id, from: meta.current, to: latest.version });
  return { id, status: 'pending-switch', version: meta.current, pending: latest.version, fetches: 1, root: root + id + '/' + meta.current + '/' };
};

export const switchCraftWeb = async (id, { caches = globalThis.caches, cacheName = CACHE_NAME, onStep = () => {} } = {}) => {
  const cache = await caches.open(cacheName);
  const root = '/' + cacheName + '/';
  const meta = await readMeta(cache, root, id);
  if (!meta?.pending) return { id, status: 'nothing-pending', version: meta?.current ?? null };
  const previous = meta.current;
  await cache.put(metaKey(root, id), new Response(JSON.stringify({ id, current: meta.pending, pending: null }), { headers: { 'content-type': 'application/json' } }));
  await dropVersion(cache, root, id, previous);
  emit(onStep, 'switched', { id, version: meta.pending, removed: previous });
  return { id, status: 'switched', version: meta.pending, removed: previous };
};

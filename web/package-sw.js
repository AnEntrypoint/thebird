import init, { decompress } from './vendor/brotli/brotli_dec_wasm.js';
import { serveThebird } from './thebird-sw-routes.js';

const MANIFEST = 'thebird-package.json';
const CACHE_PREFIX = 'thebird-site-';
const MIME = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json',
  wasm: 'application/wasm',
  svg: 'image/svg+xml',
  png: 'image/png',
  txt: 'text/plain; charset=utf-8',
};
const NOT_PACKED = new Set([MANIFEST, 'thebird-package.tar.br']);
const RUNTIME_CACHE = 'thebird-site-runtime';
const MANIFEST_ATTEMPTS = 3;

const digest = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
const scoped = (path) => new URL(path, self.registration.scope).href;

function untar(tar, count) {
  const files = new Map();
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const field = (start, end) => new TextDecoder().decode(header.subarray(start, end)).replace(/\0.*$/s, '');
    const prefix = field(345, 500);
    const name = prefix ? `${prefix}/${field(0, 100)}` : field(0, 100);
    const size = parseInt(new TextDecoder().decode(header.subarray(124, 136)).replace(/[\0 ]/g, ''), 8);
    const body = tar.subarray(offset + 512, offset + 512 + size);
    files.set(name, body);
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  if (files.size !== count) throw new Error(`package holds ${files.size} files, the manifest says ${count}`);
  return files;
}

async function fetchManifest() {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(scoped(MANIFEST), { cache: 'no-cache' }).catch(() => null);
    if (response?.ok) return response.json();
    if (response?.status === 404) return null;
    if (attempt === MANIFEST_ATTEMPTS) throw new Error(`manifest ${response ? `HTTP ${response.status}` : 'network error'}`);
    await new Promise((ok) => setTimeout(ok, 250 * 2 ** (attempt - 1)));
  }
}

const TAR_CACHE = 'thebird-site-tars';
const tarKey = (manifest) => scoped(`thebird-package-${manifest.tarSha256}.tar`);

const loadInThread = async (manifest) => {
  const packageUrl = scoped(manifest.package.split('/').pop());
  const cacheName = `${CACHE_PREFIX}${manifest.packageSha256}`;
  const cache = await caches.open(cacheName);
  let response = await cache.match(packageUrl);
  if (!response) {
    response = await fetch(packageUrl);
    if (!response.ok) throw new Error(`package HTTP ${response.status}`);
    await cache.put(packageUrl, response.clone());
  }
  const packed = new Uint8Array(await response.arrayBuffer());
  if (await digest(packed) !== manifest.packageSha256) throw new Error('package sha256 does not match the manifest');
  await init();
  const tar = decompress(packed);
  if (await digest(tar) !== manifest.tarSha256) throw new Error('package tar sha256 does not match the manifest');
  return tar;
};

const loadInWorker = (manifest) => new Promise((resolve, reject) => {
  let worker;
  try {
    worker = new Worker(new URL('./package-sw-worker.js', import.meta.url), { type: 'module' });
  } catch (error) {
    reject(error);
    return;
  }
  worker.onmessage = ({ data }) => {
    worker.terminate();
    if (data?.ok) resolve(new Uint8Array(data.tar));
    else reject(new Error(data?.error ?? 'package worker failed'));
  };
  worker.onerror = (event) => {
    worker.terminate();
    reject(new Error(event.message || 'package worker failed'));
  };
  worker.postMessage({ scope: self.registration.scope });
});

const cleanupCaches = async (manifest) => {
  const keep = `${CACHE_PREFIX}${manifest.packageSha256}`;
  for (const name of await caches.keys()) {
    if (name.startsWith(CACHE_PREFIX) && name !== keep) await caches.delete(name);
  }
};

let readyFiles = null;
let loaded = null;
let packageStarted = false;

const loadPackage = () => {
  loaded ??= (async () => {
    const manifest = await fetchManifest();
    if (!manifest) return null;
    const tarCache = await caches.open(TAR_CACHE);
    const warm = await tarCache.match(tarKey(manifest));
    let tar = warm ? new Uint8Array(await warm.arrayBuffer()) : null;
    if (tar && (await digest(tar)) !== manifest.tarSha256) tar = null;
    if (!tar) {
      try {
        tar = await loadInWorker(manifest);
      } catch {
        tar = await loadInThread(manifest);
      }
      if (await digest(tar) !== manifest.tarSha256) throw new Error('package tar sha256 does not match the manifest');
      tarCache.put(tarKey(manifest), new Response(tar)).catch(() => {});
    }
    const files = untar(tar, manifest.fileCount);
    await cleanupCaches(manifest);
    readyFiles = files;
    return files;
  })().catch((error) => {
    loaded = null;
    throw error;
  });
  return loaded;
};

const startPackage = () => {
  if (packageStarted || readyFiles) return;
  packageStarted = true;
  loadPackage().catch(() => {
    packageStarted = false;
  });
};

const PACKAGE_WAIT_MS = 8000;

const packageWhenLoading = async () => {
  if (readyFiles) return readyFiles;
  startPackage();
  if (!loaded) return null;
  return Promise.race([
    loaded.catch(() => null),
    new Promise((resolve) => setTimeout(() => resolve(null), PACKAGE_WAIT_MS)),
  ]);
};

const isolated = (response) => {
  const headers = new Headers(response.headers);
  headers.set('cross-origin-opener-policy', 'same-origin');
  headers.set('cross-origin-embedder-policy', 'credentialless');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

const mimeFor = (path) => MIME[path.split('.').pop()] ?? 'application/octet-stream';

const runtimeCache = () => caches.open(RUNTIME_CACHE);

const cachedResponse = async (request) => {
  const cache = await runtimeCache();
  return cache.match(request, { ignoreVary: true });
};

const inFlight = new Map();

const rememberResponse = async (request, response) => {
  if (!response.ok || response.type !== 'basic') return;
  const copy = response.clone();
  const cache = await runtimeCache();
  await cache.put(request, copy);
};

const fetchShared = (request) => {
  const key = request.url;
  const existing = inFlight.get(key);
  if (existing) return existing.then((response) => response.clone());
  const loading = (async () => {
    const response = await fetch(request);
    await rememberResponse(request, response).catch(() => {});
    return response;
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, loading);
  return loading.then((response) => response.clone());
};

self.addEventListener('install', () => {
  caches.delete(RUNTIME_CACHE);
  self.skipWaiting();
});
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  await self.clients.claim();
  startPackage();
})()));
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope).pathname;
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scope)) return;
  const path = url.pathname.slice(scope.length);
  if (path === '__thebird' || path.startsWith('__thebird/') || path.startsWith('sites/')) {
    const route = path.startsWith('__thebird') ? path.slice('__thebird/'.length) : path;
    event.respondWith(serveThebird(event.request, route, scope === '/').then(isolated));
    return;
  }
  if (event.request.method !== 'GET') return;
  const file = path || 'index.html';
  if (NOT_PACKED.has(file)) return;
  event.respondWith((async () => {
    const files = await packageWhenLoading();
    const body = files?.get(file);
    if (body) return new Response(body, { headers: {
      'content-type': mimeFor(file),
      'cross-origin-opener-policy': 'same-origin',
      'cross-origin-embedder-policy': 'credentialless',
    } });
    const cached = await cachedResponse(event.request);
    if (cached) return isolated(cached);
    return isolated(await fetchShared(event.request));
  })());
});

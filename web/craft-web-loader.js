import { unzipAll } from './craft-zip.js';

export const CACHE_NAME = 'thebird-craft-web-v1';

const RELEASES = (id) => 'https://api.github.com/repos/storytold/' + id + '/releases?per_page=30';

const pickRelease = (id, releases) => {
  for (const release of releases) {
    if (release.draft || release.prerelease) continue;
    const version = String(release.tag_name ?? '').replace(/^v/, '');
    const asset = (release.assets ?? []).find((item) => item.name === id + '-web-' + version + '.zip');
    if (asset) return { version, url: asset.browser_download_url };
  }
  return null;
};

const stripTopFolder = (name) => name.slice(name.indexOf('/') + 1);

export const ensureCraftWeb = async (id, { fetchImpl = fetch, caches = globalThis.caches, cacheName = CACHE_NAME } = {}) => {
  const cache = await caches.open(cacheName);
  const releases = await (await fetchImpl(RELEASES(id), { headers: { accept: 'application/vnd.github+json' } })).json();
  const latest = pickRelease(id, releases);
  if (!latest) throw new Error('no stable release of storytold/' + id + ' has ' + id + '-web-<version>.zip');
  const root = '/' + cacheName + '/' + id + '/';
  const meta = await cache.match(root + 'meta.json');
  const current = meta ? await meta.json() : null;
  if (current?.version === latest.version) return { id, version: latest.version, status: 'cached', fetches: 0, root: root + latest.version + '/' };
  const response = await fetchImpl(latest.url);
  if (!response.ok) throw new Error('fetching ' + latest.url + ' failed: HTTP ' + response.status);
  const files = await unzipAll(new Uint8Array(await response.arrayBuffer()));
  const base = root + latest.version + '/';
  for (const [name, bytes] of files) {
    await cache.put(base + stripTopFolder(name), new Response(bytes, { headers: { 'content-type': mimeOf(name) } }));
  }
  for (const key of (await cache.keys()).map((request) => new URL(request.url).pathname)) {
    if (key.startsWith(root) && !key.startsWith(base) && !key.endsWith('meta.json')) await cache.delete(key);
  }
  await cache.put(root + 'meta.json', new Response(JSON.stringify({ id, version: latest.version, files: files.size }), { headers: { 'content-type': 'application/json' } }));
  return { id, version: latest.version, status: current ? 'refreshed' : 'fetched', fetches: 1, root: base };
};

const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png', svg: 'image/svg+xml', ico: 'image/x-icon', ttf: 'font/ttf', otf: 'font/otf', woff2: 'font/woff2', txt: 'text/plain', md: 'text/markdown' };
const mimeOf = (name) => MIME[name.split('.').pop().toLowerCase()] ?? 'application/octet-stream';

import { hydrate, readdirSync, readFileSync } from './shims/fs.js';
import { posix } from './shims/path.js';
import { endpoint, serverReady } from './thebird-base.js';

const WORKSPACE = '/workspace';
const CHUNK = 0x8000;

const toBase64 = (bytes) => {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += CHUNK) binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK));
  return btoa(binary);
};

const collectFiles = (root, prefix = '', files = {}) => {
  for (const entry of readdirSync(posix.join(root, prefix), { withFileTypes: true })) {
    const key = prefix + entry.name;
    if (entry.isDirectory()) collectFiles(root, `${key}/`, files);
    else if (entry.isFile()) files[key] = { encoding: 'base64', data: toBase64(new Uint8Array(readFileSync(posix.join(root, key)))) };
  }
  return files;
};

export async function publishWebserver({ id, title, description, dir }) {
  if (typeof dir !== 'string' || dir === '') throw new Error('publish needs the folder to publish, for example /workspace/ha');
  const root = posix.resolve(WORKSPACE, dir);
  await hydrate();
  const files = collectFiles(root);
  await serverReady();
  const response = await fetch(endpoint('registry'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id, title, description, files }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(text || `thebird registry: HTTP ${response.status}`);
  return JSON.parse(text);
}

const pageSites = () => (globalThis.THEBIRD_PAGE_SITES ??= {});

export const pageSiteList = () => Object.values(globalThis.THEBIRD_PAGE_SITES ?? {}).map((site) => ({ id: site.id, title: site.title, description: site.description, status: 'static', url: site.url, page: true }));

export async function publishToPage({ id, title, description, dir }) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error('publish needs an id made of lowercase letters, digits and dashes');
  if (typeof dir !== 'string' || dir === '') throw new Error('publish needs the folder to publish, for example /workspace/ha');
  const root = posix.resolve(WORKSPACE, dir);
  await hydrate();
  const files = collectFiles(root);
  if (typeof files['index.html'] === 'undefined') throw new Error('publish needs an index.html in ' + root);
  const bytes = new Uint8Array(atob(files['index.html'].data).split('').map((char) => char.charCodeAt(0)));
  const previous = pageSites()[id];
  if (previous?.url) URL.revokeObjectURL(previous.url);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'text/html' }));
  const site = { id, title: title ?? id, description: description ?? '', dir: root, files, url, registeredAt: new Date().toISOString() };
  pageSites()[id] = site;
  globalThis.dispatchEvent(new Event('thebird-pages-changed'));
  return { id, title: site.title, description: site.description, url: 'sites/' + id + '/', page: true, files: Object.keys(files).length };
}

export async function publishOnPage(payload) {
  let serverUp = false;
  try {
    await serverReady();
    serverUp = true;
  } catch {
    serverUp = false;
  }
  return serverUp ? publishWebserver(payload) : publishToPage(payload);
}

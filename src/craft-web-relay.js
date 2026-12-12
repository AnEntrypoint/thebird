import { CRAFT_WEB_APPS, pickWebRelease } from './craft-web-releases.js';

const API = (id) => 'https://api.github.com/repos/storytold/' + id + '/releases?per_page=30';
const TTL_MS = 10 * 60 * 1000;

export const createCraftWebRelay = ({ fetchImpl = fetch, now = () => Date.now(), token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN ?? '' } = {}) => {
  let manifest = null;
  let manifestAt = 0;
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'thebird-craft-relay', ...(token ? { authorization: 'Bearer ' + token } : {}) };

  const build = async () => {
    const apps = {};
    for (const id of Object.keys(CRAFT_WEB_APPS)) {
      const response = await fetchImpl(API(id), { headers });
      if (!response.ok) throw new Error(id + ': releases HTTP ' + response.status);
      const picked = pickWebRelease(id, await response.json());
      if (picked) apps[id] = { title: CRAFT_WEB_APPS[id].title, tag: picked.tag, version: picked.version, file: picked.asset, size: picked.size, digest: picked.digest, url: picked.url };
    }
    return { version: 1, generated: new Date(now()).toISOString(), apps };
  };

  const manifestNow = async () => {
    if (!manifest || now() - manifestAt > TTL_MS) {
      manifest = await build();
      manifestAt = now();
    }
    return manifest;
  };

  const asset = async (id, file) => {
    const current = (await manifestNow()).apps[id];
    if (!current || current.file !== file) return null;
    const response = await fetchImpl(current.url, { headers: { 'user-agent': 'thebird-craft-relay' }, redirect: 'follow' });
    if (!response.ok) throw new Error(id + ': asset HTTP ' + response.status);
    return { status: 200, type: 'application/zip', length: response.headers.get('content-length'), body: response.body, file };
  };

  return { manifest: manifestNow, asset };
};

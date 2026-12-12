import { hydrate, readdirSync, readFileSync } from './shims/fs.js';

export const PANEL_ROOT = '/workspace/panels';
export const PANEL_INTERVAL_MS = 2000;

const listDir = (path) => readdirSync(path).map(String);

export const panelSnapshot = async () => {
  await hydrate();
  const panels = {};
  let names = [];
  try {
    names = listDir(PANEL_ROOT);
  } catch {
    return panels;
  }
  for (const name of names) {
    const dir = PANEL_ROOT + '/' + name;
    const files = {};
    for (const file of listDir(dir)) {
      files[file] = readFileSync(dir + '/' + file, 'utf8');
    }
    if (typeof files['index.html'] === 'string') panels[name] = files;
  }
  return panels;
};

export const buildSrcdoc = (files) => files['index.html']
  .replace(/<link[^>]*\shref="([^"]+)"[^>]*>/g, (tag, href) => (typeof files[href] === 'string' ? '<style>' + files[href] + '</style>' : tag))
  .replace(/<script[^>]*\ssrc="([^"]+)"[^>]*><\/script>/g, (tag, src) => (typeof files[src] === 'string' ? '<script>' + files[src] + '</script>' : tag));

const fingerprint = (files) => JSON.stringify(Object.keys(files).sort().map((name) => [name, files[name]]));

export const startPanelHost = ({ doc = document, intervalMs = PANEL_INTERVAL_MS } = {}) => {
  const host = doc.createElement('div');
  host.id = 'panels';
  doc.body.append(host);
  const mounted = new Map();

  const sync = async () => {
    const panels = await panelSnapshot();
    for (const [name, element] of mounted) {
      if (!panels[name]) {
        element.remove();
        mounted.delete(name);
      }
    }
    for (const [name, files] of Object.entries(panels)) {
      let entry = mounted.get(name);
      if (!entry) {
        const section = doc.createElement('section');
        section.className = 'thebird-panel';
        section.dataset.panel = name;
        const title = doc.createElement('header');
        title.textContent = name;
        const frame = doc.createElement('iframe');
        frame.setAttribute('sandbox', 'allow-scripts');
        frame.title = name;
        section.append(title, frame);
        host.append(section);
        entry = { section, frame, fingerprint: null };
        mounted.set(name, entry);
      }
      const next = fingerprint(files);
      if (next !== entry.fingerprint) {
        entry.fingerprint = next;
        entry.frame.srcdoc = buildSrcdoc(files);
        entry.section.dataset.version = String(Number(entry.section.dataset.version ?? 0) + 1);
      }
    }
    host.dataset.count = String(mounted.size);
  };

  let timer = null;
  const tick = () => sync().catch((error) => { host.dataset.error = String(error?.message ?? error).slice(0, 200); });
  tick();
  timer = setInterval(tick, intervalMs);
  return { sync, stop: () => clearInterval(timer), names: () => [...mounted.keys()] };
};

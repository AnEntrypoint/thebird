import { serverReady } from '../../web/thebird-base.js';

const at = (path) => new URL(path, document.baseURI).href;
const api = {
  async registry() { await serverReady(); return (await fetch(at('__thebird/registry'))).json(); },
  async settings(id) { await serverReady(); return (await fetch(at('sites/' + id + '/settings'))).json(); },
  async saveSettings(id, values) { await serverReady(); return (await fetch(at('sites/' + id + '/settings'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(values) })).json(); },
  async mcp(id, method, params = {}) { await serverReady(); return (await fetch(at('__thebird/mcp/' + id), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ method, params }) })).json(); },
  async progress(payload) { await serverReady(); return (await fetch(at('__thebird/progress'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })).json(); },
  events(handler) { serverReady().then(() => { const source = new EventSource(at('__thebird/events')); for (const name of ['webservers', 'registered', 'unregistered']) source.addEventListener(name, (event) => handler(JSON.parse(event.data))); }, () => {}); },
  feature(payload) { return globalThis.THEBIRD_FEATURES?.applyFeatureRequest?.(payload) ?? globalThis.thebird?.applyFeatureRequest?.(payload); },
};
globalThis.THEBIRD_WEBSERVERS = api;
export default api;
export { api };
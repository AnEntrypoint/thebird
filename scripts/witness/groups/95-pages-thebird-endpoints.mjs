import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { check, group, runAt, sharedPages, SITE_TYPES } from '../shared.mjs';

const pageChecks = async () => {
  const base = new URL('./', location.href).href;
  const out = { parseErrors: 0 };
  const parse = async (response) => {
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      out.parseErrors += 1;
      return { unparsed: text.slice(0, 80) };
    }
  };
  const post = (path, body, method = 'POST') => fetch(base + '__thebird/' + path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!navigator.serviceWorker.controller) {
    await new Promise((resolve) => {
      navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
      setTimeout(resolve, 15000);
    });
  }
  out.controlled = Boolean(navigator.serviceWorker.controller);
  const id = 'witness-app';
  const registry = await fetch(base + '__thebird/registry');
  out.registryStatus = registry.status;
  out.registryServers = Array.isArray((await parse(registry)).servers);
  const created = await post('registry', { id, title: 'Witness app', description: 'pages witness', files: { 'index.html': { encoding: 'base64', data: btoa('<p>witness-body</p>') } } });
  out.registryPostStatus = created.status;
  out.registryPost = (await parse(created)).ok === true;
  const listed = await parse(await fetch(base + '__thebird/registry'));
  out.registryListsApp = listed.servers?.some((server) => server.id === id) === true;
  const site = await fetch(base + 'sites/' + id + '/');
  out.siteStatus = site.status;
  out.siteServesFile = (await site.text()).includes('witness-body');
  const removed = await parse(await fetch(base + '__thebird/registry', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) }));
  out.registryDelete = removed.ok === true;
  const state = await post('state', { pane: { cols: 80, rows: 2, lines: ['hello-pane'] }, run: { busy: false } });
  out.stateStatus = state.status;
  const mcp = await fetch(base + '__thebird/mcp');
  out.mcpStatus = mcp.status;
  out.mcpEndpoints = Array.isArray((await parse(mcp)).endpoints);
  const rpc = (method, params) => post('mcp/thebird', { jsonrpc: '2.0', id: 1, method, params });
  const tools = await parse(await rpc('tools/list'));
  out.toolCount = tools.result?.tools?.length ?? 0;
  const pane = await parse(await rpc('tools/call', { name: 'thebird_pane', arguments: { lines: 5 } }));
  out.paneSeesState = JSON.stringify(pane).includes('hello-pane');
  const events = new EventSource(base + '__thebird/events');
  const heard = [];
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 8000);
    events.addEventListener('webservers', (event) => {
      heard.push('webservers');
      post('progress', { message: 'witness-progress' }).then(() => {});
    });
    events.addEventListener('progress', (event) => {
      heard.push(event.data);
      clearTimeout(timer);
      resolve();
    });
  });
  events.close();
  out.eventsConnected = heard.includes('webservers');
  out.eventsProgress = heard.some((data) => String(data).includes('witness-progress'));
  return out;
};

group('pages-thebird-endpoints', async () => {
  const dir = await sharedPages();
  const served = [];
  const server = createServer((req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    const outside = !pathname.startsWith('/thebird/');
    const rest = outside ? null : pathname.slice('/thebird/'.length) || 'index.html';
    const file = rest === null ? null : join(dir, rest);
    const isFile = file !== null && file.startsWith(dir) && existsSync(file) && statSync(file).isFile();
    let status;
    if (req.method !== 'GET' && req.method !== 'HEAD') status = 405;
    else if (!isFile) status = 404;
    else status = 200;
    served.push({ method: req.method, pathname, status });
    if (status !== 200) {
      res.writeHead(status).end();
      return;
    }
    res.writeHead(200, { 'content-type': SITE_TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/thebird/`;
  const seen = {};
  try {
    await runAt(base, {
      label: 'pages-thebird-endpoints',
      timeoutMs: 300000,
      interact: async ({ evaluate, settle }) => {
        seen.shell = await settle('!!document.body.dataset.shellMs', 240000);
        await evaluate('globalThis.__pagesCheck = null; (' + pageChecks.toString() + ')().then((r) => { globalThis.__pagesCheck = JSON.stringify(r); }, (e) => { globalThis.__pagesCheck = JSON.stringify({ fatal: String(e) }); }); 0');
        seen.settled = await settle('globalThis.__pagesCheck !== null', 120000);
        seen.page = JSON.parse(await evaluate('globalThis.__pagesCheck'));
      },
    });
  } finally {
    server.close();
  }
  const page = seen.page ?? {};
  const outside = served.filter((entry) => !entry.pathname.startsWith('/thebird/'));
  const bad = served.filter((entry) => entry.status === 404 || entry.status === 405);
  check('pages: the shell answers and the page checks complete', seen.shell === true && seen.settled === true && !page.fatal, JSON.stringify({ fatal: page.fatal ?? null }));
  check('pages: zero requests outside /thebird/', outside.length === 0, JSON.stringify(outside.slice(0, 10)));
  check('pages: zero 404 or 405 responses', bad.length === 0, JSON.stringify(bad.slice(0, 20)));
  check('pages: zero JSON parse errors', page.parseErrors === 0, String(page.parseErrors ?? 'none'));
  check('pages: the page is controlled by its service worker', page.controlled === true, String(page.controlled));
  check('pages: the registry answers and lists a registered app', page.registryStatus === 200 && page.registryServers === true && page.registryPost === true && page.registryListsApp === true, JSON.stringify({ status: page.registryStatus, post: page.registryPostStatus, listed: page.registryListsApp }));
  check('pages: a registered app serves its files from /thebird/sites/', page.siteStatus === 200 && page.siteServesFile === true, JSON.stringify({ status: page.siteStatus }));
  check('pages: the registry delete works', page.registryDelete === true, String(page.registryDelete));
  check('pages: state pushes are accepted and the MCP pane tool reads them', page.stateStatus === 200 && page.paneSeesState === true, JSON.stringify({ state: page.stateStatus, pane: page.paneSeesState }));
  check('pages: the MCP endpoints answer, with the three tools', page.mcpStatus === 200 && page.mcpEndpoints === true && page.toolCount === 3, JSON.stringify({ status: page.mcpStatus, tools: page.toolCount }));
  check('pages: events stream the connected event and a progress event', page.eventsConnected === true && page.eventsProgress === true, JSON.stringify({ connected: page.eventsConnected, progress: page.eventsProgress }));
  check('pages: the service worker script is stamped with a per-build id', readFileSync(join(dir, 'sw.js'), 'utf8').includes("export const BUILD = '"), 'sw.js');
});

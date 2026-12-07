import { check, group, runAt, servePages } from '../shared.mjs';

const SERVER = 'const http = require("http");\nhttp.createServer((req, res) => { res.setHeader("content-type", "text/plain; charset=utf-8"); res.end("background " + req.method + " " + req.url); }).listen(8123);\n';

group('site-background', async () => {
  const pages = await servePages();
  const seen = {};
  try {
    await runAt(pages.url, {
      label: 'site-background',
      timeoutMs: 900000,
      interact: async ({ evaluate, settle }) => {
        seen.shell = await settle("globalThis.thebird && globalThis.thebird.text().includes('/workspace>')", 240000);
        seen.started = await evaluate(`globalThis.thebird_startBackground(8123, { "server.js": ${JSON.stringify(SERVER)} }).then(() => true, (e) => String(e))`);
        seen.registered = await evaluate("fetch('__thebird/registry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'bridge', title: 'Bridge', port: 8123 }) }).then((r) => r.status)");
        seen.response = await evaluate("fetch('sites/bridge/hello?x=1').then(async (r) => ({ status: r.status, body: await r.text() })).then((v) => JSON.stringify(v), (e) => JSON.stringify({ error: String(e) }))");
      },
    });
  } finally {
    pages.close();
  }
  const response = JSON.parse(seen.response ?? '{}');
  check('a background node server in the edge sandbox listens on its port and answers a request that crossed the service worker, the page and the sandbox', seen.started === true && seen.registered === 200 && response.status === 200 && response.body === 'background GET /hello?x=1', JSON.stringify({ shell: seen.shell, started: seen.started, registered: seen.registered, response }));
});

import { check, group, runAt, servePages } from '../shared.mjs';

const SERVER = 'const http = require("http");\nhttp.createServer((req, res) => { res.setHeader("content-type", "text/plain; charset=utf-8"); res.end("autostart " + req.method + " " + req.url); }).listen(8124);\n';

group('panel-autostart', async () => {
  const pages = await servePages();
  const seen = {};
  try {
    await runAt(pages.url, {
      label: 'panel-autostart',
      timeoutMs: 900000,
      interact: async ({ evaluate, settle }) => {
        seen.shell = await settle("globalThis.thebird && globalThis.thebird.text().includes('/workspace>')", 240000);
        await settle("globalThis.THEBIRD_EDGE?.state === 'ready'", 480000);
        seen.registered = await evaluate("fetch('__thebird/registry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'autostart', title: 'Autostart', port: 8124, files: { 'server.js': " + JSON.stringify(SERVER) + " } }) }).then((r) => r.status, (e) => String(e))");
        seen.response = await evaluate("(async () => { for (let i = 0; i < 90; i++) { try { const r = await fetch('sites/autostart/hello?x=1'); const body = await r.text(); if (r.status === 200 && body.startsWith('autostart')) return JSON.stringify({ status: r.status, body, after: i }); } catch (e) {} await new Promise((res) => setTimeout(res, 2000)); } return JSON.stringify({ status: 'timeout' }); })()");
      },
    });
  } finally {
    pages.close();
  }
  const response = JSON.parse(seen.response ?? '{}');
  check('a server registered by POST alone starts from the registration event and answers on sites/<id>/ with no page call', seen.registered === 200 && response.status === 200 && String(response.body).startsWith('autostart GET /hello'), JSON.stringify({ registered: seen.registered, response }));
});

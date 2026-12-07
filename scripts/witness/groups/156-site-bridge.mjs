import { check, group, runAt, servePages } from '../shared.mjs';

group('site-bridge', async () => {
  const pages = await servePages();
  const seen = {};
  try {
    await runAt(pages.url, {
      label: 'site-bridge',
      timeoutMs: 600000,
      interact: async ({ evaluate, settle }) => {
        seen.shell = await settle("globalThis.thebird && globalThis.thebird.text().includes('/workspace>')", 240000);
        seen.served = await evaluate('globalThis.thebird_serveBridgeStub(8123).then(() => true, (e) => String(e))');
        seen.registered = await evaluate("fetch('__thebird/registry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'bridge', title: 'Bridge', port: 8123 }) }).then((r) => r.status)");
        seen.registry = await evaluate("fetch('__thebird/registry').then((r) => r.json()).then((d) => JSON.stringify(d.servers.find((s) => s.id === 'bridge')?.app ?? null))");
        seen.response = await evaluate("fetch('sites/bridge/hello?x=1').then(async (r) => ({ status: r.status, body: await r.text() })).then((v) => JSON.stringify(v), (e) => JSON.stringify({ error: String(e) }))");
      },
    });
  } finally {
    pages.close();
  }
  const response = JSON.parse(seen.response ?? '{}');
  check('the worker answers a registered port-backed site: the request crosses the service worker, the page and the shell worker, and comes back as the worker answered it', seen.served === true && seen.registered === 200 && response.status === 200 && response.body === 'bridge ok GET /hello?x=1', JSON.stringify({ served: seen.served, registered: seen.registered, registry: seen.registry, response }));
  check('the registry reports the site as a background app on its port', seen.registry === JSON.stringify({ state: 'background', port: 8123 }), JSON.stringify({ registry: seen.registry }));
});

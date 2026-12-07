import { check, group, runAt } from '../shared.mjs';

const LIVE = 'https://anentrypoint.github.io/thebird/';
const ROUTES = [
  ['registry', "fetch('__thebird/registry')"],
  ['state-post', "fetch('__thebird/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })"],
  ['events', "fetch('__thebird/events', { headers: { accept: 'text/event-stream' } })"],
  ['mcp-list', "fetch('__thebird/mcp')"],
  ['progress-post', "fetch('__thebird/progress', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })"],
];

group('live-routes', async () => {
  const seen = { routes: {} };
  await runAt(LIVE, {
    label: 'live-routes',
    timeoutMs: 900000,
    initScript: 'window.__consoleErrors = []; const oe = console.error.bind(console); console.error = (...a) => { window.__consoleErrors.push(a.map(String).join(" ").slice(0, 200)); oe(...a); };',
    interact: async ({ evaluate, settle }) => {
      seen.boot = await settle("document.body.dataset.boot === 'ready'", 600000);
      seen.controlled = await evaluate("Boolean(navigator.serviceWorker && navigator.serviceWorker.controller)");
      for (const [name, expression] of ROUTES) {
        seen.routes[name] = await evaluate(`${expression}.then(async (r) => ({ status: r.status, type: r.headers.get('content-type') }), (e) => ({ error: String(e) }))`);
      }
      seen.consoleErrors = await evaluate('window.__consoleErrors.slice(0, 12)');
    },
  });
  const jsonOk = (route) => route && route.status >= 200 && route.status < 300;
  check('the live page is controlled by its service worker', seen.controlled === true, JSON.stringify({ controlled: seen.controlled }));
  check('every /__thebird route the page uses answers with a 2xx status', ROUTES.every(([name]) => jsonOk(seen.routes[name])), JSON.stringify(seen.routes));
  check('the console shows no route error during startup', (seen.consoleErrors ?? []).filter((line) => /__thebird|Unexpected token|405|404/.test(line)).length === 0, JSON.stringify(seen.consoleErrors));
});

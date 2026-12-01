import { check, group, runAt } from '../shared.mjs';

const LIVE = 'https://anentrypoint.github.io/thebird/';

group('cold-load', async () => {
  const seen = {};
  await runAt(LIVE, {
    label: 'cold-load',
    timeoutMs: 1200000,
    restart: true,
    interact: async ({ evaluate, settle }) => {
      const started = Date.now();
      seen.controlled = await evaluate("navigator.serviceWorker ? navigator.serviceWorker.controller !== null : null");
      seen.shell = await settle("globalThis.thebird && globalThis.thebird.text().includes('/workspace>')", 1000000).then(() => true, () => false);
      seen.shellMs = Date.now() - started;
      seen.shellMark = await evaluate("document.body.dataset.shellMs ?? null");
      seen.edge = await evaluate("document.body.dataset.edge ?? null");
      seen.marks = await evaluate("JSON.stringify(document.body.dataset)");
      seen.slow = await evaluate("JSON.stringify(performance.getEntriesByType('resource').map((entry) => [entry.name.replace(/^https:\\/\\/anentrypoint.github.io\\/thebird\\//, ''), Math.round(entry.startTime), Math.round(entry.duration), entry.transferSize, entry.responseStatus]).sort((a, b) => b[2] - a[2]).slice(0, 14))");
      seen.navigation = await evaluate("JSON.stringify((() => { const nav = performance.getEntriesByType('navigation')[0]; return nav ? { domContentLoaded: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd) } : null; })())");
    },
  });
  check('cold first load reaches the shell on the live site', seen.shell === true, JSON.stringify({ shellMs: seen.shellMs, shellMark: seen.shellMark, controlled: seen.controlled, edge: seen.edge, navigation: seen.navigation, slowest: JSON.parse(seen.slow ?? '[]') }));
});

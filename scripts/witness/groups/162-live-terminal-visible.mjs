import { check, group, runAt } from '../shared.mjs';

const LIVE = 'https://anentrypoint.github.io/thebird/';

group('live-terminal-visible', async () => {
  const seen = {};
  await runAt(LIVE, {
    label: 'live-terminal-visible',
    timeoutMs: 900000,
    initScript: 'window.__pageErrors = []; window.addEventListener("error", (e) => window.__pageErrors.push(String(e.message))); window.addEventListener("unhandledrejection", (e) => window.__pageErrors.push("rejection: " + String(e.reason))); const oe = console.error.bind(console); console.error = (...a) => { window.__pageErrors.push(a.map(String).join(" ").slice(0, 200)); oe(...a); };',
    interact: async ({ evaluate, settle }) => {
      seen.boot = await settle("document.body.dataset.boot === 'ready'", 600000).then(() => true, () => false);
      seen.renderer = await evaluate("document.body.dataset.renderer ?? null");
      seen.promptVisible = await evaluate("globalThis.thebird ? globalThis.thebird.text().includes('/workspace>') : false");
      seen.rowText = await evaluate("(document.querySelector('.xterm-rows')?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 300)");
      seen.canvases = await evaluate("document.querySelectorAll('canvas').length");
      seen.pageErrors = await evaluate("JSON.stringify(window.__pageErrors.slice(0, 12))");
    },
  });
  const pageErrors = JSON.parse(seen.pageErrors ?? '[]');
  check('the live page boots its terminal', seen.boot === true, JSON.stringify({ boot: seen.boot }));
  check('the live terminal shows its prompt on screen', seen.promptVisible === true, JSON.stringify({ promptVisible: seen.promptVisible, renderer: seen.renderer }));
  check('the live terminal paints visible rows (not a blank screen)', (seen.rowText ?? '').length > 0, JSON.stringify({ rowText: seen.rowText, renderer: seen.renderer, canvases: seen.canvases }));
  check('the live page logs no uncaught error or console error during startup', pageErrors.length === 0, JSON.stringify({ pageErrors: pageErrors.slice(0, 8) }));
});

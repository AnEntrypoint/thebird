import { check, getRelay, group, runAt } from '../shared.mjs';

const LIVE = 'https://anentrypoint.github.io/thebird/';
const EXPECT = "cdfa763bab42";

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

group('fx-probe', async () => {
  const relay = await getRelay();
  const url = process.env.FX_LIVE_URL ?? (process.env.THEBIRD_OWNER_LOCAL === '1' ? relay.url : LIVE);
  const seen = {};
  await runAt(url, {
    label: 'fx-probe',
    timeoutMs: 300000,
    initScript: 'window.__errs = []; window.addEventListener("error", (e) => window.__errs.push("error: " + e.message)); window.addEventListener("unhandledrejection", (e) => window.__errs.push("rejection: " + String(e.reason).slice(0, 200))); const oe = console.error.bind(console); console.error = (...a) => { window.__errs.push("console: " + a.map(String).join(" ").slice(0, 200)); oe(...a); };',
    interact: async ({ type, press, evaluate, settle }) => {
      seen.ready = await settle("document.body.dataset.boot === 'ready'", 120000).then(() => true, () => false);
      seen.bootState = await evaluate("JSON.stringify({ boot: document.body.dataset.boot ?? null, engine: document.body.dataset.engine ?? null })");
      await type('fx --version');
      await press('Enter');
      await sleep(90000);
      seen.tail = await evaluate('globalThis.thebird.text().slice(-900)');
      seen.errs = await evaluate('JSON.stringify((window.__errs ?? []).slice(0, 8))');
    },
  });
  check('the page boots and the fx command answers in the terminal', seen.ready === true && new RegExp('fx-core\\.wasm ' + EXPECT + ' libfx SDK 2').test(seen.tail ?? ''), JSON.stringify({ ready: seen.ready, bootState: seen.bootState, tail: seen.tail, errs: seen.errs }));
});

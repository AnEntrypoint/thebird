import { readFileSync } from 'node:fs';
import { check, group, runAt , LIVE_BUDGET_MS, LIVE_TURN_STEPS } from '../shared.mjs';

const LIVE = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const ENV = Object.fromEntries(readFileSync('/workspace/fxtest/.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));

const INIT = `(() => {
  window.__notes = [];
  const note = (kind, text) => window.__notes.push(kind + ': ' + String(text).slice(0, 200));
  for (const kind of ['warn', 'error']) {
    const original = console[kind].bind(console);
    console[kind] = (...args) => { note(kind, args.map(String).join(' ')); original(...args); };
  }
  window.addEventListener('error', (e) => note('uncaught', e.message));
  const fetched = window.fetch.bind(window);
  window.__stateStatuses = [];
  window.fetch = async (input, init) => {
    const response = await fetched(input, init);
    const url = String(typeof input === 'string' ? input : input.url);
    if (url.includes('/__thebird/state')) window.__stateStatuses.push(response.status);
    return response;
  };
})();`;

group('deployed-settings', async () => {
  const seen = {};
  await runAt(LIVE, {
    label: 'deployed-settings',
    timeoutMs: LIVE_BUDGET_MS,
    initScript: INIT,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.startupNotes = await evaluate('JSON.stringify(window.__notes)');
      seen.startupStates = await evaluate('JSON.stringify(window.__stateStatuses)');
      seen.build = await evaluate("document.querySelector('meta[name=thebird-static]')?.content ?? null");
      await evaluate("window.__noReloadMark = 'mark-' + Date.now(); 1");
      seen.applied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: ENV.APIKEY ?? '', model: ENV.MODEL ?? '', gatewayChatUrl: ENV.URL ?? '' }) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey); })()');
      await type("fx ask 'Reply with the single word ok.'");
      await press('Enter');
      for (let i = 0; i < LIVE_TURN_STEPS; i++) {
        await sleep(2000);
        const text = await evaluate('globalThis.thebird.text()');
        if (text.split("Reply with the single word ok.'").slice(1).join('').includes('thebird /workspace> ') && text.split("Reply with the single word ok.'").slice(1).join('').trim().length > 20) break;
      }
      seen.turn = await evaluate("globalThis.thebird.text().split(\"Reply with the single word ok.'\").slice(1).join('').slice(0, 300)");
      seen.reloaded = await evaluate("window.__noReloadMark ? 'no-reload' : 'reloaded'");
      seen.endNotes = await evaluate('JSON.stringify(window.__notes)');
      seen.endStates = await evaluate('JSON.stringify(window.__stateStatuses)');
    },
  });
  const startupNotes = JSON.parse(seen.startupNotes ?? '[]');
  const deprecated = (seen.endNotes ?? '').toLowerCase().includes('deprecated');
  const states = JSON.parse(seen.endStates ?? '[]');
  check('startup prints zero console warnings, errors or uncaught errors on the deployed build', startupNotes.length === 0, JSON.stringify({ startupNotes: startupNotes.slice(0, 5), build: seen.build }));
  check('no /__thebird/state response is 405 on the deployed build', states.length > 0 && states.every((s) => s !== 405), JSON.stringify({ states: states.slice(0, 10) }));
  check('no wasm-bindgen deprecated-parameters warning appears during the run', !deprecated, JSON.stringify({ notes: (seen.endNotes ?? '').slice(0, 400) }));
  check('settings from the panel drive a real fx turn without a reload', seen.applied === true && /\bok\b/i.test(seen.turn ?? '') && !(seen.turn ?? '').includes('needs window.THEBIRD_FX') && seen.reloaded === 'no-reload', JSON.stringify({ applied: seen.applied, turn: seen.turn, reloaded: seen.reloaded }));
});

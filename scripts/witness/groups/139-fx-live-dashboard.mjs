import { check, group, runAt, getRelay } from '../shared.mjs';
import { readFileSync } from 'node:fs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

group('fx-live-dashboard', async () => {
  const env = Object.fromEntries(readFileSync('/workspace/fxtest/.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));
  const fxInit = 'window.THEBIRD_FX = ' + JSON.stringify({ apiKey: env.APIKEY, model: env.MODEL, gatewayChatUrl: env.URL }) + ';';
  const url = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
  const seen = {};
  await runAt(url, {
    label: 'fx-live-dashboard',
    timeoutMs: 1200000,
    initScript: fxInit + 'window.__fxErrors = []; const oe = console.error.bind(console); console.error = (...a) => { __fxErrors.push(a.map(String).join(" ").slice(0, 300)); oe(...a); };',
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await type('fx ask "Use run_code to list /workspace/_dashboard and then append the line LIVE-CHECK to its index.html. Reply with the single word done."');
      await press('Enter');
      for (let i = 0; i < 300; i++) {
        const done = await evaluate("/^done\\s*$/m.test(globalThis.thebird.text().slice(-1500))");
        if (done) break;
        await sleep(2000);
      }
      seen.text = await evaluate('globalThis.thebird.text().slice(-3000)');
      seen.errors = await evaluate('JSON.stringify(window.__fxErrors)');
    },
  });
  const text = seen.text ?? '';
  check('a live model turn runs run_code successfully (no failed tool row)', !/\bFailed\b/.test(text), text.slice(-600));
  check('run_code lists /workspace/_dashboard and edits its index.html', /LIVE-CHECK/.test(text), text.slice(-600));
  check('the page logs no fx error during the turn', seen.errors === '[]', seen.errors);
});

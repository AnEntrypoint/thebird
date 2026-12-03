import { check, group, runAt } from '../shared.mjs';
import { readFileSync } from 'node:fs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const PROMPT = 'Use run_code to list /workspace/_dashboard and then append the line LIVE-CHECK to its index.html. Reply with the single word done.';

group('fx-live-dashboard', async () => {
  const env = Object.fromEntries(readFileSync('/workspace/fxtest/.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));
  const fxInit = 'window.THEBIRD_FX = ' + JSON.stringify({ apiKey: env.APIKEY, model: env.MODEL, gatewayChatUrl: env.URL }) + ';';
  const url = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
  const seen = {};
  await runAt(url, {
    label: 'fx-live-dashboard',
    timeoutMs: 1200000,
    initScript: fxInit,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await type('fx ask "' + PROMPT + '"');
      await press('Enter');
      seen.replied = false;
      for (let i = 0; i < 360 && !seen.replied; i++) {
        seen.replied = await evaluate("globalThis.thebird.text().split('\\n').some((line, index, all) => /^done\\s*$/.test(line) && index > all.findIndex((l) => l.includes('fx ask ')))");
        if (!seen.replied) await sleep(2000);
      }
      await sleep(3000);
      seen.text = await evaluate('globalThis.thebird.text()');
      seen.failedRows = await evaluate("globalThis.thebird.text().split('\\n').filter((l) => /\\bFailed\\b/.test(l)).length");
      seen.toolRows = await evaluate("globalThis.thebird.text().split('\\n').filter((l) => /tool call|run_code/.test(l)).length");
      seen.file = await evaluate("(() => { try { return readFileSync('/workspace/_dashboard/index.html'); } catch (e) { return 'MISSING: ' + e.message; } })()");
    },
  });
  check('the model replies after the prompt (a line reading done)', seen.replied === true, (seen.text ?? '').slice(-500));
  check('a run_code tool row ran and none failed', (seen.toolRows ?? 0) > 0 && seen.failedRows === 0, JSON.stringify({ toolRows: seen.toolRows, failedRows: seen.failedRows }));
  check('/workspace/_dashboard/index.html in the page filesystem contains the LIVE-CHECK line', String(seen.file ?? '').includes('LIVE-CHECK'), String(seen.file ?? '').slice(0, 200));
});

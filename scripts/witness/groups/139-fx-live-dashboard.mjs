import { check, group, runAt } from '../shared.mjs';
import { readFileSync } from 'node:fs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const PROMPT = 'Use run_code to list /workspace/_dashboard and then append the line LIVE-CHECK to its index.html. Reply with the single word done.';
const REPLY_DEADLINE_S = 90;

group('fx-live-dashboard', async () => {
  const env = Object.fromEntries(readFileSync('/workspace/fxtest/.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));
  const fxInit = 'window.THEBIRD_FX = ' + JSON.stringify({ apiKey: env.APIKEY, model: env.MODEL, gatewayChatUrl: env.URL }) + ';';
  const url = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
  const seen = {};
  await runAt(url, {
    label: 'fx-live-dashboard',
    timeoutMs: 600000,
    initScript: fxInit,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await type('fx ask "' + PROMPT + '"');
      await press('Enter');
      const started = Date.now();
      seen.replied = false;
      while (!seen.replied && Date.now() - started < REPLY_DEADLINE_S * 1000) {
        seen.replied = await evaluate("globalThis.thebird.text().split('\\n').some((line, index, all) => /^done\\s*$/.test(line) && index > all.findIndex((l) => l.includes('fx ask ')))");
        if (!seen.replied) await sleep(2000);
      }
      seen.waitedS = Math.round((Date.now() - started) / 1000);
      await sleep(2000);
      seen.text = await evaluate('globalThis.thebird.text()');
      seen.toolRows = await evaluate("globalThis.thebird.text().split('\\n').filter((l) => /^(\\W\\s*)?(run_code|tool call)/.test(l.trim())).length");
      seen.completedRows = await evaluate("globalThis.thebird.text().split('\\n').filter((l) => /(✓|ok|done|exit 0|result)/i.test(l) && /run_code|tool/i.test(l)).length");
      seen.failedRows = await evaluate("globalThis.thebird.text().split('\\n').filter((l) => /\\bFailed\\b/.test(l)).length");
      seen.file = await evaluate("import(new URL('web/shims/fs.js', location.href).href).then((fs) => { try { return fs.readFileSync('/workspace/_dashboard/index.html', 'utf8'); } catch (e) { return 'MISSING: ' + e.message; } }).catch((e) => 'IMPORT: ' + e.message)");
    },
  });
  check('the model replies after the prompt within ' + REPLY_DEADLINE_S + ' s (a line reading done)', seen.replied === true, JSON.stringify({ waitedS: seen.waitedS, tail: (seen.text ?? '').slice(-400) }));
  check('a run_code tool row completed with a result and none failed', seen.replied === true && seen.completedRows > 0 && seen.failedRows === 0, JSON.stringify({ toolRows: seen.toolRows, completedRows: seen.completedRows, failedRows: seen.failedRows }));
  check('/workspace/_dashboard/index.html in the page filesystem contains the LIVE-CHECK line', String(seen.file ?? '').includes('LIVE-CHECK'), String(seen.file ?? '').slice(0, 200));
});

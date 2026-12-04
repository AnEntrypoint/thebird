import { check, group, runAt } from '../shared.mjs';
import { readFileSync } from 'node:fs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const PROMPT = 'Use run_code to list /workspace/_dashboard and then append the line LIVE-CHECK to its index.html. Reply with the single word done.';
const REPLY_DEADLINE_S = Number(process.env.FX_REPLY_DEADLINE_S ?? 480);
const NEEDS_KEY = 'needs window.THEBIRD_FX.apiKey';

const readEnv = () => Object.fromEntries(readFileSync('/workspace/fxtest/.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));

group('fx-live-dashboard', async () => {
  const env = readEnv();
  const settings = { apiKey: env.APIKEY ?? '', model: env.MODEL ?? '', gatewayChatUrl: env.URL ?? '' };
  const url = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
  const seen = {};
  const result = await runAt(url, {
    label: 'fx-live-dashboard',
    timeoutMs: 600000,
    interact: async ({ type, press, evaluate, settle }) => {
      const t0 = Date.now();
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.bootS = Math.round((Date.now() - t0) / 1000);
      await type("mkdir -p /workspace/_dashboard && echo '<title>Work Progress Dashboard</title>' > /workspace/_dashboard/index.html");
      await press('Enter');
      await new Promise((r) => setTimeout(r, 5000));
      seen.seeded = 'typed';
      await evaluate("(() => { window.__fxErrs = []; const logError = console.error.bind(console); console.error = (...args) => { window.__fxErrs.push(args.map(String).join(' ').slice(0, 300)); logError(...args); }; window.addEventListener('unhandledrejection', (event) => window.__fxErrs.push('unhandled: ' + String(event.reason?.message ?? event.reason).slice(0, 300))); })()");
      seen.keyApplied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify(settings) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey); })()');
      const tType = Date.now();
      await type('fx ask "' + PROMPT + '"');
      await press('Enter');
      seen.typedS = Math.round((Date.now() - tType) / 1000);
      const started = Date.now();
      seen.askWaitS = 0;
      seen.askStartMs = null;
      const askStarted = started;
      seen.replied = false;
      seen.needsKey = false;
      while (!seen.replied && !seen.needsKey && !seen.modelError && Date.now() - askStarted < REPLY_DEADLINE_S * 1000) {
        const snapshot = await evaluate("JSON.stringify({ text: globalThis.thebird.text(), ask: globalThis.thebird.text().split('\\n').some((line, index, all) => /^done\\s*$/.test(line) && index > all.findIndex((l) => l.includes('fx ask '))) })");
        const parsed = JSON.parse(snapshot);
        seen.replied = parsed.ask;
        seen.needsKey = parsed.text.includes(NEEDS_KEY);
        seen.modelError = /^ModelError\s*$/m.test(parsed.text.split('\n').slice(-6).join('\n'));
        if (seen.modelError) break;
        const afterAsk = (parsed.text.split('fx ask ').slice(1).join('fx ask ') ?? '').split('\n');
        seen.turnEnded = afterAsk.length > 2 && /thebird \/workspace> *$/.test(afterAsk[afterAsk.length - 1]);
        if (seen.turnEnded && !seen.replied) break;
        if (!seen.replied && !seen.needsKey) await sleep(2000);
      }
      seen.waitedS = Math.round((Date.now() - askStarted) / 1000);
      await sleep(2000);
      seen.text = await evaluate('globalThis.thebird.text()');
      seen.toolRowCount = await evaluate("globalThis.thebird.text().split('\\n').filter((l) => /run_code|tool call/i.test(l)).length");
      seen.errs = await evaluate('JSON.stringify(window.__fxErrs ?? [])');
      seen.gateway = await evaluate('JSON.stringify({ gw: window.__gw ?? [], failures: globalThis.THEBIRD_FX_GATEWAY_FAILURES ?? [], responses: globalThis.THEBIRD_FX_GATEWAY_RESPONSES ?? [] })');

    },
  });
  seen.stages = (result?.logs ?? []).filter((line) => /\[fx stage\]|edge run failure|\[fx gateway\]/.test(line)).slice(-60).map((line) => line.slice(0, 300));
  for (const line of seen.stages) console.log('STAGE live ' + line);
  seen.stageCount = seen.stages.length;
  const reread = await runAt(url, {
    label: 'fx-live-dashboard-read',
    timeoutMs: 300000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.file = await evaluate("import(new URL('web/shims/fs.js', location.href).href).then(async (fs) => { await fs.hydrate(); try { return fs.readFileSync('/workspace/_dashboard/index.html', 'utf8'); } catch (e) { return 'MISSING: ' + e.message; } }).catch((e) => 'IMPORT: ' + e.message)");
    },
  });
  const rows = { replied: seen.replied, toolRowCount: seen.toolRowCount, waitedS: seen.waitedS, keyApplied: seen.keyApplied, needsKey: seen.needsKey, gateway: (seen.gateway ?? '').slice(0, 800), errors: (seen.errs ?? '').slice(0, 800), bootS: seen.bootS, typedS: seen.typedS, askWaitS: seen.askWaitS, askStartMs: seen.askStartMs, stageCount: seen.stageCount, lastStages: (seen.stages ?? []).slice(-12) };
  check('the test key reached fx (the terminal does not ask for window.THEBIRD_FX.apiKey)', seen.keyApplied === true && seen.needsKey === false, JSON.stringify(rows));
  if (seen.turnEnded && !seen.replied) console.log('FAIL the turn ended without a done reply — screen tail: ' + JSON.stringify((seen.text ?? '').slice(-400)));
  check('the model replies after the prompt within ' + REPLY_DEADLINE_S + ' s (a line reading done)', seen.replied === true, JSON.stringify({ rows, tail: (seen.text ?? '').slice(-600) }));
  seen.gw = await Promise.resolve(seen.gw ?? null);
  check('a run_code tool row appears in the turn', seen.replied === true && seen.toolRowCount > 0, JSON.stringify({ rows }));
  check('/workspace/_dashboard/index.html keeps its seeded title and gains the appended LIVE-CHECK line', String(seen.file ?? '').includes('Work Progress Dashboard') && String(seen.file ?? '').includes('LIVE-CHECK'), 'file content: ' + String(seen.file ?? '').slice(0, 400));
});

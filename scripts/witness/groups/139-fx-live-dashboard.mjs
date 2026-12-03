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
  await runAt(url, {
    label: 'fx-live-dashboard',
    timeoutMs: 600000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await evaluate("(() => { window.__fxErrs = []; const logError = console.error.bind(console); console.error = (...args) => { window.__fxErrs.push(args.map(String).join(' ').slice(0, 300)); logError(...args); }; window.addEventListener('unhandledrejection', (event) => window.__fxErrs.push('unhandled: ' + String(event.reason?.message ?? event.reason).slice(0, 300))); })()");
      await evaluate("(() => { window.__gw = []; const f = globalThis.fetch.bind(globalThis); globalThis.fetch = async (input, init) => { const url = String(typeof input === 'string' ? input : input.url); const r = await f(input, init); if (url.includes('/chat/completions')) { const clone = r.clone(); clone.text().then((t) => __gw.push({ status: r.status, body: t.slice(0, 600) })); } return r; }; return true; })()");
      seen.keyApplied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify(settings) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey); })()');
      await type('fx ask "' + PROMPT + '"');
      await press('Enter');
      const started = Date.now();
      seen.replied = false;
      seen.needsKey = false;
      while (!seen.replied && !seen.needsKey && !seen.modelError && Date.now() - started < REPLY_DEADLINE_S * 1000) {
        const snapshot = await evaluate("JSON.stringify({ text: globalThis.thebird.text(), ask: globalThis.thebird.text().split('\\n').some((line, index, all) => /^done\\s*$/.test(line) && index > all.findIndex((l) => l.includes('fx ask '))) })");
        const parsed = JSON.parse(snapshot);
        seen.replied = parsed.ask;
        seen.needsKey = parsed.text.includes(NEEDS_KEY);
        seen.modelError = /^ModelError\s*$/m.test(parsed.text.split('\n').slice(-6).join('\n'));
        if (seen.modelError) break;
        if (!seen.replied && !seen.needsKey) await sleep(2000);
      }
      seen.waitedS = Math.round((Date.now() - started) / 1000);
      await sleep(2000);
      seen.text = await evaluate('globalThis.thebird.text()');
      seen.toolRowCount = await evaluate("globalThis.thebird.text().split('\\n').filter((l) => /run_code|tool call/i.test(l)).length");
      seen.errs = await evaluate('JSON.stringify(window.__fxErrs ?? [])');
      seen.gateway = await evaluate('JSON.stringify({ gw: window.__gw ?? [], failures: globalThis.THEBIRD_FX_GATEWAY_FAILURES ?? [], responses: globalThis.THEBIRD_FX_GATEWAY_RESPONSES ?? [] })');
      seen.file = await evaluate("import(new URL('web/shims/fs.js', location.href).href).then((fs) => { try { return fs.readFileSync('/workspace/_dashboard/index.html', 'utf8'); } catch (e) { return 'MISSING: ' + e.message; } }).catch((e) => 'IMPORT: ' + e.message)");
    },
  });
  const rows = { replied: seen.replied, toolRowCount: seen.toolRowCount, waitedS: seen.waitedS, keyApplied: seen.keyApplied, needsKey: seen.needsKey, gateway: (seen.gateway ?? '').slice(0, 800), errors: (seen.errs ?? '').slice(0, 800) };
  check('the test key reached fx (the terminal does not ask for window.THEBIRD_FX.apiKey)', seen.keyApplied === true && seen.needsKey === false, JSON.stringify(rows));
  check('the model replies after the prompt within ' + REPLY_DEADLINE_S + ' s (a line reading done)', seen.replied === true, JSON.stringify({ rows, tail: (seen.text ?? '').slice(-600) }));
  seen.gw = await Promise.resolve(seen.gw ?? null);
  check('a run_code tool row appears in the turn', seen.replied === true && seen.toolRowCount > 0, JSON.stringify({ rows }));
  check('/workspace/_dashboard/index.html contains the LIVE-CHECK line', String(seen.file ?? '').includes('LIVE-CHECK'), 'file content: ' + String(seen.file ?? '').slice(0, 400));
});

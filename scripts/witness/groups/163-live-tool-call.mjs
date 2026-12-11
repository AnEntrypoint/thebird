import { readFileSync } from 'node:fs';
import { check, group, runAt } from '../shared.mjs';

const ENV = Object.fromEntries(readFileSync('/workspace/fxtest/.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));
const LIVE = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const PROMPT = 'Use the run_code tool with this code and quote its exact output: const os = require("os"); return os.platform() + " " + os.arch();';
const scrub = (text) => String(text ?? '').split(ENV.APIKEY ?? '\u0000').join('[key]');

group('live-tool-call', async () => {
  const seen = {};
  await runAt(LIVE, {
    label: 'live-tool-call',
    timeoutMs: 900000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.applied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: ENV.APIKEY ?? '', model: ENV.MODEL ?? '', gatewayChatUrl: ENV.URL ?? '' }) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey); })()');
      await type('fx ask "' + PROMPT.replace(/"/g, '\\"') + '"');
      await press('Enter');
      const started = Date.now();
      while (Date.now() - started < 240000) {
        await sleep(3000);
        const text = await evaluate('globalThis.thebird.text()');
        const tail = text.split('require("os")').slice(1).join('');
        if (tail.includes('thebird /workspace> ') && tail.trim().length > 40) break;
      }
      seen.elapsedMs = Date.now() - started;
      seen.screen = await evaluate("globalThis.thebird.text().split('require(\"os\")').slice(1).join('').slice(-2000)");
      seen.terminalTail = await evaluate('globalThis.thebird.text().slice(-2500)');
      seen.failures = await evaluate('JSON.stringify((globalThis.THEBIRD_FX_GATEWAY_FAILURES ?? []).slice(-6))');
      seen.responses = await evaluate('JSON.stringify((globalThis.THEBIRD_FX_GATEWAY_RESPONSES ?? []).slice(-8))');
    },
  });
  const failures = JSON.parse(seen.failures ?? '[]');
  const responses = JSON.parse(seen.responses ?? '[]');
  const screen = scrub(seen.screen);
  check('the test key was applied from the env file before the turn', seen.applied === true, JSON.stringify({ applied: seen.applied }));
  check('the live tool call returns the real os output (platform and arch on the screen)', /linux\s+(x64|arm64)|linux x64|linux arm64/.test(screen), JSON.stringify({ elapsedMs: seen.elapsedMs, terminalTail: scrub(seen.terminalTail).slice(-1500), failures: scrub(JSON.stringify(failures)).slice(0, 1200), responses: responses.map((r) => r.status) }));
});

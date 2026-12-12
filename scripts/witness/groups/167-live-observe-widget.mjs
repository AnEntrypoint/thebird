import { readFileSync } from 'node:fs';
import { check, group, runAt } from '../shared.mjs';

const ENV = Object.fromEntries(readFileSync('/workspace/fxtest/.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));
const LIVE = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const PROMPT = 'Build an observability widget. First use run_code with this code and quote its exact output: const os = require("os"); return os.platform() + " " + os.arch();. Then write /workspace/observe/index.html: an h1 that says observability, and a paragraph that shows the platform and arch you read. Then tell me the file you wrote.';
const MARK = '/workspace/observe/index.html';

group('live-observe-widget', async () => {
  const seen = {};
  await runAt(LIVE, {
    label: 'live-observe-widget',
    timeoutMs: 900000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.applied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: ENV.APIKEY ?? '', model: ENV.MODEL ?? '', gatewayChatUrl: ENV.URL ?? '' }) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey); })()');
      await type('fx ask "' + PROMPT.replace(/"/g, '\\"') + '"');
      await press('Enter');
      const started = Date.now();
      while (Date.now() - started < 480000) {
        await sleep(3000);
        const text = await evaluate('globalThis.thebird.text()');
        const tail = text.split('then tell me the file you wrote').slice(1).join('');
        if (tail.includes('thebird /workspace> ') && tail.trim().length > 40) break;
      }
      seen.elapsedMs = Date.now() - started;
      seen.busy = await evaluate("document.body.dataset.busy ?? null");
      seen.tail = await evaluate('globalThis.thebird.text().slice(-1600)');
      seen.turn = await evaluate("globalThis.thebird.text().split('then tell me the file you wrote').slice(1).join('').slice(-1800)");
      await type('cat ' + MARK);
      await press('Enter');
      await sleep(4000);
      seen.written = await evaluate("globalThis.thebird.text().split('cat " + MARK + "').slice(1).join('').slice(0, 500)");
    },
  });
  const scrub = (text) => String(text ?? '').split(ENV.APIKEY ?? '\u0000').join('[key]');
  const turn = scrub(seen.turn);
  const written = scrub(seen.written);
  check('the test key was applied from the env file before the turn', seen.applied === true, JSON.stringify({ applied: seen.applied }));
  check('the agent quotes the real output of its run_code call (platform and arch)', /\b(linux|darwin|win32)\b\s+(x64|arm64|ia32)/.test(turn), JSON.stringify({ elapsedMs: seen.elapsedMs, busy: seen.busy, tail: scrub(seen.tail).slice(-1200), turnEnd: turn.slice(-400) }));
  check('the widget page is written to /workspace/observe/index.html with its h1 and the platform it read', /<h1>\s*observability\s*<\/h1>/i.test(written) && /\b(linux|darwin|win32)\b/.test(written), JSON.stringify({ written: written.slice(0, 400) }));
});

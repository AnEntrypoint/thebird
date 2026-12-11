import { readFileSync } from 'node:fs';
import { check, getRelay, group, runAt } from '../shared.mjs';

const ENV = Object.fromEntries(readFileSync('/workspace/fxtest/.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));
const LIVE = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const BUILDS = [1].map((n) => 'build a small page: create /workspace/buildcheck' + n + '/index.html with an h1 that says build ok ' + n + ', then tell me the file you wrote');
const INIT = '(() => {' +
  ' window.__sse = []; window.__fetches = [];' +
  ' const fetched = window.fetch.bind(window);' +
  ' window.fetch = async (input, init) => {' +
  '   const response = await fetched(input, init);' +
  '   const url = String(typeof input === "string" ? input : input.url);' +
  '   window.__fetches.push(response.status + " " + url.slice(0, 120));' +
  '   if (/completions|responses|chat|v1\\//.test(url) && !url.includes("__thebird")) {' +
  '     const copy = response.clone();' +
  '     copy.text().then((text) => { window.__sse.push({ status: response.status, url: url.replace(/^https?:\\/\\/[^/]+/, "").slice(0, 80), bytes: text.length, hasFinish: /"finish_reason":\\s*"[a-z_]+"/.test(text), hasDone: text.includes("[DONE]"), tail: text.slice(-400) }); }, (e) => window.__sse.push({ status: response.status, readError: String(e) }));' +
  '   }' +
  '   return response;' +
  ' };' +
  '})();';

group('live-build-stream', async () => {
  const seen = { turns: [] };
  const relay = await getRelay();
  const url = process.env.FX_LIVE_URL ?? (process.env.THEBIRD_OWNER_LOCAL === '1' ? relay.url + '?edge=1' : LIVE);
  await runAt(url, {
    label: 'live-build-stream',
    timeoutMs: 1500000,
    initScript: INIT,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.applied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: ENV.APIKEY ?? '', model: ENV.MODEL ?? '', gatewayChatUrl: ENV.URL ?? '' }) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey); })()');
      for (const prompt of BUILDS) {
        await type('fx ask "' + prompt + '"');
        await press('Enter');
        const marker = '/workspace/buildcheck' + (BUILDS.indexOf(prompt) + 1) + '/index.html';
        const started = Date.now();
        while (Date.now() - started < 360000) {
          await sleep(3000);
          const text = await evaluate('globalThis.thebird.text()');
          const tail = text.split(marker).slice(1).join('');
          if (tail.includes('thebird /workspace> ') && tail.trim().length > 40) break;
        }
        const screen = await evaluate("globalThis.thebird.text().split('" + marker + "').slice(1).join('').slice(-1600)");
        const terminalTail = await evaluate('globalThis.thebird.text().slice(-1500)');
        const edge = await evaluate('JSON.stringify(window.THEBIRD_EDGE ?? null).slice(0, 600)');
        seen.turns.push({ elapsedMs: Date.now() - started, screen, terminalTail, edge });
      }
      await type('cat /workspace/buildcheck1/index.html');
      await press('Enter');
      await sleep(4000);
      seen.written = await evaluate("globalThis.thebird.text().split('cat /workspace/buildcheck1/index.html').slice(1).join('').slice(0, 400)");
      seen.sse = await evaluate('JSON.stringify(window.__sse)');
      seen.fetches = await evaluate('JSON.stringify(window.__fetches.slice(-12))');
    },
  });
  const scrub = (text) => String(text ?? '').split(ENV.APIKEY ?? '\u0000').join('[key]');
  const streams = JSON.parse(seen.sse ?? '[]');
  const turnsOk = seen.turns.every((t) => !/incomplete stream|IncompleteStream|request failed|Repeated malformed tool arguments|stopped the agent loop/i.test(t.screen) && t.screen.includes('thebird /workspace>'));
  check('the test key was applied from the env file before the turn', seen.applied === true, JSON.stringify({ applied: seen.applied }));
  check('the build writes the page: /workspace/buildcheck1/index.html holds its h1 on disk', /<h1>build ok 1<\/h1>/.test(seen.written ?? ''), JSON.stringify({ written: scrub(seen.written).slice(0, 200) }));
  check('the build request runs to the end: no incomplete stream, no repeated malformed arguments, and the turn returns to a prompt', turnsOk, JSON.stringify(seen.turns.map((t) => ({ elapsedMs: t.elapsedMs, end: scrub(t.screen).slice(-260), terminalTail: scrub(t.terminalTail).slice(-700), edge: t.edge }))));
});

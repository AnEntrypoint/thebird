import { readFileSync } from 'node:fs';
import { check, getRelay, group, runAt } from '../shared.mjs';
import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const REPLY_S = Number(process.env.FX_OBSERVE_REPLY_S ?? 150);
const readEnv = () => Object.fromEntries(readFileSync('/workspace/fxtest/.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));

const observe = async (label, url, config) => {
  const seen = { label, outcome: 'none' };
  const result = await runAt(url, {
    label,
    timeoutMs: 600000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.applied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify(config) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey && globalThis.THEBIRD_FX?.gatewayChatUrl); })()');
      await type('fx ask "say hi"');
      await press('Enter');
      const started = Date.now();
      while (Date.now() - started < REPLY_S * 1000) {
        const screen = await evaluate("globalThis.thebird.text()");
        const tail = screen.split('fx ask "say hi"')[1] ?? '';
        if (/ModelError|HostStreamFailed|HTTP \d{3}|stub provider answer|Hi!|ready to help/.test(tail)) { seen.outcome = 'settled'; break; }
        await sleep(3000);
      }
      seen.waitedS = Math.round((Date.now() - started) / 1000);
      seen.screen = (await evaluate("globalThis.thebird.text()")).split('fx ask "say hi"').slice(1).join('fx ask "say hi"').slice(0, 1200);
    },
  });
  const lines = (result.logs ?? []).filter((line) => /net-|exception|worker|console\.(error|warn)|log (error|warning)/.test(line));
  for (const line of lines.slice(0, 300)) console.log('OBS ' + label + ' ' + line.slice(0, 400));
  return { ...seen, logLines: lines.length, logSample: lines.slice(-40).map((l) => l.slice(0, 300)) };
};

group('fx-observe', async () => {
  const env = readEnv();
  const realConfig = { apiKey: env.APIKEY ?? '', model: env.MODEL ?? '', gatewayChatUrl: env.URL ?? '' };
  const published = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
  const real = await observe('published-real', published, realConfig);
  check('the published turn settles (a reply or a named error) within ' + REPLY_S + ' s', real.outcome === 'settled', JSON.stringify({ waitedS: real.waitedS, applied: real.applied, screen: real.screen, logLines: real.logLines, logSample: real.logSample }));

  const relay = await getRelay();
  const stub = await startFxStubGateway();
  const stubConfig = { apiKey: FX_STUB_KEY, model: 'thebird-stub', gatewayChatUrl: stub.providerUrl };
  const local = await observe('local-stub', relay.url + '?edge=1', stubConfig);
  check('the local stub turn reaches the stub and answers', stub.requestLog.length > 0 && local.screen.includes('stub provider answer'), JSON.stringify({ requests: stub.requestLog.length, screen: local.screen, logSample: local.logSample }));
});

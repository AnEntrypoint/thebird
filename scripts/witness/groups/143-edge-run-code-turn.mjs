import { check, getRelay, group, runAt } from '../shared.mjs';
import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

group('edge-run-code-turn', async () => {
  const relay = await getRelay();
  const stub = await startFxStubGateway();
  const seen = {};
  const result = await runAt(relay.url + '?edge=1', {
    label: 'edge-run-code-turn',
    timeoutMs: 400000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: FX_STUB_KEY, model: 'thebird-stub', gatewayChatUrl: stub.providerUrl }) + '); return 1; })()');
      await type("fx ask '[tool:run_code] [input:{\"body\":\"return 1+1;\"}]'");
      await press('Enter');
      for (let i = 0; i < 120; i++) {
        if (await evaluate("globalThis.thebird.text().includes('stub provider answer')")) break;
        await sleep(1000);
      }
      seen.screen = await evaluate('globalThis.thebird.text().slice(-400)');
    },
  });
  const reports = (result?.logs ?? []).filter((line) => /\[fx stage\] run-report/.test(line)).map((line) => line.slice(0, 600));
  const last = reports.at(-1) ?? '';
  check('the run_code tool call from a real fx turn returns the body value 2 with no error', /"value":"2"/.test(last) && /"error":""/.test(last), JSON.stringify({ reports: reports.slice(-2), screen: seen.screen }));
  check('the model receives the run_code result and answers (a second provider request)', stub.requestLog.length >= 2, JSON.stringify({ requests: stub.requestLog.length, screen: seen.screen }));
});

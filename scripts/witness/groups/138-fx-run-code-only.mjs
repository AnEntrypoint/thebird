import { check, getRelay, group, runAt } from '../shared.mjs';
import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

group('fx-run-code-only', async () => {
  const relay = await getRelay();
  const stub = await startFxStubGateway();
  const fxInit = 'window.THEBIRD_FX = ' + JSON.stringify({ apiKey: FX_STUB_KEY, model: 'thebird-stub', gatewayChatUrl: stub.url }) + ';';
  if (!fxInit.includes(stub.url)) throw new Error('the stub gateway URL is not in the page config');
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'fx-run-code-only',
    timeoutMs: 900000,
    initScript: fxInit,
    interact: async ({ type, press, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await type('fx ask [stream:2:100:20] say hi');
      await press('Enter');
      for (let i = 0; i < 150 && stub.streams.length === 0; i++) await sleep(2000);
      seen.requests = stub.streams.length;
    },
  });
  const advertised = stub.streams[0]?.tools ?? null;
  check('fx advertises only run_code to the model, with the thebird tools as verbs inside it', JSON.stringify(advertised) === '["run_code"]', JSON.stringify({ requests: seen.requests, advertised, requestLog: stub.requestLog.slice(-5) }));
});

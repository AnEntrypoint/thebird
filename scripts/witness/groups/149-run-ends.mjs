import { check, getRelay, group, runAt } from '../shared.mjs';
import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const askCommand = (body) => "fx ask '[tool:run_code] [input:" + JSON.stringify({ body }) + "]'";
const importBody = "const fs = await import('fs/promises'); return (await fs.readdir('/workspace/_dashboard')).length;";
const hangBody = 'await new Promise(() => {}); return 1;';

group('edge-run-ends', async () => {
  const relay = await getRelay();
  const stub = await startFxStubGateway();
  const result = await runAt(relay.url + '?edge=1', {
    label: 'edge-run-ends',
    timeoutMs: 400000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: FX_STUB_KEY, model: 'thebird-stub', gatewayChatUrl: stub.providerUrl }) + '); return 1; })()');
      for (const body of [importBody, hangBody]) {
        await type(askCommand(body));
        await press('Enter');
        for (let i = 0; i < 150 && stub.requestLog.filter((r) => r.url).length < 2 * (body === importBody ? 1 : 2); i++) await sleep(1000);
        await sleep(2000);
      }
    },
  });
  const reports = (result?.logs ?? []).filter((line) => /^worker console\.error: \[fx stage\] run-report/.test(line)).map((line) => line.slice(0, 500));
  check('a model-style await import of fs/promises ends at once with the gate message', reports.some((line) => /is refused by the fx permission gate/.test(line)), JSON.stringify({ reports: reports.slice(0, 3) }));
  check('a body that never settles ends with a named error within the run deadline', reports.some((line) => /did not complete|deadline/.test(line)), JSON.stringify({ reports: reports.slice(0, 3) }));
});

import { check, getRelay, group, runAt } from '../shared.mjs';
import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const body = 'await gm.append_file({ path: "/workspace/_dashboard/index.html", text: "APPEND-TRACE\\n" }); return await gm.read_file({ path: "/workspace/_dashboard/index.html" });';
const askCommand = (text) => "fx ask '[tool:run_code] [input:" + JSON.stringify({ body: text }) + "]'";

group('edge-append-trace', async () => {
  const relay = await getRelay();
  const stub = await startFxStubGateway();
  const seen = {};
  const result = await runAt(relay.url + '?edge=1', {
    label: 'edge-append-trace',
    timeoutMs: 300000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: FX_STUB_KEY, model: 'thebird-stub', gatewayChatUrl: stub.providerUrl }) + '); return 1; })()');
      await type("mkdir -p /workspace/_dashboard && echo 'Work Progress Dashboard' > /workspace/_dashboard/index.html");
      await press('Enter');
      await sleep(5000);
      await type(askCommand(body));
      await press('Enter');
      for (let i = 0; i < 150 && stub.requestLog.filter((r) => r.url).length < 2; i++) await sleep(1000);
      await sleep(4000);
    },
  });
  const logs = result?.logs ?? [];
  const reports = logs.filter((l) => /^worker console\.error: \[fx stage\] run-report/.test(l)).map((l) => l.slice(0, 1200));
  const pulls = logs.filter((l) => /\[fx stage\] sync-pull/.test(l)).map((l) => l.slice(0, 160));
  seen.reports = reports;
  check('append_file adds the line and read_file returns it in the same run', reports.some((l) => /APPEND-TRACE/.test(l) && /Work Progress Dashboard/.test(l)), JSON.stringify({ reports: reports.slice(0, 2), pulls: pulls.slice(0, 4) }));
});

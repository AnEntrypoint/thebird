import { check, getRelay, group, runAt } from '../shared.mjs';
import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const DASHBOARD = '/workspace/_dashboard/index.html';
const askCommand = (body) => "fx ask '[tool:run_code] [input:" + JSON.stringify({ body }) + "]'";
const listBody = 'return await gm.list_dir({ path: "/workspace" });';
const writeBody = 'await gm.append_file({ path: "/workspace/_dashboard/index.html", text: "WRITE-APPENDED\\n" }); return "appended";';
const editBody = 'return await gm.edit_file({ path: "/workspace/_dashboard/index.html", old: "Work Progress Dashboard", new: "Work Progress Dashboard LIVE-CHECK" });';
const readBody = 'return await gm.read_file({ path: "/workspace/_dashboard/index.html" });';
const requireBody = 'const fs = require("fs"); return fs.readdirSync("/workspace/_dashboard");';

group('edge-run-writes', async () => {
  const relay = await getRelay();
  const stub = await startFxStubGateway();
  const seen = {};
  const result = await runAt(relay.url + '?edge=1', {
    label: 'edge-run-writes',
    timeoutMs: 500000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: FX_STUB_KEY, model: 'thebird-stub', gatewayChatUrl: stub.providerUrl }) + '); return 1; })()');
      await type("mkdir -p /workspace/_dashboard && echo 'Work Progress Dashboard' > " + DASHBOARD);
      await press('Enter');
      await sleep(5000);
      for (const body of [listBody, writeBody, editBody, readBody, requireBody]) {
        await type(askCommand(body));
        await press('Enter');
        const before = stub.requestLog.filter((r) => r.url).length;
        for (let i = 0; i < 150 && stub.requestLog.filter((r) => r.url).length < before + 2; i++) await sleep(1000);
        await sleep(2000);
      }
      await sleep(10000);
      await type('echo READY-MARK');
      await press('Enter');
      for (let i = 0; i < 30; i++) { await sleep(1000); if ((await evaluate("globalThis.thebird.text().includes('READY-MARK\\n')"))) break; }
      seen.ready = await evaluate("globalThis.thebird.text().includes('READY-MARK\\n')");
    },
  });
  const allLogs = result?.logs ?? [];
  const reports = allLogs.filter((line) => /^worker console\.error: \[fx stage\] run-report/.test(line)).map((line) => line.slice(0, 400));
  const refusal = reports.find((line) => /refused by the fx permission gate/.test(line));
  const readBack = reports[3] ?? '';
  check('the file verbs return with no error', reports.length >= 4 && reports.slice(0, 4).every((line) => /"error":""/.test(line)), JSON.stringify({ reports: reports.slice(0, 4).map((line) => line.slice(0, 200)) }));
  check('gm.append_file and gm.edit_file from run_code change the page disk and keep the seeded title (read back by a later run_code)', readBack.includes('LIVE-CHECK') && readBack.includes('Work Progress Dashboard'), JSON.stringify({ readBack: readBack.slice(0, 300), syncLines: allLogs.filter((line) => /\[fx stage\] sync-/.test(line)).slice(-4).map((line) => line.slice(0, 160)) }));
  check('require("fs") in run_code is refused with the fx permission message', Boolean(refusal), JSON.stringify({ refusal: refusal ?? reports.at(-1) ?? null, stubRequests: stub.requestLog.length }));
});

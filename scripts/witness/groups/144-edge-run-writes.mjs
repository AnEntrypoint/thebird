import { check, getRelay, group, runAt } from '../shared.mjs';
import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const DASHBOARD = '/workspace/_dashboard/index.html';
const askCommand = (body) => "fx ask '[tool:run_code] [input:" + JSON.stringify({ body }) + "]'";
const bashBody = (marker) => 'return await gm.bash({ command: "echo ' + marker + ' | tee -a ' + DASHBOARD + '" });';
const probeBody = 'return Object.keys(gm).slice(0, 60).join(",") + " | " + typeof gm.bash;';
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
      await evaluate("import(new URL('web/shims/fs.js', location.href).href).then((fs) => { fs.mkdirSync('/workspace/_dashboard', { recursive: true }); fs.writeFileSync('" + DASHBOARD + "', '<!doctype html>\\n'); return 1; })");
      for (const body of [probeBody, bashBody('WRITE-GM-ONE'), bashBody('WRITE-GM-TWO'), requireBody]) {
        await type(askCommand(body));
        await press('Enter');
        const before = stub.requestLog.filter((r) => r.url).length;
        for (let i = 0; i < 150 && stub.requestLog.filter((r) => r.url).length < before + 2; i++) await sleep(1000);
        await sleep(2000);
      }
      seen.file = await evaluate("import(new URL('web/shims/fs.js', location.href).href).then((fs) => fs.readFileSync('" + DASHBOARD + "', 'utf8')).catch((e) => 'READ FAILED: ' + e.message)");
    },
  });
  const allLogs = result?.logs ?? [];
  const reports = allLogs.filter((line) => /\[fx stage\] run-report/.test(line)).map((line) => line.slice(0, 400));
  const bashReports = reports.filter((line) => /WRITE-GM/.test(line) || /"value":"\\?"?null|"error":""/.test(line));
  const refusal = reports.find((line) => /refused by the fx permission gate/.test(line));
  check('the gm.bash run returns with no error', reports.length >= 2 && reports.slice(0, 2).every((line) => /"error":""/.test(line)), JSON.stringify({ reports: reports.slice(0, 2) }));
  check('a gm.bash append from run_code reaches the page filesystem, both appends', String(seen.file).includes('WRITE-GM-ONE') && String(seen.file).includes('WRITE-GM-TWO'), JSON.stringify({ file: String(seen.file).slice(0, 300) }));
  check('require("fs") in run_code is refused with the fx permission message', Boolean(refusal), JSON.stringify({ refusal: refusal ?? reports.at(-1) ?? null, stubRequests: stub.requestLog.length }));
});

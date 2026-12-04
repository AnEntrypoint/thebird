import { check, getRelay, group, runAt } from '../shared.mjs';
import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const DASHBOARD = '/workspace/_dashboard/index.html';
const writeBody = (marker, form) => (form === 'promises'
  ? "async (gm, require) => { const fsp = await import('node:fs/promises'); await fsp.appendFile('" + DASHBOARD + "', '" + marker + " '); return 'ok'; }"
  : "async (gm, require) => { const fs = require('fs'); fs.appendFileSync('" + DASHBOARD + "', '" + marker + " '); return 'ok'; }");
const askCommand = (body) => 'fx ask "[tool:run_code] [input:' + JSON.stringify({ body }).replace(/"/g, '\\"') + ']"';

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
      for (const [marker, form] of [['WRITE-REQUIRE', 'require'], ['WRITE-PROMISES', 'promises']]) {
        await type(askCommand(writeBody(marker, form)));
        await press('Enter');
        const before = stub.requestLog.length;
        for (let i = 0; i < 150 && stub.requestLog.length < before + 2; i++) await sleep(1000);
        await sleep(3000);
      }
      seen.file = await evaluate("import(new URL('web/shims/fs.js', location.href).href).then((fs) => fs.readFileSync('" + DASHBOARD + "', 'utf8')).catch((e) => 'READ FAILED: ' + e.message)");
      seen.screen = await evaluate('globalThis.thebird.text().slice(-500)');
    },
  });
  const reports = (result?.logs ?? []).filter((line) => /\[fx stage\] run-report/.test(line)).map((line) => line.slice(0, 300));
  check('both run_code writes returned ok with no error', reports.length >= 2 && reports.every((line) => /"error":""/.test(line)), JSON.stringify({ reports: reports.slice(-2), screen: seen.screen }));
  check('the require(fs) write reaches the page filesystem', String(seen.file).includes('WRITE-REQUIRE'), JSON.stringify({ file: String(seen.file).slice(0, 300) }));
  check('the node:fs/promises write reaches the page filesystem', String(seen.file).includes('WRITE-PROMISES'), JSON.stringify({ file: String(seen.file).slice(0, 300) }));
});

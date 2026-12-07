import { check, getRelay, group, runAt } from '../shared.mjs';
import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const MARKER = 'EDGE-SAME-ONE';
const READ_LINE = 'READ-' + MARKER;
const body = 'await gm.append_file({ path: "/workspace/si/marker.txt", text: "' + MARKER + '\\n" }); return await gm.read_file({ path: "/workspace/si/marker.txt" });';
const askCommand = (text) => "fx ask '[tool:run_code] [input:" + JSON.stringify({ body: text }) + "]'";
const readBack = "node -e \"console.log('READ-' + require('fs').readFileSync('/workspace/si/marker.txt','utf8').trim())\"";

group('fx-single-instance', async () => {
  const relay = await getRelay();
  const stub = await startFxStubGateway();
  const seen = {};
  await runAt(relay.url, {
    label: 'fx-single-instance',
    timeoutMs: 600000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: FX_STUB_KEY, model: 'thebird-stub', gatewayChatUrl: stub.providerUrl }) + '); return 1; })()');
      await settle("globalThis.THEBIRD_EDGE?.state === 'ready' || document.body.dataset.edge === 'ready'", 480000);
      seen.before = await evaluate('JSON.stringify({ id: window.THEBIRD_EDGE?.instanceId ?? null, creates: window.THEBIRD_EDGE?.sandboxCreates ?? null })');
      await type('mkdir -p /workspace/si');
      await press('Enter');
      await sleep(3000);
      await type(askCommand(body));
      await press('Enter');
      for (let i = 0; i < 180 && !stub.requestLog.some((r) => r.toolResults?.some((t) => t.includes(MARKER))); i++) await sleep(1000);
      await sleep(3000);
      await type(readBack);
      await press('Enter');
      for (let i = 0; i < 120 && !(await evaluate("globalThis.thebird ? globalThis.thebird.text().includes('" + READ_LINE + "') : false")); i++) await sleep(1000);
      seen.screen = await evaluate("globalThis.thebird ? globalThis.thebird.text().slice(-300) : ''");
      seen.after = await evaluate('JSON.stringify({ id: window.THEBIRD_EDGE?.instanceId ?? null, creates: window.THEBIRD_EDGE?.sandboxCreates ?? null })');
      seen.engineDownloads = await evaluate("JSON.stringify(performance.getEntriesByType('resource').filter((e) => /engine\\.[0-9a-f]+\\.webc\\.br/.test(e.name)).map((e) => ({ name: e.name.split('/').pop(), bytes: e.encodedBodySize || e.transferSize || 0 })))");
    },
  });
  const before = JSON.parse(seen.before ?? '{}');
  const after = JSON.parse(seen.after ?? '{}');
  const downloads = JSON.parse(seen.engineDownloads ?? '[]');
  const results = stub.requestLog.flatMap((r) => r.toolResults ?? []).join('\n');
  check('fx run_code writes through the edge and the same sandbox instance answers the terminal node -e', before.creates === 1 && after.creates === 1 && Boolean(before.id) && before.id === after.id, JSON.stringify({ before, after }));
  check('the run_code call sees its own write, and the terminal node -e prints it back', results.includes(MARKER) && String(seen.screen ?? '').includes(READ_LINE), JSON.stringify({ results: results.slice(0, 200), screenTail: String(seen.screen ?? '').slice(-160) }));
  check('one engine webc is fetched for the whole run', downloads.length === 1, JSON.stringify({ downloads }));
});

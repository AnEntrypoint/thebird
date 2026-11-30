import { check, group, runAt, getRelay } from '../shared.mjs';

group('edge-port-spike', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'edge-port-spike',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000);
      seen.ready = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 900000);
      seen.state = await evaluate('THEBIRD_EDGE.state');
      if (seen.state !== 'ready') return;
      await evaluate("globalThis.__spike = null; (async () => { const sb = await THEBIRD_EDGE.wasmer.sandboxes.create({ packages: [THEBIRD_EDGE.webc], network: { mode: 'http' } }); await sb.fs.writeText('/workspace/server.js', \"require('http').createServer((q, s) => { s.setHeader('content-type', 'text/html'); s.end('<h1>spike-ok</h1>'); }).listen(3000, '0.0.0.0', () => console.log('up'));\"); const proc = await sb.command('node', ['/workspace/server.js']).spawn({ stdin: 'closed', stdout: 'pipe', stderr: 'pipe' }); await sb.ports.wait(3000, { timeoutMs: 120000 }); const server = await sb.ports.expose(3000); const response = await fetch(server.url); globalThis.__spike = JSON.stringify({ status: response.status, body: (await response.text()).slice(0, 200), url: String(server.url) }); })().catch((error) => { globalThis.__spike = JSON.stringify({ error: String(error?.message ?? error), stack: String(error?.stack ?? '').slice(0, 400) }); }); 0");
      seen.spike = await settle('globalThis.__spike !== null', 300000);
      seen.result = await evaluate('globalThis.__spike');
    },
  });
  check('edge: a sandbox HTTP server is reached from the page through expose()', seen.result !== undefined && seen.result !== null && JSON.parse(seen.result).body?.includes('spike-ok') === true, JSON.stringify({ state: seen.state, result: seen.result }));
});

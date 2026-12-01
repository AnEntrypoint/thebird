import { check, getRelay, group, runAt } from '../shared.mjs';

group('sqlite-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'sqlite-probe',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 400000).catch(() => {});
      await evaluate("globalThis.__sql = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'sqlite3', argv: [':memory:', 'select 6*7;'], cwd: '/workspace/probe', files: {} })).then((r) => { globalThis.__sql = JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr.slice(-400) }); }, (e) => { globalThis.__sql = 'THREW ' + e.message; });");
      await settle('globalThis.__sql !== null', 600000).catch(() => {});
      seen.out = await evaluate('String(globalThis.__sql)');
    },
  });
  console.log('SQLITE-PROBE ' + seen.out);
  check('sqlite3 answers a query through the edge sandbox', String(seen.out).includes('42'), String(seen.out).slice(0, 600));
});

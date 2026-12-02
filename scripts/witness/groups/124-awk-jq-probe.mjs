import { check, getRelay, group, runAt } from '../shared.mjs';

const SCRIPT = "printf \"a 1\\nb 2\\n\" | awk \"{s+=\\$2} END {print \\\"sum\\\", s}\"; echo \"{\\\"x\\\":42}\" | jq .x";

group('awk-jq-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'awk-jq-probe',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 400000).catch(() => {});
      await evaluate("globalThis.__aj = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'bash', argv: ['-c', " + JSON.stringify(SCRIPT) + "], cwd: '/workspace/probe', files: {} })).then((r) => { globalThis.__aj = JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr.slice(-400) }); }, (e) => { globalThis.__aj = 'THREW ' + e.message; });");
      await settle('globalThis.__aj !== null', 600000).catch(() => {});
      seen.out = await evaluate('String(globalThis.__aj)');
    },
  });
  console.log('AWK-JQ-PROBE ' + seen.out);
  check('awk and jq run on the edge sandbox through bash', String(seen.out).includes('sum 3') && String(seen.out).includes('42') && String(seen.out).includes('"exitCode":0'), String(seen.out).slice(0, 600));
});

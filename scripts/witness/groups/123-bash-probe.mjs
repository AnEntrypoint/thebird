import { check, getRelay, group, runAt } from '../shared.mjs';

const SCRIPT = "echo hi-from-bash; echo $((6*7)); printf \"a\\nb\\n\" | sed s/b/B/; tar --version | head -1";

group('bash-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'bash-probe',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 400000).catch(() => {});
      await evaluate("globalThis.__bash = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'bash', argv: ['-c', " + JSON.stringify(SCRIPT) + "], cwd: '/workspace/probe', files: {} })).then((r) => { globalThis.__bash = JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr.slice(-400) }); }, (e) => { globalThis.__bash = 'THREW ' + e.message; });");
      await settle('globalThis.__bash !== null', 600000).catch(() => {});
      seen.out = await evaluate('String(globalThis.__bash)');
    },
  });
  console.log('BASH-PROBE ' + seen.out);
  check('bash runs echo, arithmetic, a sed pipeline and tar on the edge sandbox', String(seen.out).includes('hi-from-bash') && String(seen.out).includes('42') && String(seen.out).includes('aB') && String(seen.out).includes('"exitCode":0'), String(seen.out).slice(0, 600));
});

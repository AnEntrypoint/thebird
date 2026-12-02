import { check, getRelay, group, runAt } from '../shared.mjs';

group('sandbox-sh-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'sandbox-sh-probe',
    timeoutMs: 600000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 400000).catch(() => {});
      await evaluate("globalThis.__sh = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runBashLine({ command: 'echo PATH=$PATH; command -v sh; command -v bash; ls /bin | head -20; cd /workspace/s2 2>/dev/null && pwd', cwd: '/workspace', files: {} })).then((r) => { globalThis.__sh = JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr.slice(-300) }); }, (e) => { globalThis.__sh = 'THREW ' + e.message; });");
      await settle('globalThis.__sh !== null', 300000).catch(() => {});
      seen.out = await evaluate('String(globalThis.__sh)');
    },
  });
  console.log('SANDBOX-SH ' + seen.out);
  check('the sandbox has sh on its path', String(seen.out).includes('sh'), String(seen.out).slice(0, 500));
});

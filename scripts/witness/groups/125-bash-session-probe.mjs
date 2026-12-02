import { check, getRelay, group, runAt } from '../shared.mjs';

const LINES = ['mkdir -p /workspace/sess/d && cd /workspace/sess/d && export FOO=bar', 'pwd; echo $FOO; false', 'echo rc=$?'];

group('bash-session-probe', async () => {
  const relay = await getRelay();
  const seen = { outs: [] };
  await runAt(relay.url, {
    label: 'bash-session-probe',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 400000).catch(() => {});
      for (const line of LINES) {
        await evaluate("globalThis.__sess = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runBashLine({ command: " + JSON.stringify(line) + ", cwd: '/workspace', files: {} })).then((r) => { globalThis.__sess = JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr.slice(-300) }); }, (e) => { globalThis.__sess = 'THREW ' + e.message; });");
        await settle('globalThis.__sess !== null', 600000).catch(() => {});
        seen.outs.push(await evaluate('String(globalThis.__sess)'));
        await evaluate('globalThis.__sess = null');
      }
    },
  });
  for (const o of seen.outs) console.log('SESSION-PROBE ' + o);
  const joined = seen.outs.join(' ');
  check('cd, exports and $? carry from one line to the next', joined.includes('/workspace/sess/d') && joined.includes('bar') && joined.includes('rc=1'), joined.slice(0, 900));
});

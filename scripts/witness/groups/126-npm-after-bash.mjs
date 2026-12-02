import { check, getRelay, group, runAt } from '../shared.mjs';

group('npm-after-bash', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'npm-after-bash',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 400000).catch(() => {});
      await evaluate("globalThis.__nab = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runBashLine({ command: 'echo bash-first', cwd: '/workspace', files: {} })).then((r) => { globalThis.__nab = 'bash ' + JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout }); }, (e) => { globalThis.__nab = 'bash THREW ' + e.message; });");
      await settle('globalThis.__nab !== null', 300000).catch(() => {});
      seen.bash = await evaluate('String(globalThis.__nab)');
      await evaluate("globalThis.__nab2 = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'npm', argv: ['--version'], cwd: '/workspace', files: {} })).then((r) => { globalThis.__nab2 = 'npm ' + JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr.slice(-300) }); }, (e) => { globalThis.__nab2 = 'npm THREW ' + e.message.slice(0, 300); });");
      await settle('globalThis.__nab2 !== null', 600000).catch(() => {});
      seen.npm = await evaluate('String(globalThis.__nab2)');
    },
  });
  console.log('NPM-AFTER-BASH ' + seen.bash + ' | ' + seen.npm);
  check('npm --version runs after a bash session line', String(seen.npm).includes('"exitCode":0'), String(seen.npm).slice(0, 400));
});

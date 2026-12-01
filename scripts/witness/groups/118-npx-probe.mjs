import { check, getRelay, group, runAt } from '../shared.mjs';

group('npx-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'npx-probe',
    timeoutMs: 600000,
    interact: async ({ evaluate, settle }) => {
      seen.ready = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 300000).then(() => true, () => false);
      seen.version = await evaluate("import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'npx', argv: ['--version'], cwd: '/workspace/probe', files: {} })).then((r) => JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout.slice(0, 400), stderr: r.stderr.slice(0, 1500) }), (e) => 'THREW ' + e.message)");
      seen.semver = await evaluate("import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'npx', argv: ['-y', 'semver', '1.2.3'], cwd: '/workspace/probe', files: {} })).then((r) => JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout.slice(0, 400), stderr: r.stderr.slice(0, 1500) }), (e) => 'THREW ' + e.message)");
      await settle("typeof globalThis.__probeDone !== 'undefined' || true", 1000).catch(() => {});
    },
  });
  console.log('NPX-PROBE version ' + seen.version);
  console.log('NPX-PROBE semver ' + seen.semver);
  check('npx --version runs through the page', String(seen.version).includes('"exitCode":0'), String(seen.version).slice(0, 1200));
});

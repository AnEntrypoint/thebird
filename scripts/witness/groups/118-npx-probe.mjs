import { check, getRelay, group, runAt } from '../shared.mjs';

const RUN = (name, argv) => "globalThis['__npx_" + name + "'] = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'npx', argv: " + JSON.stringify(argv) + ", cwd: '/workspace/probe', files: {} })).then((r) => { globalThis['__npx_" + name + "'] = JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout.slice(0, 400), stderr: r.stderr.slice(0, 1500) }); }, (e) => { globalThis['__npx_" + name + "'] = 'THREW ' + e.message; });";

group('npx-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'npx-probe',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 300000).catch(() => {});
      await evaluate(RUN('version', ['--version']));
      await settle("globalThis.__npx_version !== null", 240000).catch(() => {});
      seen.version = await evaluate('String(globalThis.__npx_version)');
      await evaluate(RUN('semver', ['-y', 'semver', '1.2.3']));
      await settle("globalThis.__npx_semver !== null", 600000).catch(() => {});
      seen.semver = await evaluate('String(globalThis.__npx_semver)');
    },
  });
  console.log('NPX-PROBE version ' + seen.version);
  console.log('NPX-PROBE semver ' + seen.semver);
  check('npx --version runs through the page', String(seen.version).includes('"exitCode":0'), String(seen.version).slice(0, 1200));
});

import { check, getRelay, group, runAt } from '../shared.mjs';

const RUN = (name, argv) => "globalThis['__npx_" + name + "'] = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'npx', argv: " + JSON.stringify(argv) + ", cwd: '/workspace/probe', files: {} })).then((r) => { globalThis['__npx_" + name + "'] = JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout.slice(0, 400), stderr: r.stderr.slice(-2500) }); }, (e) => { globalThis['__npx_" + name + "'] = 'THREW ' + e.message; });";

group('npx-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'npx-probe',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 300000).catch(() => {});
      await evaluate(RUN('node', ['-v']).replace("name: 'npx'", "name: 'node'"));
      await settle("globalThis.__npx_node !== null", 300000).catch(() => {});
      seen.node = await evaluate('String(globalThis.__npx_node)');
      await evaluate(RUN('version', ['--version']));
      await settle("globalThis.__npx_version !== null", 240000).catch(() => {});
      seen.version = await evaluate('String(globalThis.__npx_version)');
      await evaluate(RUN('semver', ['-y', 'semver', '1.2.3']));
      await settle("globalThis.__npx_semver !== null", 600000).catch(() => {});
      seen.semver = await evaluate('String(globalThis.__npx_semver)');
      await evaluate("globalThis.__bins = null; THEBIRD_EDGE.run(['-e', \"const fs=require('fs');const p='/workspace/.thebird/runtime/home/.npm/_npx';const out=[];try{for(const d of fs.readdirSync(p)){out.push(d);try{out.push(fs.readdirSync(p+'/'+d+'/node_modules/.bin'))}catch(e){out.push('nobin '+e.message)}}}catch(e){out.push('none '+e.message)}console.log(JSON.stringify(out))\"], { cwd: '/workspace/probe', env: { HOME: '/workspace/.thebird/runtime/home', TMPDIR: '/workspace/.thebird/runtime/tmp' } }).then((r) => { globalThis.__bins = r.stdout + r.stderr; });");
      await settle('globalThis.__bins !== null', 120000).catch(() => {});
      seen.bins = await evaluate('String(globalThis.__bins)');
    },
  });
  console.log('NPX-PROBE node ' + seen.node);
  console.log('NPX-PROBE version ' + seen.version);
  console.log('NPX-PROBE semver ' + seen.semver);
  console.log('NPX-PROBE bins ' + seen.bins);
  check('npx --version runs through the page', String(seen.version).includes('"exitCode":0'), String(seen.version).slice(0, 1200));
});

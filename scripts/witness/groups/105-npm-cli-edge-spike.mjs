import { check, getRelay, group, runAt } from '../shared.mjs';

const BOOT = [
  "const fs = require('fs');",
  "const path = require('path');",
  "const bundle = JSON.parse(fs.readFileSync('/workspace/.npm-cli-bundle.json', 'utf8'));",
  "for (const [rel, data] of Object.entries(bundle.files)) {",
  "  const target = path.join('/workspace/npm', rel);",
  "  fs.mkdirSync(path.dirname(target), { recursive: true });",
  "  fs.writeFileSync(target, Buffer.from(data, 'base64'));",
  "}",
  "fs.mkdirSync('/workspace/.home/.npm', { recursive: true });",
  "fs.mkdirSync('/workspace/.tmp', { recursive: true });",
  "fs.writeFileSync('/workspace/.home/.npmrc', 'registry=https://registry.npmjs.org/\\ncache=/workspace/.home/.npm\\n');",
  "console.log('unpacked ' + Object.keys(bundle.files).length);",
].join('\n');

const ENV = { HOME: '/workspace/.home', USERPROFILE: '/workspace/.home', TMPDIR: '/workspace/.tmp' };

const PAGE = 'globalThis.__npmSpike = null; (async () => { const t0 = performance.now(); const out = { steps: [] }; const step = (name, value) => out.steps.push({ name, value, atMs: Math.round(performance.now() - t0) }); try {' +
  " const text = await (await fetch('web/vendor/npm-cli/bundle.json')).text();" +
  " await THEBIRD_EDGE.fs.writeText('/workspace/.npm-cli-bundle.json', text);" +
  ' await THEBIRD_EDGE.fs.writeText(\'/workspace/.bootstrap.js\', ' + JSON.stringify(BOOT) + ');' +
  ' step(\'bootstrap\', await THEBIRD_EDGE.run([\'/workspace/.bootstrap.js\'], { env: ' + JSON.stringify(ENV) + ' }));' +
  " step('version', await THEBIRD_EDGE.run(['/workspace/npm/bin/npm-cli.js', '--version'], { cwd: '/workspace', env: " + JSON.stringify(ENV) + ' }));' +
  " await THEBIRD_EDGE.fs.mkdir('/workspace/proj', { recursive: true });" +
  " step('init', await THEBIRD_EDGE.run(['/workspace/npm/bin/npm-cli.js', 'init', '-y'], { cwd: '/workspace/proj', env: " + JSON.stringify(ENV) + ' }));' +
  " step('pkg', await THEBIRD_EDGE.fs.readText('/workspace/proj/package.json').catch((error) => 'missing: ' + String(error)));" +
  ' } catch (error) { out.error = String(error?.stack ?? error).slice(0, 800); } out.marks = THEBIRD_EDGE.marks; out.totalMs = Math.round(performance.now() - t0); globalThis.__npmSpike = JSON.stringify(out); })(); 0';

group('npm-cli-edge-spike', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'npm-cli-edge-spike',
    timeoutMs: 1500000,
    interact: async ({ evaluate, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000);
      seen.ready = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 900000);
      seen.state = await evaluate('THEBIRD_EDGE.state');
      if (seen.state !== 'ready') return;
      await evaluate(PAGE);
      seen.spike = await settle('globalThis.__npmSpike !== null', 1200000);
      seen.result = await evaluate('globalThis.__npmSpike');
    },
  });
  const result = seen.result ? JSON.parse(seen.result) : {};
  const step = (name) => (result.steps ?? []).find((entry) => entry.name === name)?.value ?? null;
  const boot = step('bootstrap');
  const version = step('version');
  const init = step('init');
  const timing = JSON.stringify({ totalMs: result.totalMs, marks: result.marks, steps: (result.steps ?? []).map((entry) => ({ name: entry.name, atMs: entry.atMs })) });
  check('edge: the npm CLI bundle is unpacked into the sandbox with a home and .npmrc', boot?.exitCode === 0 && String(boot?.stdout ?? '').includes('unpacked 1942'), JSON.stringify({ boot, error: result.error ?? null, timing }));
  check('edge: the real npm CLI prints its version with a home directory', version?.exitCode === 0 && (version?.stdout ?? '').trim() === '12.2.0', JSON.stringify({ version, error: result.error ?? null }));
  check('edge: npm init -y writes package.json in the sandbox project', init?.exitCode === 0 && String(step('pkg') ?? '').includes('"name"'), JSON.stringify({ init, pkg: String(step('pkg') ?? '').slice(0, 200), error: result.error ?? null }));
});

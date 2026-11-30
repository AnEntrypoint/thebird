import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { check, getRelay, group, root, runAt } from '../shared.mjs';

const CLI = join(root, 'web', 'vendor', 'npm-cli', '12.2.0');

const listFiles = (dir, prefix = '') => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  const rel = prefix + name;
  return statSync(path).isDirectory() ? listFiles(path, rel + '/') : [rel];
});

group('npm-cli-edge-spike', async () => {
  const files = listFiles(CLI);
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'npm-cli-edge-spike',
    timeoutMs: 1500000,
    initScript: 'window.__npmFiles = ' + JSON.stringify(files) + ';',
    interact: async ({ evaluate, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000);
      seen.ready = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 900000);
      seen.state = await evaluate('THEBIRD_EDGE.state');
      if (seen.state !== 'ready') return;
      await evaluate(`globalThis.__npmSpike = null; (async () => {
        const out = { copied: 0, version: null, init: null, errors: [] };
        try {
          const dirs = new Set();
          for (const file of window.__npmFiles) {
            const parts = file.split('/').slice(0, -1);
            for (let i = 1; i <= parts.length; i++) dirs.add('/workspace/npm/' + parts.slice(0, i).join('/'));
          }
          await THEBIRD_EDGE.fs.mkdir('/workspace/npm', { recursive: true });
          for (const dir of [...dirs].sort()) await THEBIRD_EDGE.fs.mkdir(dir, { recursive: true });
          for (const file of window.__npmFiles) {
            const bytes = new Uint8Array(await (await fetch('web/vendor/npm-cli/12.2.0/' + file)).arrayBuffer());
            await THEBIRD_EDGE.fs.writeFile('/workspace/npm/' + file, bytes);
            out.copied += 1;
          }
          out.version = await THEBIRD_EDGE.run(['/workspace/npm/bin/npm-cli.js', '--version'], { cwd: '/workspace' });
          await THEBIRD_EDGE.fs.mkdir('/workspace/proj', { recursive: true });
          out.init = await THEBIRD_EDGE.run(['/workspace/npm/bin/npm-cli.js', 'init', '-y'], { cwd: '/workspace/proj' });
          out.pkg = await THEBIRD_EDGE.fs.readText('/workspace/proj/package.json').catch((error) => 'missing: ' + String(error));
        } catch (error) {
          out.errors.push(String(error?.stack ?? error).slice(0, 600));
        }
        globalThis.__npmSpike = JSON.stringify(out);
      })(); 0`);
      seen.spike = await settle('globalThis.__npmSpike !== null', 1200000);
      seen.result = await evaluate('globalThis.__npmSpike');
    },
  });
  const result = seen.result ? JSON.parse(seen.result) : {};
  check('edge: the vendored npm CLI is copied into the sandbox', result.copied === files.length, JSON.stringify({ copied: result.copied, of: files.length, errors: result.errors }));
  check('edge: the real npm CLI prints its version', result.version?.exitCode === 0 && (result.version?.stdout ?? '').trim() === '12.2.0', JSON.stringify(result.version ?? null));
  check('edge: npm init -y writes package.json in the sandbox project', result.init?.exitCode === 0 && String(result.pkg ?? '').includes('"name"'), JSON.stringify({ init: result.init ?? null, pkg: String(result.pkg ?? '').slice(0, 200), errors: result.errors }));
});

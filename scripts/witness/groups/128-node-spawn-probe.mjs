import { check, getRelay, group, runAt } from '../shared.mjs';

const SCRIPT = "const { spawn, spawnSync } = require('child_process'); const run = (label, cmd, opts) => { const r = spawnSync(cmd, ['-c', 'echo ok-' + label], opts); console.log(label, r.status, r.error ? r.error.code : '', String(r.stdout || '').trim()); }; run('bare', 'sh', {}); run('abs', '/usr/bin/sh', {}); run('cwd', 'sh', { cwd: process.cwd() }); run('env', 'sh', { env: { ...process.env } }); const c = spawn('sh', ['-c', 'echo ok-async'], { cwd: process.cwd(), stdio: 'pipe' }); let out = ''; c.stdout.on('data', (d) => { out += d; }); c.on('error', (e) => console.log('async error', e.code, e.message)); c.on('close', (s) => console.log('async', s, out.trim()));";

group('node-spawn-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'node-spawn-probe',
    timeoutMs: 600000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 400000).catch(() => {});
      await evaluate("globalThis.__spawn = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'node', argv: ['-e', " + JSON.stringify(SCRIPT) + "], cwd: '/workspace/probe', files: {} })).then((r) => { globalThis.__spawn = JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr.slice(-600) }); }, (e) => { globalThis.__spawn = 'THREW ' + e.message; });");
      await settle('globalThis.__spawn !== null', 300000).catch(() => {});
      seen.out = await evaluate('String(globalThis.__spawn)');
    },
  });
  console.log('NODE-SPAWN ' + seen.out);
  check('node in the sandbox can spawn sh', String(seen.out).includes('ok-bare') && String(seen.out).includes('ok-async'), String(seen.out).slice(0, 900));
});

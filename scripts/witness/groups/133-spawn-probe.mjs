import { check, getRelay, group, runAt } from '../shared.mjs';

const PROBE = [
  "cat > /workspace/spawnprobe.js << 'EOF'",
  "const c = require('child_process');",
  "const t = (cmd, args, o) => { const r = c.spawnSync(cmd, args, o); return cmd + ' ' + (o && o.cwd ? 'cwd ' : '') + (r.error ? r.error.code : 'ok ' + String(r.stdout).trim().slice(0, 30)); };",
  "console.log(['sh', '/bin/sh', '/usr/bin/sh', 'bash', '/bin/bash', '/usr/bin/bash'].map((cmd) => t(cmd, ['-c', 'echo x'])).join(' | '));",
  "console.log(['sh', '/bin/sh'].map((cmd) => t(cmd, ['-c', 'echo x'], { cwd: '/workspace' })).join(' | '));",
  "console.log('exists ' + require('fs').existsSync('/workspace/s2') + ' path ' + process.env.PATH);",
  "EOF",
];

group('spawn-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'spawn-probe',
    timeoutMs: 900000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 600000).catch(() => {});
      for (const line of PROBE) {
        await type(line);
        await press('Enter');
      }
      await type('node /workspace/spawnprobe.js; echo probe-done-$?');
      await press('Enter');
      await settle("globalThis.thebird.text().includes('probe-done-')", 600000).catch(() => {});
      seen.text = await evaluate('globalThis.thebird.text()');
    },
  });
  const text = seen.text ?? '';
  check('spawn probe: how sh and bash resolve under the npm environment', text.includes('probe-done-0'), JSON.stringify(text.split('\n').filter((line) => /ok|ENOENT|exists|probe-done/.test(line)).slice(-8)));
});

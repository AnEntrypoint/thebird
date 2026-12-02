import { check, getRelay, group, runAt } from '../shared.mjs';

const STEPS = [
  { name: 'heredoc-unquoted', lines: ['mkdir -p /workspace/s2 && cat > /workspace/s2/a.txt << EOF', 'hello $((1+2))', 'EOF', "sed 's/^/OUT:/' /workspace/s2/a.txt"], expect: 'OUT:hello 3' },
  { name: 'heredoc-dash', lines: ["cat > /workspace/s2/b.txt <<-'EOT'", '\tindented', '\tEOT', "sed 's/^/OUT:/' /workspace/s2/b.txt"], expect: 'OUT:indented' },
  { name: 'npm-init', command: 'cd /workspace/s2 && npm init -y >/dev/null && npm pkg get name', expect: '"s2"' },
  { name: 'npm-run', command: "cd /workspace/s2 && npm pkg set scripts.hi='echo hi-$((40+2))' >/dev/null && npm run hi", expect: 'hi-42' },
  { name: 'npm-test', command: "cd /workspace/s2 && npm pkg set scripts.test='echo tests-$((40+2))' >/dev/null && npm test", expect: 'tests-42' },
  { name: 'npm-view', command: 'npm view express version', expect: '5.' },
  { name: 'npm-install', command: 'cd /workspace/s2 && npm install express >/dev/null 2>&1 && npm ls express', expect: 'express@' },
  { name: 'npx', command: 'cd /workspace/s2 && npx -y semver -i patch 1.2.3', expect: '1.2.4' },
  { name: 'background-server', command: "node -e \"require('http').createServer((q, s) => s.end('OUT:' + String(6 * 7))).listen(8099)\" & sleep 2; curl -s http://127.0.0.1:8099/", expect: 'OUT:42' },
];

const marker = (name) => 'MARK-' + name;

group('shell-stage2', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'shell-stage2',
    timeoutMs: 1500000,
    interact: async ({ type, press, evaluate, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000).then(() => true, () => false);
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 600000).catch(() => {});
      for (const step of STEPS) {
        const lines = step.lines ?? [step.command];
        for (const line of lines) {
          await type(line);
          await press('Enter');
        }
        await type('echo ' + marker(step.name) + '-$?');
        await press('Enter');
        await settle("globalThis.thebird.text().split('\\n').some((line) => line.startsWith('" + marker(step.name) + "-'))", 900000).catch(() => {});
      }
      seen.text = await evaluate('globalThis.thebird.text()');
    },
  });
  const lines = (seen.text ?? '').split('\n');
  const markAt = (name) => lines.findIndex((line) => line.startsWith(marker(name) + '-'));
  let previous = -1;
  for (const step of STEPS) {
    const at = markAt(step.name);
    const exit = at >= 0 ? lines[at].slice(marker(step.name).length + 1).trim() : null;
    const body = lines.slice(previous + 1, at >= 0 ? at : undefined).join('\n');
    check('stage 2: ' + step.name + ' runs and prints ' + step.expect, exit === '0' && body.includes(step.expect), JSON.stringify({ exit, body: body.slice(-400) }));
    if (at >= 0) previous = at;
  }
});

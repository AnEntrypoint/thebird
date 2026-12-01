import { check, getRelay, group, runAt } from '../shared.mjs';

const STEPS = [
  { name: 'heredoc-unquoted', command: "mkdir -p /workspace/s2 && cat > /workspace/s2/a.txt << EOF\nhello $((1+2))\nEOF\ncat /workspace/s2/a.txt", expect: 'hello 3' },
  { name: 'heredoc-dash', command: "cat > /workspace/s2/b.txt <<-'EOT'\n\tindented\n\tEOT\ncat /workspace/s2/b.txt", expect: 'indented' },
  { name: 'npm-init', command: "cd /workspace/s2 && npm init -y >/dev/null && npm pkg get name", expect: '"s2"' },
  { name: 'npm-run', command: "cd /workspace/s2 && npm pkg set scripts.hi='echo hi-from-npm' >/dev/null && npm run hi", expect: 'hi-from-npm' },
  { name: 'npm-test', command: "cd /workspace/s2 && npm pkg set scripts.test='echo tests-pass' >/dev/null && npm test", expect: 'tests-pass' },
  { name: 'npm-view', command: "npm view express version", expect: '5.' },
  { name: 'npm-install', command: "cd /workspace/s2 && npm install express >/dev/null 2>&1 && npm ls express", expect: 'express@' },
  { name: 'npx', command: "cd /workspace/s2 && npx -y semver 1.2.3", expect: '1.2.3' },
  { name: 'background-server', command: "node -e \"require('http').createServer((q, s) => s.end('served')).listen(8099)\" & sleep 2; curl -s http://127.0.0.1:8099/", expect: 'served' },
];

const marker = (name) => 'MARK-' + name;

group('shell-stage2', async () => {
  const relay = await getRelay();
  const seen = { results: {} };
  await runAt(relay.url + '?edge=1', {
    label: 'shell-stage2',
    timeoutMs: 1500000,
    interact: async ({ type, press, evaluate, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000).then(() => true, () => false);
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 600000).catch(() => {});
      for (const step of STEPS) {
        await type(step.command + '; echo ' + marker(step.name) + '-$?');
        await press('Enter');
        await settle("globalThis.thebird.text().split('\\n').some((line) => line.startsWith('" + marker(step.name) + "-'))", 900000).catch(() => {});
      }
      seen.text = await evaluate('globalThis.thebird.text()');
    },
  });
  const text = seen.text ?? '';
  for (const step of STEPS) {
    const lines = text.split('\n');
    const at = lines.findIndex((line) => line.startsWith(marker(step.name) + '-'));
    const before = lines.findIndex((line) => line.startsWith(marker(step.name) + '-') || false);
    const exit = at >= 0 ? lines[at].slice(marker(step.name).length + 1).trim() : null;
    const previousMark = STEPS.slice(0, STEPS.indexOf(step)).map((prior) => lines.findIndex((line) => line.startsWith(marker(prior.name) + '-'))).filter((index) => index >= 0).pop() ?? -1;
    const body = lines.slice(previousMark + 1, at >= 0 ? at : undefined).join('\n');
    const ok = exit === '0' && body.includes(step.expect);
    check('stage 2: ' + step.name + ' runs and prints ' + step.expect, ok, JSON.stringify({ exit, body: body.slice(-400) }));
  }
});

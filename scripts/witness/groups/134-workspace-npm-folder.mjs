import { check, getRelay, group, runAt } from '../shared.mjs';

const STEPS = [
  { name: 'user-npm-folder', command: 'mkdir -p /workspace/npm && echo mine > /workspace/npm/notes.txt', pattern: '' },
  { name: 'npm-version', command: 'npm -v', pattern: '^\\d+\\.\\d+\\.\\d+$' },
  { name: 'user-file-kept', command: 'cat /workspace/npm/notes.txt | sed "s/^/U:/"', pattern: '^U:mine$' },
  { name: 'ls-lists-folder', command: 'ls /workspace', pattern: '(^|\\s)npm(\\s|$)' },
  { name: 'node-runs', command: 'node -p "1 + 1"', pattern: '^2$' },
  { name: 'write-after-npm', command: 'echo after-npm > /workspace/after.txt && cat /workspace/after.txt', pattern: '^after-npm$' },
  { name: 'user-file-after', command: 'cat /workspace/npm/notes.txt | sed "s/^/V:/"', pattern: '^V:mine$' },
];

const marker = (name) => 'MARK-' + name;

group('workspace-npm-folder', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'workspace-npm-folder',
    timeoutMs: 1500000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 600000).catch(() => {});
      for (const step of STEPS) {
        await type(step.command);
        await press('Enter');
        await type('echo ' + marker(step.name) + '-$?');
        await press('Enter');
        await settle("globalThis.thebird.text().split('\\n').some((line) => line.startsWith('" + marker(step.name) + "-'))", 180000).catch(() => {});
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
    const pass = exit === '0' && (step.pattern === '' || new RegExp(step.pattern, 'm').test(body));
    check('workspace npm folder: ' + step.name, pass, JSON.stringify({ exit, body: body.slice(-300) }));
    if (at >= 0) previous = at;
  }
}, { deadlineMs: 1800000 });
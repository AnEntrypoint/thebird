import { check, getRelay, group, runAt } from '../shared.mjs';

const STEPS = [
  { name: 'grep', command: "printf 'alpha\\nbeta\\n' | grep bet", pattern: '^beta$' },
  { name: 'grep-red', command: "printf 'alpha\\nbeta\\n' | grep -c bet", pattern: '^1$' },
  { name: 'find', command: 'mkdir -p ft && touch ft/a.txt && find ft -name a.txt', pattern: '^ft/a.txt$' },
  { name: 'xargs', command: "printf 'x1\n' | xargs echo xa-", pattern: '^xa- x1$' },
  { name: 'head', command: "printf '1\\n2\\n3\\n' | head -n 1", pattern: '^1$' },
  { name: 'head-red', command: "printf '1\\n2\\n3\\n' | head -n 2 | tail -n 1", pattern: '^2$' },
  { name: 'tail', command: "printf '1\\n2\\n3\\n' | tail -n 1", pattern: '^3$' },
  { name: 'sort', command: "printf 'b\\na\\n' | sort | head -n 1", pattern: '^a$' },
  { name: 'uniq', command: "printf 'u\\nu\\nv\\n' | uniq | wc -l", pattern: '^2$' },
  { name: 'wc', command: "printf 'a b\n' | wc -w", pattern: '^2$' },
  { name: 'cut', command: 'echo k:v | cut -d: -f2', pattern: '^v$' },
  { name: 'tr', command: 'echo abc | tr a-z A-Z', pattern: '^ABC$' },
  { name: 'sed', command: "echo s1 | sed 's/1/Z/'", pattern: '^sZ$' },
  { name: 'awk', command: "echo 1 2 | awk '{print $2}'", pattern: '^2$' },
  { name: 'diff', command: "printf 'a\\nb\\n' > d1.txt && printf 'a\\nc\\n' > d2.txt && (diff d1.txt d2.txt; true)", pattern: '^2c2$' },
  { name: 'jq', command: "echo '{\"a\":5}' | jq .a", pattern: '^5$' },
];

const marker = (name) => 'MARK-' + name;

group('shell-tools', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'shell-tools',
    timeoutMs: 1500000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 600000).catch(() => {});
      for (const step of STEPS) {
        await type(step.command);
        await press('Enter');
        await type('echo ' + marker(step.name) + '-$?');
        await press('Enter');
        const answered = await settle("globalThis.thebird.text().split('\\n').some((line) => line.startsWith('" + marker(step.name) + "-'))", 180000);
        console.log(`STEP shell-tools ${step.name} ${answered ? 'answered' : 'no answer within 180 s'}`);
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
    check('shell tool ' + step.name + ' runs in the sandbox and prints its result', exit === '0' && new RegExp(step.pattern, 'm').test(body), JSON.stringify({ exit, body: body.slice(-300) }));
    if (at >= 0) previous = at;
  }
}, { deadlineMs: 1800000 });
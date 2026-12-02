import { check, getRelay, group, runAt } from '../shared.mjs';

const STEPS = [
  {
    "name": "timer",
    "label": "a pending timer in node -e fires and the run ends",
    "command": "node -e \"setTimeout(() => console.log('timer-' + (20 + 1)), 300)\"",
    "pattern": "timer-21"
  },
  {
    "name": "loop",
    "label": "a synchronous loop of three million steps finishes",
    "command": "node -p \"let n = 0; for (let i = 0; i < 3000000; i++) n += i; n\"",
    "pattern": "^4499998500000$"
  }
];

const marker = (name) => 'MARK-' + name;

group("loops", async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: "loops",
    timeoutMs: 1500000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 600000).catch(() => {});
      for (const step of STEPS) {
        await type(step.command);
        await press('Enter');
        await type('echo ' + marker(step.name) + '-$?');
        await press('Enter');
        await settle("globalThis.thebird.text().split('\\n').some((line) => line.startsWith('" + marker(step.name) + "-'))", 900000).catch(() => {});
      }
      seen.text = await evaluate('globalThis.thebird.text()');
    },
  });
  const lines = (seen.text ?? '').split('\n');
  const markAt = (name) => lines.findIndex((line) => line.startsWith(marker(name) + '-'));
  const results = new Map();
  let previous = -1;
  for (const step of STEPS) {
    const at = markAt(step.name);
    const exit = at >= 0 ? lines[at].slice(marker(step.name).length + 1).trim() : null;
    const body = lines.slice(previous + 1, at >= 0 ? at : undefined).join('\n');
    const pass = exit === '0' && new RegExp(step.pattern, 'm').test(body);
    results.set(step.name, pass);
    check(step.label, pass, JSON.stringify({ exit, body: body.slice(-400) }));
    if (at >= 0) previous = at;
  }
});

import { check, getRelay, group, runAt } from '../shared.mjs';

const STEPS = [
  {
    "name": "seed",
    "label": "touch: the sandbox writes a file and sets both times to 2020",
    "command": "node -e \"require('fs').writeFileSync('t11', 'x'); require('fs').utimesSync('t11', 1600000000, 1600000000)\"",
    "pattern": ""
  },
  {
    "name": "touch-m",
    "label": "touch -m moves the mtime to now and keeps the atime at 2020",
    "command": "touch -m t11 && node -p \"const s = require('fs').statSync('t11'); [Math.round(s.mtimeMs / 1000) > 1600000000, Math.round(s.atimeMs / 1000)].join(' ')\"",
    "pattern": "^true 1600000000$"
  },
  {
    "name": "reseed",
    "label": "reseed the times before touch -a",
    "command": "node -e \"require('fs').utimesSync('t11', 1600000000, 1600000000)\"",
    "pattern": ""
  },
  {
    "name": "touch-a",
    "label": "touch -a moves the atime to now and keeps the mtime at 2020",
    "command": "touch -a t11 && node -p \"const s = require('fs').statSync('t11'); [Math.round(s.mtimeMs / 1000), Math.round(s.atimeMs / 1000) > 1600000000].join(' ')\"",
    "pattern": "^1600000000 true$"
  }
];

const marker = (name) => 'MARK-' + name;

group("shell-touch-times", async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: "shell-touch-times",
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

import { check, getRelay, group, runAt } from '../shared.mjs';

const STEPS = [
  {
    "name": "pipe",
    "label": "a node stage pipes into a sed stage",
    "command": "node -p \"7 * 6\" | sed \"s/^/P:/\"",
    "pattern": "^P:42$"
  },
  {
    "name": "bash-nested",
    "label": "bash -c runs node inside the sandbox bash",
    "command": "bash -c 'node -p \"6 * 7\"'",
    "pattern": "^42$"
  },
  {
    "name": "subshell",
    "label": "a subshell runs its words",
    "command": "(echo sub-$((2+5)))",
    "pattern": "^sub-7$"
  },
  {
    "name": "command-substitution",
    "label": "a command substitution nests inside echo",
    "command": "echo outer-$(echo inner-$((3*3)))",
    "pattern": "^outer-inner-9$"
  }
];

const marker = (name) => 'MARK-' + name;

group("nested", async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: "nested",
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

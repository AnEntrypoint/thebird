import { check, getRelay, group, runAt } from '../shared.mjs';

const STEPS = [
  {
    "name": "which-node",
    "label": "which node names node",
    "command": "which node",
    "pattern": "^node$"
  },
  {
    "name": "type-node",
    "label": "type node reports node as a shell builtin",
    "command": "type node",
    "pattern": "node is a shell builtin"
  },
  {
    "name": "node-version",
    "label": "node -v prints a version",
    "command": "node -v",
    "pattern": "^v\\d+\\.\\d+\\.\\d+$"
  },
  {
    "name": "node-typeof",
    "label": "node -p reads typeof process",
    "command": "node -p \"typeof process\"",
    "pattern": "^object$"
  },
  {
    "name": "node-argv",
    "label": "a node script reads its argument from process.argv",
    "command": "printf '%s\\n' 'console.log(process.argv[2])' > n46.js && node n46.js hi-$((40+2))",
    "pattern": "^hi-42$"
  },
  {
    "name": "npm-version",
    "label": "npm -v prints a version",
    "command": "npm -v",
    "pattern": "^\\d+\\.\\d+\\.\\d+$"
  }
];

const marker = (name) => 'MARK-' + name;

group("node-npm-edge", async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: "node-npm-edge",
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

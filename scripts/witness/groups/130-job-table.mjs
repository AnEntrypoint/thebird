import { check, getRelay, group, runAt } from '../shared.mjs';

const STEPS = [
  {
    "name": "bg-start",
    "label": "a trailing & starts a job and prints its number",
    "command": "echo bg-out > j130.txt &",
    "pattern": "\\[1\\] started"
  },
  {
    "name": "bg-wait",
    "label": "wait returns once the first job has finished",
    "command": "wait",
    "pattern": ""
  },
  {
    "name": "bg-result",
    "label": "the backgrounded redirect wrote its file",
    "command": "cat j130.txt | sed \"s/^/J:/\"",
    "pattern": "^J:bg-out$"
  },
  {
    "name": "jobs-done",
    "label": "jobs lists a finished job as Done",
    "command": "jobs",
    "pattern": "^\\[1\\] Done"
  },
  {
    "name": "long-start",
    "label": "a second job starts",
    "command": "sleep 3 &",
    "pattern": "\\[2\\] started"
  },
  {
    "name": "jobs-running",
    "label": "jobs lists a running job as Running",
    "command": "jobs",
    "pattern": "^\\[2\\] Running"
  },
  {
    "name": "wait-all",
    "label": "wait with no arguments waits for every job",
    "command": "wait",
    "pattern": ""
  },
  {
    "name": "and-or",
    "label": "&& and the arithmetic expansion run in the foreground",
    "command": "echo amp-$((1+1)) && echo amp-$((2+2))",
    "pattern": "^amp-4$"
  },
  {
    "name": "once",
    "label": "a line prints its output once",
    "command": "echo dup-one",
    "pattern": "^dup-one$"
  },
  {
    "name": "quoted-start",
    "label": "a quoted ampersand inside a backgrounded command stays a character",
    "command": "echo \"q&r\" > q130.txt &",
    "pattern": "\\[3\\] started"
  },
  {
    "name": "quoted-wait",
    "label": "wait for the quoted-ampersand job",
    "command": "wait",
    "pattern": ""
  },
  {
    "name": "quoted-result",
    "label": "the quoted-ampersand file keeps the ampersand",
    "command": "cat q130.txt | sed \"s/&/AND/\"",
    "pattern": "^qANDr$"
  }
];

const marker = (name) => 'MARK-' + name;

group("job-table", async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: "job-table",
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
  check("in-page bash runs a background job and waits for it, and keeps &&, redirects and quoted ampersands", ["bg-start","bg-result","and-or","quoted-result"].every((name) => results.get(name) === true), JSON.stringify(Object.fromEntries(results)));
  check('a line prints its output once, not twice', (seen.text ?? '').split('\n').filter((line) => line === 'dup-one').length === 1, JSON.stringify((seen.text ?? '').split('\n').filter((line) => line.includes('dup-one'))));
}, { deadlineMs: 1800000 });
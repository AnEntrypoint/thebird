import { check, getRelay, group, runAt } from '../shared.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const DIR = '/workspace/_dashboard';
const APP = [
  "fetch('data.json').then((r) => r.json()).then((d) => {",
  "  const list = document.getElementById('task-list');",
  "  d.tasks.forEach((t) => { const li = document.createElement('li'); li.textContent = t.name + ' - ' + t.status; list.appendChild(li); });",
  '});',
];

group('seed-heredoc', async () => {
  const relay = await getRelay();
  const seen = {};
  const result = await runAt(relay.url + '?edge=1', {
    label: 'seed-heredoc',
    timeoutMs: 300000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await type('rm -rf ' + DIR + ' && mkdir -p ' + DIR);
      await press('Enter');
      await sleep(4000);
      for (const [name, lines] of [['index.html', ['<!doctype html>', '<title>Work Progress Dashboard</title>']], ['app.js', APP]]) {
        await type("cat > " + DIR + '/' + name + " << 'EOF'");
        await press('Enter');
        for (const line of lines) { await type(line); await press('Enter'); await sleep(150); }
        await type('EOF');
        await press('Enter');
        for (let i = 0; i < 60; i++) { await sleep(1000); if (/thebird \/workspace> *$/.test(await evaluate('globalThis.thebird.text()'))) break; }
        await sleep(1000);
      }
      seen.screen = await evaluate('globalThis.thebird.text().slice(-900)');
    },
  });
  const reread = await runAt(relay.url + '?edge=1', {
    label: 'seed-heredoc-read',
    timeoutMs: 200000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.app = await evaluate("import(new URL('web/shims/fs.js', location.href).href).then(async (fs) => { await fs.hydrate(); try { return fs.readFileSync('/workspace/_dashboard/app.js', 'utf8'); } catch (e) { return 'MISSING ' + e.message; } })");
    },
  });
  const logs = (result?.logs ?? []).filter((line) => /\[shell\] run/.test(line)).map((line) => line.slice(0, 200));
  const screen = String(seen.screen ?? '');
  const app = String(seen.app ?? '');
  check('the app.js heredoc writes exactly its body, with no shell text inside it', app.includes("getElementById('task-list')") && !app.includes('__thebird') && !app.includes('EOF') && app.split('\\n').filter((l) => l.startsWith('fetch(')).length === 1, JSON.stringify({ app: app.slice(0, 400), shellRuns: logs.slice(0, 6) }));
});

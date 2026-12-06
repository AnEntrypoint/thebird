import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dashboardIds } from '../dashboard-ids.mjs';
import { join } from 'node:path';
import { check, getRelay, group, runAt , LIVE_BUDGET_MS, LIVE_TURN_STEPS } from '../shared.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const OUT = '/workspace/tmp/thebird/dashboard-fix';
const DIR = '/workspace/_dashboard';
const FILES = {
  'index.html': [
    '<!doctype html>',
    '<html><head><title>Work Progress Dashboard</title><link rel="stylesheet" href="styles.css"></head>',
    '<body><h1>Work Progress Dashboard</h1><ul id="tasks"></ul><script src="app.js"></script></body></html>',
  ],
  'app.js': [
    "fetch('data.json').then((r) => r.json()).then((d) => {",
    "  const list = document.getElementById('task-list');",
    "  d.tasks.forEach((t) => { const li = document.createElement('li'); li.textContent = t.name + ' - ' + t.status; list.appendChild(li); });",
    '});',
  ],
  'data.json': ['{"tasks":[{"name":"Design","status":"done"},{"name":"Build","status":"in progress"}]}'],
};
const before = Object.fromEntries(Object.entries(FILES).map(([name, lines]) => [name, lines.join('\n') + '\n']));
const ENV = (() => {
  const text = readFileSync('/workspace/fxtest/.env', 'utf8');
  return Object.fromEntries(text.split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));
})();

group('fx-fix-dashboard', async () => {
  const relay = await getRelay();
  const url = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
  const seen = {};
  const started = Date.now();
  await runAt(url, {
    label: 'fx-fix-dashboard',
    timeoutMs: LIVE_BUDGET_MS,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.applied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: ENV.APIKEY ?? '', model: ENV.MODEL ?? '', gatewayChatUrl: ENV.URL ?? '' }) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey); })()');
      await type('rm -rf ' + DIR + ' && mkdir -p ' + DIR);
      await press('Enter');
      await sleep(4000);
      for (const [name, lines] of Object.entries(FILES)) {
        await type('cat > ' + DIR + '/' + name + " << 'EOF'");
        await press('Enter');
        for (const line of lines) { await type(line); await press('Enter'); await sleep(150); }
        await type('EOF');
        await press('Enter');
        for (let i = 0; i < 60; i++) { await sleep(1000); if (/thebird \/workspace> *$/.test(await evaluate('globalThis.thebird.text()'))) break; }
        await sleep(1000);
      }
      await sleep(4000);
      seen.seededScreen = await evaluate('globalThis.thebird.text().slice(-400)');
    },
  });
  const beforeRead = await runAt(url, {
    label: 'fx-fix-dashboard-before',
    timeoutMs: 300000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.before = JSON.parse(await evaluate("import(new URL('web/shims/fs.js', location.href).href).then(async (fs) => { await fs.hydrate(); const out = {}; for (const name of fs.readdirSync('__DIR__')) { try { out[name] = fs.readFileSync('__DIR__/' + name, 'utf8'); } catch (e) { out[name] = 'ERR ' + e.message; } } return JSON.stringify(out); }).catch((e) => JSON.stringify({ importError: e.message }))".replaceAll('__DIR__', DIR)));
    },
  });
  const turnStart = await runAt(url, {
    label: 'fx-fix-dashboard-turn',
    timeoutMs: LIVE_BUDGET_MS,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.applied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: ENV.APIKEY ?? '', model: ENV.MODEL ?? '', gatewayChatUrl: ENV.URL ?? '' }) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey); })()');
      await type('fx ask "fix the work progress dashboard"');
      await press('Enter');
      for (let i = 0; i < LIVE_TURN_STEPS; i++) {
        const text = await evaluate('globalThis.thebird.text()');
        if (text.split('fix the work progress dashboard"').slice(1).join('').includes('thebird /workspace> ') && text.split('fix the work progress dashboard"').slice(1).join('').trim().length > 40) break;
        await sleep(2000);
      }
      seen.turnScreen = await evaluate('globalThis.thebird.text()');
    },
  }).then((turn) => { seen.logs = turn?.logs ?? []; });
  seen.turnS = Math.round((Date.now() - started) / 1000);
  await runAt(url, {
    label: 'fx-fix-dashboard-read',
    timeoutMs: 300000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      const raw = await evaluate("import(new URL('web/shims/fs.js', location.href).href).then(async (fs) => { await fs.hydrate(); const out = {}; for (const name of fs.readdirSync('/workspace/_dashboard')) { try { out[name] = fs.readFileSync('/workspace/_dashboard/' + name, 'utf8'); } catch (e) { out[name] = 'ERR ' + e.message; } } return JSON.stringify(out); }).catch((e) => JSON.stringify({ importError: e.message }))");
      seen.after = JSON.parse(raw);
    },
  });
  const after = seen.after ?? {};
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(join(OUT, 'before'), { recursive: true });
  mkdirSync(join(OUT, 'after'), { recursive: true });
  for (const [name, text] of Object.entries(seen.before ?? before)) writeFileSync(join(OUT, 'before', name), String(text));
  for (const [name, text] of Object.entries(after)) writeFileSync(join(OUT, 'after', name), String(text));
  const lines = (seen.logs ?? []).filter((line) => /\[fx stage\] (run-report|prompt-done|ask-start|sync-)/.test(line) && line.startsWith('worker')).map((line) => line.slice(0, 1200));
  writeFileSync(join(OUT, 'actions.txt'), lines.join('\n') + '\n\n--- turn screen ---\n' + String(seen.turnScreen ?? '') + '\n\n--- seeded screen ---\n' + String(seen.seededScreen ?? ''));
  check('the model finished its turn (the prompt is followed by a new prompt line)', String(seen.turnScreen ?? '').split('fix the work progress dashboard"').slice(1).join('').trim().length > 40, JSON.stringify({ turnS: seen.turnS, applied: seen.applied }));
  const indexHtml = String(after['index.html'] ?? '');
  const appJs = String(after['app.js'] ?? '');
  const { lookedUp, missing: missingIds } = dashboardIds(indexHtml, appJs);
  check('the fixed dashboard: every element id app.js looks up exists in index.html', lookedUp.length > 0 && missingIds.length === 0, JSON.stringify({ lookedUp, missingIds }));
  check('the after-files are readable from a second page load', Object.keys(after).length > 0 && !after.importError, JSON.stringify({ names: Object.keys(after), importError: after.importError ?? null }));
});

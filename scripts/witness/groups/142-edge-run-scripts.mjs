import { check, getRelay, group, runAt } from '../shared.mjs';

const PAGE_SCRIPT = `(async () => {
  const mod = await import(new URL('web/edge-in-page.js', location.href).href);
  await mod.startEdge();
  const st = globalThis.THEBIRD_EDGE;
  await st.fs.mkdir('/workspace/_dashboard', { recursive: true });
  await st.fs.writeText('/workspace/_dashboard/index.html', '<!doctype html><title>Work Progress Dashboard</title>\\n');
  const forms = {
    one: 'return 1;',
    requireFs: "const fs = require('fs'); return fs.readdirSync('/workspace/_dashboard');",
    asyncImportFs: "const fs = await import('node:fs'); return fs.readdirSync('/workspace/_dashboard');",
    appendAndRead: "const fs = require('fs'); fs.appendFileSync('/workspace/_dashboard/index.html', 'LIVE-CHECK\\\\n'); return fs.readFileSync('/workspace/_dashboard/index.html', 'utf8');",
  };
  const out = {};
  for (const [name, source] of Object.entries(forms)) {
    out[name] = JSON.parse(await mod.edgeBridge.run(JSON.stringify({ runId: 'witness-' + name, prelude: '', bootstrap: '', source, sourceName: '<body>', isModule: false, budgetMs: 60000, denyNodeIo: false, handle: 1, verbs: '{}', root: '/workspace' })));
  }
  return JSON.stringify(out);
})()`;

group('edge-run-scripts', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'edge-run-scripts',
    timeoutMs: 600000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.raw = await evaluate(PAGE_SCRIPT);
    },
  });
  const out = seen.raw ? JSON.parse(seen.raw) : {};
  check('a run script returns its value through the page edge engine', out.one?.error === null && out.one?.value === '1', JSON.stringify(out.one ?? seen.raw ?? null).slice(0, 400));
  check('a model-style require(fs) script lists the dashboard', out.requireFs?.error === null && JSON.parse(out.requireFs?.value ?? 'null')?.includes('index.html'), JSON.stringify(out.requireFs ?? null).slice(0, 400));
  check('a model-style await import(node:fs) script lists the dashboard', out.asyncImportFs?.error === null && JSON.parse(out.asyncImportFs?.value ?? 'null')?.includes('index.html'), JSON.stringify(out.asyncImportFs ?? null).slice(0, 400));
  check('a run script appends LIVE-CHECK to the dashboard and reads it back', out.appendAndRead?.error === null && String(JSON.parse(out.appendAndRead?.value ?? 'null') ?? '').includes('LIVE-CHECK'), JSON.stringify(out.appendAndRead ?? null).slice(0, 400));
});

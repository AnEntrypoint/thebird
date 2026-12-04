import { execFileSync } from 'node:child_process';
import { check, getRelay, group, profileDir, runAt } from '../shared.mjs';

const RUNS = Number(process.env.EDGE_MEMORY_RUNS ?? 6);
const FILES = Number(process.env.EDGE_MEMORY_FILES ?? 200);
const FILE_KB = Number(process.env.EDGE_MEMORY_FILE_KB ?? 50);
const PLAIN_PER_RUN_MB = Number(process.env.EDGE_MEMORY_PLAIN_PER_RUN_MB ?? 25);
const SYNC_PER_RUN_MB = Number(process.env.EDGE_MEMORY_SYNC_PER_RUN_MB ?? 25);
const FIRST_SYNC_MB = Number(process.env.EDGE_MEMORY_FIRST_SYNC_MB ?? 250);
const HEADROOM_MB = Number(process.env.EDGE_MEMORY_HEADROOM_MB ?? 700);

const processTable = () => execFileSync('ps', ['-eo', 'pid,ppid,rss,args'], { encoding: 'utf8' })
  .split('\n').slice(1).map((line) => line.trim()).filter(Boolean)
  .map((line) => { const parts = line.split(/\s+/); return { pid: Number(parts[0]), ppid: Number(parts[1]), rssKb: Number(parts[2]), args: parts.slice(3).join(' ') }; });

const browserRssMb = () => {
  const table = processTable();
  const profile = profileDir();
  const browser = table.find((p) => p.args.includes('--user-data-dir=' + profile) && !p.args.includes('--type='));
  if (!browser) return null;
  const children = new Map();
  for (const p of table) children.set(p.ppid, [...(children.get(p.ppid) ?? []), p]);
  let total = 0;
  const stack = [browser];
  while (stack.length) { const p = stack.pop(); total += p.rssKb; for (const c of children.get(p.pid) ?? []) stack.push(c); }
  return Math.round(total / 1024);
};

const PRELUDE = "const fx = globalThis.fxHost; (async () => { try { const fn = (0, eval)(fx.source); const result = await fn(undefined, require, undefined); fx.finish(JSON.stringify(result === undefined ? null : result), undefined, -1); } catch (error) { fx.finish(undefined, String(error && error.stack || error), 1); } })();";

const SETUP = `(async () => {
  globalThis.__memModules = {
    edge: await import(new URL('web/edge-in-page.js', location.href).href),
    builtin: await import(new URL('web/edge-builtin.js', location.href).href),
    fs: await import(new URL('web/shims/fs.js', location.href).href),
  };
  return 'ready';
})()`;

const runSource = (r) => `(async () => {
  const bridge = globalThis.__memModules.builtin.treeSyncedBridge(globalThis.__memModules.edge.edgeBridge);
  return bridge.run(JSON.stringify({ runId: 'memtest-synced-${r}-' + Date.now(), prelude: ${JSON.stringify(PRELUDE)}, bootstrap: '', source: '(async (gm, requireFx) => { return ${r}; })', sourceName: '<body>', isModule: false, budgetMs: 60000, denyNodeIo: false, handle: 1, verbs: '{}', root: '/workspace' }));
})()`;

const plainSource = (r) => `(async () => {
  return globalThis.__memModules.edge.edgeBridge.run(JSON.stringify({ runId: 'memtest-plain-${r}-' + Date.now(), prelude: ${JSON.stringify(PRELUDE)}, bootstrap: '', source: '(async (gm, requireFx) => { return ${r}; })', sourceName: '<body>', isModule: false, budgetMs: 60000, denyNodeIo: false, handle: 1, verbs: '{}', root: '/workspace' }));
})()`;

const writeTree = `(async () => {
  const fs = globalThis.__memModules.fs;
  fs.mkdirSync('/workspace/memtest', { recursive: true });
  const block = 'x'.repeat(${FILE_KB} * 1024);
  for (let i = 0; i < ${FILES}; i++) fs.writeFileSync('/workspace/memtest/f' + i + '.txt', block + i);
  return JSON.stringify({ files: ${FILES}, bytes: ${FILES} * ${FILE_KB} * 1024 });
})()`;

const heap = `(() => { const m = performance.memory; return m ? Math.round(m.usedJSHeapSize / 1048576) : null; })()`;

group('edge-memory', async () => {
  const relay = await getRelay();
  const log = [];
  const record = (step, extra = {}) => log.push({ step, rssMb: browserRssMb(), ...extra });
  await runAt(relay.url + '?edge=1', {
    label: 'edge-memory',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      record('boot');
      await evaluate(SETUP);
      record('modules');
      await evaluate(plainSource(0));
      record('engine');
      for (let r = 1; r <= RUNS; r++) {
        await evaluate("(async () => { const st = globalThis.THEBIRD_EDGE; const p = await st.spawn(['-e', '0']); await p.wait({ check: false }); return 1; })()");
        record('spawn-' + r);
      }
      await evaluate(writeTree);
      record('tree');
      for (let r = 1; r <= RUNS; r++) {
        const reply = await evaluate(plainSource(r));
        record('plain-' + r, { reply: String(reply).slice(0, 60) });
      }
      for (let r = 1; r <= RUNS; r++) {
        const reply = await evaluate(runSource(r));
        record('synced-' + r, { reply: String(reply).slice(0, 60), heap: await evaluate(heap) });
      }
    },
  });
  console.log('MEMORY ' + log.map((row) => row.step + ' rss=' + (row.rssMb ?? 'n/a') + 'MB').join(' | '));
  const rssOf = (step) => log.find((row) => row.step === step)?.rssMb ?? null;
  const delta = (from, to) => (rssOf(from) !== null && rssOf(to) !== null ? rssOf(to) - rssOf(from) : null);
  const perRun = (prefix) => { const first = rssOf(prefix + '-1'); const last = rssOf(prefix + '-' + RUNS); return first !== null && last !== null ? Math.round((last - first) / Math.max(1, RUNS - 1)) : null; };
  const spawnGrowth = (() => { const first = rssOf('spawn-1'); const last = rssOf('spawn-' + RUNS); return first !== null && last !== null ? Math.round((last - first) / Math.max(1, RUNS - 1)) : null; })();
  console.log('SPAWN per-spawn growth MB ' + spawnGrowth);
  const values = log.filter((row) => /^(plain|synced)-/.test(row.step));
  check('every plain and synced run returns its value with no error', values.every((row) => (row.reply ?? '').includes('"error":null') || /^\d+$/.test(row.reply ?? '')), JSON.stringify(values.map((row) => [row.step, row.reply])));
  const plainGrowth = perRun('plain');
  check(`plain runs (no sync) grow less than ${PLAIN_PER_RUN_MB} MB each`, plainGrowth !== null && plainGrowth < PLAIN_PER_RUN_MB, JSON.stringify({ perRunMb: plainGrowth, rows: log.map((row) => row.step + '=' + row.rssMb) }));
  const firstSync = delta('plain-' + RUNS, 'synced-1');
  check(`the first synced run (sync of the whole tree) adds less than ${FIRST_SYNC_MB} MB`, firstSync !== null && firstSync < FIRST_SYNC_MB, JSON.stringify({ firstSyncMb: firstSync }));
  const syncGrowth = perRun('synced');
  check(`synced runs grow less than ${SYNC_PER_RUN_MB} MB each`, syncGrowth !== null && syncGrowth < SYNC_PER_RUN_MB, JSON.stringify({ perRunMb: syncGrowth }));
  const peak = Math.max(...log.map((row) => row.rssMb ?? 0));
  const ceiling = (rssOf('engine') ?? 0) + HEADROOM_MB;
  check(`peak renderer memory stays within ${HEADROOM_MB} MB of the engine baseline`, peak < ceiling, JSON.stringify({ peakMb: peak, ceilingMb: ceiling, engineMb: rssOf('engine') }));
});

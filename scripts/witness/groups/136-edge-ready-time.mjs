import { check, getRelay, group, runAt } from '../shared.mjs';

group('edge-ready-time', async () => {
  const relay = await getRelay();
  const seen = {};
  const started = Date.now();
  await runAt(relay.url + '?edge=1', {
    label: 'edge-ready-time',
    timeoutMs: 1200000,
    initScript: "window.__pageErrors = []; addEventListener('error', (e) => __pageErrors.push('error: ' + (e.message || e.error?.message))); addEventListener('unhandledrejection', (e) => __pageErrors.push('rejection: ' + (e.reason?.message ?? e.reason))); const oe = console.error.bind(console); console.error = (...a) => { __pageErrors.push('console: ' + a.map(String).join(' ').slice(0, 300)); oe(...a); };",
    interact: async ({ evaluate, settle }) => {
      seen.settled = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 1200000);
      seen.state = await evaluate('document.body.dataset.edge');
      seen.marks = await evaluate('JSON.stringify(globalThis.THEBIRD_EDGE?.marks ?? null)');
      seen.cached = await evaluate('String(globalThis.THEBIRD_EDGE?.cached ?? null)');
      seen.error = await evaluate('String(globalThis.THEBIRD_EDGE?.error ?? null)');
      seen.decodedHit = await evaluate('String(globalThis.THEBIRD_EDGE?.decodedHit ?? null)');
      seen.pageErrors = await evaluate('JSON.stringify((window.__pageErrors || []).slice(0, 8))');
    },
  });
  const wallS = ((Date.now() - started) / 1000).toFixed(1);
  console.log('EDGE_READY state=' + seen.state + ' cached=' + seen.cached + ' ready_ms=' + (JSON.parse(seen.marks ?? 'null')?.ready ?? 'none') + ' decodedHit=' + seen.decodedHit + ' wall_s=' + wallS + ' error=' + seen.error + ' pageErrors=' + seen.pageErrors);
  const readyMs = JSON.parse(seen.marks ?? 'null')?.ready ?? Infinity;
  if (process.env.EDGE_EXPECT_WARM === '1') {
    check('warm start: the decoded engine cache hits and the engine is ready under 10 s', seen.state === 'ready' && seen.decodedHit === 'true' && readyMs < 10000, JSON.stringify({ state: seen.state, decodedHit: seen.decodedHit, readyMs }));
  } else {
    check('the edge engine reaches ready on the persistent profile', seen.state === 'ready', JSON.stringify(seen));
  }
});

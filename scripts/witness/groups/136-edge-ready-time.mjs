import { check, getRelay, group, runAt } from '../shared.mjs';

group('edge-ready-time', async () => {
  const relay = await getRelay();
  const seen = {};
  const started = Date.now();
  await runAt(relay.url + '?edge=1', {
    label: 'edge-ready-time',
    timeoutMs: 1200000,
    interact: async ({ evaluate, settle }) => {
      seen.settled = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 1200000);
      seen.state = await evaluate('document.body.dataset.edge');
      seen.marks = await evaluate('JSON.stringify(globalThis.THEBIRD_EDGE?.marks ?? null)');
      seen.cached = await evaluate('String(globalThis.THEBIRD_EDGE?.cached ?? null)');
    },
  });
  const wallS = ((Date.now() - started) / 1000).toFixed(1);
  console.log('EDGE_READY state=' + seen.state + ' cached=' + seen.cached + ' ready_ms=' + (JSON.parse(seen.marks ?? 'null')?.ready ?? 'none') + ' wall_s=' + wallS);
  check('the edge engine reaches ready on the persistent profile', seen.state === 'ready', JSON.stringify(seen));
});

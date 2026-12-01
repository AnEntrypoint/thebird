import { check, getRelay, group, runAt } from '../shared.mjs';

group('edge-start-fetches', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'edge-start-fetches',
    timeoutMs: 420000,
    interact: async ({ evaluate, settle }) => {
      seen.ready = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 300000).then(() => true, () => false);
      seen.state = await evaluate('THEBIRD_EDGE.state');
      seen.error = await evaluate('String(THEBIRD_EDGE.error ?? "")');
      seen.fetches = JSON.parse(await evaluate("JSON.stringify(performance.getEntriesByType('resource').filter((entry) => !entry.name.startsWith(location.origin)).map((entry) => [entry.name.slice(0, 160), Math.round(entry.startTime), Math.round(entry.duration), entry.initiatorType]))"));
      seen.external = JSON.parse(await evaluate("JSON.stringify(performance.getEntriesByType('resource').filter((entry) => entry.name.includes('wasmer')).map((entry) => entry.name.slice(0, 160)))"));
    },
  });
  console.log('EDGE-START-FETCHES ' + JSON.stringify(seen.fetches ?? []));
  check('edge start fetches report which hosts the sandbox contacts', Array.isArray(seen.fetches), JSON.stringify({ state: seen.state, error: seen.error, external: seen.external, fetches: seen.fetches }));
});

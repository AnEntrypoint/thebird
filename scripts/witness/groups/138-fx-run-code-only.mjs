import { check, getRelay, group, runAt } from '../shared.mjs';

group('fx-run-code-only', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'fx-run-code-only',
    timeoutMs: 600000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.names = await evaluate("JSON.stringify((globalThis.THEBIRD_FX_TOOLS ?? []).map((tool) => tool.name))");
    },
  });
  check('the page fx exposes only run_code, with the thebird tools as verbs inside it', seen.names === '["run_code"]', seen.names);
});

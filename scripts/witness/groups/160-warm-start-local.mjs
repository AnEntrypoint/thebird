import { check, group, runAt, getRelay } from '../shared.mjs';

const WARM_TARGET_MS = 10000;

group('warm-start-local', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'warm-start-local',
    timeoutMs: 600000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready' || document.body.dataset.shellMs", 300000).catch(() => {});
      seen.shellMs = Number(await evaluate("document.body.dataset.shellMs ?? 'NaN'"));
      await settle("['ready','failed'].includes(document.body.dataset.edge)", 300000).catch(() => {});
      seen.edge = await evaluate("document.body.dataset.edge ?? null");
      seen.marks = await evaluate('JSON.stringify(window.THEBIRD_EDGE?.marks ?? null)');
    },
  });
  const ready = seen.marks ? JSON.parse(seen.marks)?.ready : undefined;
  check('the warm shell reaches a prompt within 10 s on the local relay (no outbound proxy)', seen.shellMs > 0 && seen.shellMs < WARM_TARGET_MS, JSON.stringify({ shellMs: seen.shellMs }));
  check('the warm edge sandbox is ready within 10 s on the local relay', seen.edge === 'ready' && ready < WARM_TARGET_MS, JSON.stringify({ edge: seen.edge, readyMs: ready }));
});

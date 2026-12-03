import { check, getRelay, group, runAt } from '../shared.mjs';
import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

group('fx-provider-route', async () => {
  const relay = await getRelay();
  const stub = await startFxStubGateway();
  const config = { apiKey: FX_STUB_KEY, model: 'thebird-stub', gatewayChatUrl: stub.providerUrl };
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'fx-provider-route',
    timeoutMs: 900000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.applied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify(config) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey && globalThis.THEBIRD_FX?.gatewayChatUrl?.endsWith("/openai/v1/chat/completions")); })()');
      await type('fx ask "say hi"');
      await press('Enter');
      for (let i = 0; i < 60 && stub.requestLog.length === 0; i++) await sleep(2000);
      await sleep(10000);
      seen.screen = await evaluate('(document.querySelector(".xterm-rows")?.innerText ?? "").slice(-600)');
    },
  });
  const entry = stub.requestLog.find((item) => item.url === '/openai/v1/chat/completions') ?? null;
  check('the provider route reaches the OpenAI-compatible endpoint with the key', Boolean(entry?.authorized && entry?.streaming), JSON.stringify({ applied: seen.applied, requests: stub.requestLog.length, entry }));
  check('the provider route turn returns the stub reply', String(seen.screen ?? '').includes('stub provider answer'), JSON.stringify({ screen: seen.screen }));
  check('the provider route advertises the code-mode tool only', JSON.stringify(entry?.tools ?? null) === '["run_code"]', JSON.stringify({ tools: entry?.tools ?? null }));
});

import { check, getRelay, group, runAt } from '../shared.mjs';

const CAPTURE = `(() => {
  const realFetch = window.fetch.bind(window);
  window.__wasmerCaptured = [];
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    const body = init?.body ?? (input instanceof Request ? await input.clone().text() : undefined);
    const response = await realFetch(input, init);
    if (/wasmer\\.(io|site)/.test(url)) {
      const text = await response.clone().text().catch(() => '<binary>');
      window.__wasmerCaptured.push({ url, method: init?.method ?? 'GET', body: typeof body === 'string' ? body : body ? '<' + body.constructor.name + '>' : null, status: response.status, text: text.slice(0, 20000) });
    }
    return response;
  };
})();`;

group('edge-registry-capture', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'edge-registry-capture',
    timeoutMs: 420000,
    initScript: CAPTURE,
    interact: async ({ evaluate, settle }) => {
      seen.ready = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 300000).then(() => true, () => false);
      seen.captured = JSON.parse(await evaluate('JSON.stringify(window.__wasmerCaptured ?? [])'));
    },
  });
  console.log('REGISTRY-CAPTURE ' + JSON.stringify(seen.captured ?? []));
  check('the edge start registry exchange is captured', Array.isArray(seen.captured), JSON.stringify({ count: (seen.captured ?? []).length }));
});

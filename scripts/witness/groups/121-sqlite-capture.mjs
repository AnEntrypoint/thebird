import { check, getRelay, group, runAt } from '../shared.mjs';

const CAPTURE = `(() => {
  const realFetch = window.fetch.bind(window);
  window.__sqliteCapture = [];
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const response = await realFetch(input, init);
    if (/registry\\.wasmer\\.io|cdn\\.wasmer\\.io/.test(url)) {
      const bytes = new Uint8Array(await response.clone().arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      window.__sqliteCapture.push({ url, status: response.status, body: btoa(binary), request: typeof init?.body === 'string' ? init.body : null });
    }
    return response;
  };
})();`;

group('sqlite-capture', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'sqlite-capture',
    timeoutMs: 900000,
    initScript: CAPTURE,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 400000).catch(() => {});
      await evaluate("globalThis.__sqliteDone = null; THEBIRD_EDGE.wasmer.load('wasmer/sqlite').then((pkg) => { globalThis.__sqliteDone = 'ok ' + Object.keys(pkg).slice(0, 8).join(','); }, (e) => { globalThis.__sqliteDone = 'THREW ' + e.message; });");
      await settle('globalThis.__sqliteDone !== null', 900000).catch(() => {});
      seen.done = await evaluate('String(globalThis.__sqliteDone)');
      seen.capture = JSON.parse(await evaluate('JSON.stringify(window.__sqliteCapture ?? [])'));
    },
  });
  console.log('SQLITE-CAPTURE-DONE ' + seen.done);
  console.log('SQLITE-CAPTURE ' + JSON.stringify(seen.capture ?? []));
  check('the sqlite package and its registry answer are captured', Array.isArray(seen.capture) && seen.capture.length > 0, seen.done ?? 'no result');
});

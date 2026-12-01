import { check, getRelay, group, runAt } from '../shared.mjs';

const CODE = 'const result = (0, eval)("console.log(6*7)"); if (result !== undefined) console.log(String(result));';

group('qjs-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'qjs-probe',
    timeoutMs: 600000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 400000).catch(() => {});
      await evaluate("globalThis.__qjs = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'node', argv: ['-e', " + JSON.stringify(CODE) + "], cwd: '/workspace/probe', files: {} })).then((r) => { globalThis.__qjs = JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr.slice(-600) }); }, (e) => { globalThis.__qjs = 'THREW ' + e.message; });");
      await settle('globalThis.__qjs !== null', 400000).catch(() => {});
      seen.out = await evaluate('String(globalThis.__qjs)');
    },
  });
  console.log('QJS-PROBE ' + seen.out);
  check('the wrapped eval prints 42', String(seen.out).includes('42'), String(seen.out).slice(0, 800));
});

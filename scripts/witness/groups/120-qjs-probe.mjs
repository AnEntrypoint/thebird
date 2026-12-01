import { check, getRelay, group, runAt } from '../shared.mjs';

const VARIANTS = {
  vm: 'const vm = require("vm"); const result = vm.runInThisContext("console.log(6*7); 6*7"); if (result !== undefined) console.log(String(result));',
  sqlite: "const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(':memory:'); db.exec('create table t(x)'); db.prepare('insert into t values (?)').run(7); console.log('sqlite-value', db.prepare('select x from t').get().x);",
};

group('qjs-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'qjs-probe',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 400000).catch(() => {});
      for (const [name, code] of Object.entries(VARIANTS)) {
        await evaluate("globalThis.__qjs = null; import(new URL('web/npm-edge.js', location.href).href).then((m) => m.runNpmOnEdge({ name: 'node', argv: ['-e', " + JSON.stringify(code) + "], cwd: '/workspace/probe', files: {} })).then((r) => { globalThis.__qjs = JSON.stringify({ exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr.slice(-600) }); }, (e) => { globalThis.__qjs = 'THREW ' + e.message; });");
        await settle('globalThis.__qjs !== null', 400000).catch(() => {});
        seen[name] = await evaluate('String(globalThis.__qjs)');
      }
    },
  });
  for (const [name, out] of Object.entries(seen)) console.log('QJS-PROBE ' + name + ' ' + out);
  check('an eval variant prints 42', Object.values(seen).some((out) => out.includes('42')), JSON.stringify(seen).slice(0, 1200));
});

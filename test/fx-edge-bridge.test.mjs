import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createEdgeBridge, runDirName } from '../web/fx-edge-bridge.js';

const scratchRoot = join(process.cwd(), '.thebird', 'bridge-test');
mkdirSync(scratchRoot, { recursive: true });

const fakeEngine = () => {
  const root = mkdtempSync(join(scratchRoot, 'engine-'));
  const real = (path) => (path.startsWith(root) ? path : join(root, path));
  const children = [];
  const engine = {
    enabled: () => true,
    ready: async () => {},
    fs: {
      mkdir: async (path) => mkdirSync(real(path), { recursive: true }),
      rename: async (from, to) => renameSync(real(from), real(to)),
      writeText: async (path, text) => {
        mkdirSync(dirname(real(path)), { recursive: true });
        writeFileSync(real(path), text);
      },
    },
    spawn: async (argv) => {
      const child = spawn(process.execPath, argv.map(real), { stdio: ['pipe', 'pipe', 'pipe'] });
      children.push(child);
      const exited = new Promise((resolve) => child.on('close', (code) => resolve(code ?? 1)));
      return {
        stdin: { write: (text) => new Promise((resolve, reject) => child.stdin.write(text, (error) => (error ? reject(error) : resolve()))) },
        stdout: { lines: () => createInterface({ input: child.stdout })[Symbol.asyncIterator]() },
        wait: async () => ({ exitCode: await exited }),
        kill: async () => {
          child.kill('SIGKILL');
        },
      };
    },
  };
  return { engine, close: () => { for (const child of children) child.kill('SIGKILL'); rmSync(root, { recursive: true, force: true }); } };
};

const TEST_PRELUDE = `const fx = globalThis.fxHost;
(async () => {
  try {
    const fn = (0, eval)(fx.source);
    const result = await fn(undefined, require, undefined);
    fx.finish(JSON.stringify(result === undefined ? null : result), undefined, -1);
  } catch (error) {
    fx.finish(undefined, String(error && error.stack || error), 1);
  }
})();`;

const request = (runId, source, extra = {}) => JSON.stringify({ runId, prelude: TEST_PRELUDE, bootstrap: '', source: '(async (gm, requireFx) => {\n' + source + '\n})', sourceName: '<body>', isModule: false, budgetMs: 5000, denyNodeIo: true, handle: 7, verbs: '{}', root: '/workspace', ...extra });

const withBridge = async (verbs, work) => {
  const fake = fakeEngine();
  const bridge = createEdgeBridge(fake.engine);
  bridge.attachVerbs(verbs ?? (async () => '{}'));
  try {
    return await work(bridge);
  } finally {
    fake.close();
  }
};

test('a body returns its value as a JSON report', { timeout: 30000 }, async () => {
  await withBridge(null, async (bridge) => {
    const report = JSON.parse(await bridge.run(request('r-value', 'return 6 * 7;')));
    assert.equal(report.value, '42');
    assert.equal(report.error, null);
    assert.equal(report.exit_code, 0);
  });
});

test('a verb call from a body is answered with a named error, and the page is not asked', { timeout: 30000 }, async () => {
  const seen = [];
  await withBridge(async (handle, name, args) => {
    seen.push({ handle, name, args });
    return '{"got":true}';
  }, async (bridge) => {
    const report = JSON.parse(await bridge.run(request('r-verb', "return await fxHost.callAsync('echo', JSON.stringify({ x: 1 }));")));
    assert.match(report.value, /gm\.echo is not available on the browser route yet/);
    assert.deepEqual(seen, []);
  });
});

test('a throwing body is an error report with exit code 1', { timeout: 30000 }, async () => {
  await withBridge(null, async (bridge) => {
    const report = JSON.parse(await bridge.run(request('r-error', "throw new Error('boom');")));
    assert.equal(report.value, null);
    assert.match(report.error, /boom/);
    assert.equal(report.exit_code, 1);
  });
});

test('console output is kept in the report', { timeout: 30000 }, async () => {
  await withBridge(null, async (bridge) => {
    const report = JSON.parse(await bridge.run(request('r-console', "console.log('hi', 2); return 1;")));
    assert.equal(report.console, 'hi 2\n');
    assert.equal(report.value, '1');
  });
});

test('a raw stdout write from the body is kept in the console field', { timeout: 30000 }, async () => {
  await withBridge(null, async (bridge) => {
    const report = JSON.parse(await bridge.run(request('r-raw', "process.stdout.write('raw\\n'); return 1;")));
    assert.equal(report.console, 'raw\n');
    assert.equal(report.value, '1');
  });
});

test('the budget ends a body that never finishes with exit code 124', { timeout: 30000 }, async () => {
  await withBridge(null, async (bridge) => {
    const report = JSON.parse(await bridge.run(request('r-deadline', 'await new Promise((done) => setTimeout(done, 10000));', { budgetMs: 400 })));
    assert.match(report.error, /passed its deadline of 400 ms/);
    assert.equal(report.exit_code, 124);
  });
});

test('cancel ends a run and reports no report', { timeout: 30000 }, async () => {
  await withBridge(null, async (bridge) => {
    const running = bridge.run(request('r-cancel', 'await new Promise((done) => setTimeout(done, 60000));'));
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(bridge.cancel('r-cancel'), 0);
    assert.equal(await running, null);
  });
});

test('availability is 1 when the engine is enabled', async () => {
  const fake = fakeEngine();
  try {
    assert.equal(createEdgeBridge(fake.engine).available(), 1);
    assert.equal(createEdgeBridge({ ...fake.engine, enabled: () => false }).available(), 0);
  } finally {
    fake.close();
  }
});

test('a run id that is not a plain name runs inside the run directory, never outside it', { timeout: 30000 }, async () => {
  const fake = fakeEngine();
  const made = [];
  const mkdir = fake.engine.fs.mkdir;
  fake.engine.fs.mkdir = async (path, options) => { made.push(path); return mkdir(path, options); };
  const bridge = createEdgeBridge(fake.engine);
  bridge.attachVerbs(async () => '{}');
  try {
    const report = JSON.parse(await bridge.run(request('../escape', 'return 1;')));
    assert.equal(report.error, null);
    const runDir = made.find((path) => path !== '/workspace/.thebird/edge' && path.startsWith('/workspace/.thebird/edge/'));
    assert.ok(runDir, 'a run directory was created');
    assert.equal(runDir, '/workspace/.thebird/edge/' + runDirName('../escape'));
    assert.ok(!runDir.includes('..'));
  } finally {
    fake.close();
  }
});

test('a run id outside the old path-safe pattern still runs a real body', { timeout: 30000 }, async () => {
  await withBridge(null, async (bridge) => {
    const report = JSON.parse(await bridge.run(request('fx:turn/1.run 7', 'return 6 * 7;')));
    assert.equal(report.error, null);
    assert.equal(report.value, '42');
  });
});

test('distinct unsafe run ids map to distinct safe directory names', () => {
  const names = ['fx:turn/1', 'fx:turn_1', 'fx:turn/1.', 'fx turn 1'].map(runDirName);
  for (const name of names) assert.match(name, /^[A-Za-z0-9_-]{1,96}$/);
  assert.equal(new Set(names).size, names.length);
  assert.equal(runDirName('ok_1'), 'ok_1');
});

test('a dynamic import of a refused Node module returns the gate message at once', { timeout: 30000 }, async () => {
  await withBridge(null, async (bridge) => {
    const report = JSON.parse(await bridge.run(request('r-import', "const fs = await import('fs/promises'); return 1;", { denyNodeIo: true })));
    assert.match(report.error, /'fs\/promises' is refused by the fx permission gate; use the gm verbs/);
  });
});

test('a body that never settles ends with a named error, not a silent exit', { timeout: 30000 }, async () => {
  await withBridge(null, async (bridge) => {
    const report = JSON.parse(await bridge.run(request('r-hang', 'await new Promise(() => {});', { budgetMs: 400 })));
    assert.match(report.error, /did not complete|deadline/);
  });
});

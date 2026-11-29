import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createEdgeBridge } from '../web/fx-edge-bridge.js';

const scratchRoot = join(process.cwd(), '.thebird', 'bridge-test');
mkdirSync(scratchRoot, { recursive: true });

const fakeEngine = () => {
  const root = mkdtempSync(join(scratchRoot, 'engine-'));
  const real = (path) => join(root, path);
  const children = [];
  const engine = {
    enabled: () => true,
    ready: async () => {},
    fs: {
      mkdir: async (path) => mkdirSync(real(path), { recursive: true }),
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

const request = (runId, source, extra = {}) => JSON.stringify({ runId, prelude: '', bootstrap: '', source, sourceName: '<body>', isModule: false, budgetMs: 5000, denyNodeIo: true, handle: 7, ...extra });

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

test('a verb call goes to the page and its reply reaches the body', { timeout: 30000 }, async () => {
  const seen = [];
  await withBridge(async (handle, name, args) => {
    seen.push({ handle, name, args });
    return '{"got":true}';
  }, async (bridge) => {
    const report = JSON.parse(await bridge.run(request('r-verb', "return await fxHost.callAsync('echo', JSON.stringify({ x: 1 }));")));
    assert.equal(report.value, JSON.stringify('{"got":true}'));
    assert.deepEqual(seen, [{ handle: 7, name: 'echo', args: '{"x":1}' }]);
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
    const report = JSON.parse(await bridge.run(request('r-deadline', 'await new Promise(() => {});', { budgetMs: 400 })));
    assert.equal(report.error, 'deadline');
    assert.equal(report.exit_code, 124);
  });
});

test('cancel ends a run and reports no report', { timeout: 30000 }, async () => {
  await withBridge(null, async (bridge) => {
    const running = bridge.run(request('r-cancel', 'await new Promise(() => {});'));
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

test('a run id that is not a plain name is refused before any file is written', async () => {
  await withBridge(null, async (bridge) => {
    await assert.rejects(bridge.run(request('../escape', 'return 1;')), /path-safe/);
  });
});

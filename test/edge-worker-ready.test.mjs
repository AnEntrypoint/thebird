import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const modulePath = pathToFileURL(join(process.cwd(), 'web', 'edge-in-page.js')).href;

const workerSource = `
const { parentPort, workerData } = require('node:worker_threads');
globalThis.fetch = async () => new Response('engine unavailable', { status: 500 });
(async () => {
  const mod = await import(workerData.modulePath);
  const bridge = mod.edgeBridge;
  const request = JSON.stringify({ runId: '', prelude: '', bootstrap: '', source: 'return 1;', sourceName: '<body>', isModule: false, budgetMs: 5000, denyNodeIo: true, handle: 1, verbs: '{}', root: '/workspace' });
  try {
    await bridge.run(request);
    parentPort.postMessage({ ok: true });
  } catch (error) {
    parentPort.postMessage({ ok: false, message: String(error?.message ?? error), name: error?.name ?? '' });
  }
})();
`;

test('the edge run reaches its engine fetch inside a worker and fails with a named engine error, not a document reference', { timeout: 30000 }, async () => {
  const outcome = await new Promise((resolve, reject) => {
    const worker = new Worker(workerSource, { eval: true, workerData: { modulePath } });
    worker.once('message', (message) => { resolve(message); worker.terminate(); });
    worker.once('error', reject);
  });
  assert.equal(outcome.ok, false);
  assert.doesNotMatch(outcome.message, /document/);
  assert.notEqual(outcome.name, 'ReferenceError');
});

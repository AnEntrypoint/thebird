import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const modulePath = pathToFileURL(join(root, 'web', 'edge-in-page.js')).href;
const baseDir = join(root, 'web', 'vendor', 'edge');

const workerSource = `
const { parentPort, workerData } = require('node:worker_threads');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const baseDir = workerData.baseDir;
globalThis.fetch = async (input) => {
  const href = String(input?.href ?? input);
  const file = href.startsWith('file:') ? new URL(href).pathname : null;
  const path = file ?? join(baseDir, new URL(href).pathname.replace(/^.*\\/web\\/vendor\\/edge\\//, ''));
  try {
    const bytes = readFileSync(path);
    return new Response(bytes, { status: 200, headers: { 'content-type': 'application/octet-stream' } });
  } catch (error) {
    return new Response(String(error?.message ?? error), { status: 404 });
  }
};
(async () => {
  const mod = await import(workerData.modulePath);
  const request = JSON.stringify({ runId: '', prelude: '', bootstrap: '', source: 'return 1;', sourceName: '<body>', isModule: false, budgetMs: 5000, denyNodeIo: true, handle: 1, verbs: '{}', root: '/workspace' });
  try {
    const report = await mod.edgeBridge.run(request);
    parentPort.postMessage({ ok: true, report: String(report).slice(0, 200) });
  } catch (error) {
    parentPort.postMessage({ ok: false, message: String(error?.message ?? error), status: mod.THEBIRD_EDGE ?? null });
  }
})();
`;

test('the edge engine starts in a worker without a WISP refusal', { timeout: 300000 }, async () => {
  const outcome = await new Promise((resolve, reject) => {
    const worker = new Worker(workerSource, { eval: true, workerData: { modulePath, baseDir } });
    worker.once('message', (message) => { resolve(message); worker.terminate(); });
    worker.once('error', reject);
  });
  assert.doesNotMatch(String(outcome.message ?? ''), /WISP networking is only available/);
  assert.equal(outcome.ok, true, String(outcome.message));
});

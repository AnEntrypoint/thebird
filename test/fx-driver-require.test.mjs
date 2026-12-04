import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DRIVER_SOURCE, FRAME_REPORT } from '../web/fx-edge-bridge.js';

const runScript = (source) => {
  const dir = mkdtempSync(join(tmpdir(), 'fx-driver-'));
  try {
    const driver = join(dir, 'driver.cjs');
    const request = join(dir, 'request.json');
    mkdirSync(dir, { recursive: true });
    writeFileSync(driver, DRIVER_SOURCE);
    writeFileSync(request, JSON.stringify({ runId: 'require-check', source, sourceName: '<body>', budgetMs: 10000, handle: 1, verbs: '{}', root: dir, prelude: '', bootstrap: '', isModule: false, denyNodeIo: true }));
    const out = execFileSync(process.execPath, [driver, request], { encoding: 'utf8', cwd: dir, timeout: 30000 });
    const line = out.split('\n').find((l) => l.startsWith(FRAME_REPORT));
    return JSON.parse(line.slice(FRAME_REPORT.length));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test('a run script can call require for a Node built-in the way a model script does', () => {
  const report = runScript("const fs = require('fs'); return typeof fs.readdirSync;");
  assert.equal(report.error, null, String(report.error));
  assert.equal(JSON.parse(report.value), 'function');
});

test('a run script sees require, fs and util as globals like native run_code', () => {
  const report = runScript("return [typeof require, typeof fs, typeof util].join(',');");
  assert.equal(report.error, null, String(report.error));
  assert.equal(JSON.parse(report.value), 'function,object,object');
});

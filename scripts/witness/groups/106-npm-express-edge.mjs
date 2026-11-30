import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { check, getRelay, group, root, runAt } from '../shared.mjs';
import { verifyVendorNpmCli, vendorNpmCli } from '../../vendor-npm-cli.mjs';

const vendor = (() => { try { return verifyVendorNpmCli(); } catch { return vendorNpmCli(); } })();
const BUNDLE_FILES = Object.keys(JSON.parse(readFileSync(join(root, 'web', 'vendor', 'npm-cli', 'bundle.json'), 'utf8')).files).length;
const CLI_VERSION = vendor.manifest.version;

const BOOT = [
  "const fs = require('fs');",
  "const path = require('path');",
  "const bundle = JSON.parse(fs.readFileSync('/workspace/.npm-cli-bundle.json', 'utf8'));",
  "for (const [rel, data] of Object.entries(bundle.files)) {",
  "  const target = path.join('/workspace/npm', rel);",
  "  fs.mkdirSync(path.dirname(target), { recursive: true });",
  "  fs.writeFileSync(target, Buffer.from(data, 'base64'));",
  "}",
  "fs.mkdirSync('/workspace/.home/.npm', { recursive: true });",
  "fs.mkdirSync('/workspace/.tmp', { recursive: true });",
  "fs.writeFileSync('/workspace/.home/.npmrc', 'registry=https://registry.npmjs.org/\\ncache=/workspace/.home/.npm\\n');",
  "console.log('unpacked ' + Object.keys(bundle.files).length);",
].join('\n');

const ENV = { HOME: '/workspace/.home', USERPROFILE: '/workspace/.home', TMPDIR: '/workspace/.tmp' };

const pageSpike = async (boot, env) => {
  globalThis.__npmLines = [];
  const started = performance.now();
  const log = (line) => globalThis.__npmLines.push(Math.round(performance.now() - started) + 'ms ' + line);
  const steps = {};
  const step = async (name, deadlineMs, work) => {
    const begin = performance.now();
    log(name + ' start');
    try {
      const value = await Promise.race([
        work(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('deadline ' + deadlineMs + 'ms')), deadlineMs)),
      ]);
      log(name + ' done in ' + Math.round(performance.now() - begin) + 'ms');
      steps[name] = value;
      return value;
    } catch (error) {
      log(name + ' FAILED after ' + Math.round(performance.now() - begin) + 'ms: ' + String(error?.message ?? error).slice(0, 200));
      steps[name] = { error: String(error?.message ?? error).slice(0, 300) };
      throw error;
    }
  };
  try {
    const text = await step('fetch-bundle', 120000, async () => (await fetch('web/vendor/npm-cli/bundle.json')).text());
    await step('write-bundle', 240000, () => THEBIRD_EDGE.fs.writeText('/workspace/.npm-cli-bundle.json', text));
    await step('write-bootstrap', 60000, () => THEBIRD_EDGE.fs.writeText('/workspace/.bootstrap.js', boot));
    await step('unpack', 300000, () => THEBIRD_EDGE.run(['/workspace/.bootstrap.js'], { env }));
    await step('version', 120000, () => THEBIRD_EDGE.run(['/workspace/npm/bin/npm-cli.js', '--version'], { cwd: '/workspace', env }));
    await THEBIRD_EDGE.fs.mkdir('/workspace/proj', { recursive: true });
    await step('init', 120000, () => THEBIRD_EDGE.run(['/workspace/npm/bin/npm-cli.js', 'init', '-y'], { cwd: '/workspace/proj', env }));
    await step('pkg', 60000, () => THEBIRD_EDGE.fs.readText('/workspace/proj/package.json'));
    await step('install', 600000, () => THEBIRD_EDGE.run(['/workspace/npm/bin/npm-cli.js', 'install', 'express', '--no-audit', '--no-fund', '--no-progress', '--loglevel=http'], { cwd: '/workspace/proj', env }));
    if (steps.install?.exitCode !== 0) await step('npm-log-tail', 60000, async () => {
      const dir = '/workspace/.home/.npm/_logs';
      const names = (await THEBIRD_EDGE.fs.readDir(dir)).map((entry) => entry.name).filter((name) => name.endsWith('.log')).sort();
      const newest = names.at(-1);
      if (!newest) return 'no npm log files in ' + dir;
      const text = await THEBIRD_EDGE.fs.readText(dir + '/' + newest);
      return newest + '\n' + text.split('\n').slice(-80).join('\n');
    });
    await step('require', 120000, () => THEBIRD_EDGE.run(['-e', "console.log(require('/workspace/proj/node_modules/express/package.json').version)"], { cwd: '/workspace/proj', env }));
  } catch (error) {
    log('stopped: ' + String(error?.message ?? error).slice(0, 200));
  }
  return { steps, lines: globalThis.__npmLines, totalMs: Math.round(performance.now() - started), marks: THEBIRD_EDGE.marks };
};

group('npm-express-edge-spike', async () => {
  const relay = await getRelay();
  const seen = { printed: 0 };
  const run = await runAt(relay.url + '?edge=1', {
    label: 'npm-cli-edge-spike',
    timeoutMs: 900000,
    initScript: "(() => { const sw = navigator.serviceWorker; if (sw) { const register = sw.register.bind(sw); sw.register = (url, options) => { (window.__swLog ??= []).push('register ' + String(url)); return register(url, options).catch((error) => { (window.__swLog ??= []).push('register FAILED ' + String(url) + ': ' + String(error)); throw error; }); }; } const Native = window.Worker; window.Worker = function (url, options) { (window.__workerLog ??= []).push('worker ' + String(url)); return new Native(url, options); }; window.Worker.prototype = Native.prototype; })();",
    interact: async ({ evaluate, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000);
      seen.ready = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 300000);
      seen.state = await evaluate('THEBIRD_EDGE.state');
      seen.edgeError = await evaluate('String(THEBIRD_EDGE.error ?? "")');
      if (seen.state !== 'ready') {
        seen.marks = await evaluate('JSON.stringify(THEBIRD_EDGE.marks ?? null)');
        seen.urls = await evaluate("globalThis.__urlCheck = null; Promise.all(['web/vendor/edge/manifest.json', 'web/vendor/edge/sdk-624318b597cc/dist/index.js', 'web/vendor/edge/sdk-624318b597cc/dist/browser-worker.js', 'web/vendor/edge/sdk-624318b597cc/pkg/wasmer_sdk_js_bg.wasm', 'web/vendor/edge/sdk-624318b597cc/pkg/wasmer_sdk_js.js', 'web/vendor/npm-cli/bundle.json'].map((url) => fetch(url, { method: 'HEAD' }).then((r) => url + ' ' + r.status, (e) => url + ' ' + e))).then((rows) => { globalThis.__urlCheck = JSON.stringify(rows); }); 0"); await settle('globalThis.__urlCheck !== null', 30000); seen.urls = await evaluate('globalThis.__urlCheck');
        console.log('NPM-SPIKE served: ' + seen.urls);
        seen.entries = await evaluate("JSON.stringify(performance.getEntriesByType('resource').filter((e) => (e.responseStatus ?? 0) >= 400 || /wasm|worker|webc|snippet|sdk-|engine/i.test(e.name)).map((e) => [e.name, e.initiatorType, e.responseStatus]))");
        console.log('NPM-SPIKE resources: ' + seen.entries);
        seen.calls = await evaluate('JSON.stringify([window.__swLog ?? [], window.__workerLog ?? []])');
        console.log('NPM-SPIKE sw and worker calls: ' + seen.calls);
        console.log('NPM-SPIKE edge state ' + seen.state + ' error: ' + seen.edgeError + ' marks: ' + seen.marks);
        return;
      }
      await evaluate('globalThis.__npmSpike = null; (' + pageSpike.toString() + ')(' + JSON.stringify(BOOT) + ', ' + JSON.stringify(ENV) + ').then((value) => { globalThis.__npmSpike = JSON.stringify(value); }, (error) => { globalThis.__npmSpike = JSON.stringify({ error: String(error?.message ?? error) }); }); 0');
      const deadline = Date.now() + 840000;
      while (Date.now() < deadline) {
        const lines = JSON.parse(await evaluate('JSON.stringify(globalThis.__npmLines ?? [])'));
        for (const line of lines.slice(seen.printed)) console.log('NPM-SPIKE ' + line);
        seen.printed = lines.length;
        if (await evaluate('globalThis.__npmSpike !== null')) break;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      seen.result = await evaluate('globalThis.__npmSpike');
    },
  });
  const notServed = (run.logs ?? []).filter((line) => / net-response / .test(line) && Number(line.split(' ')[4]) >= 400 || / net-failed /.test(line)).slice(0, 12).map((line) => line.slice(0, 300));
  for (const line of notServed) console.log('NPM-SPIKE not served: ' + line);
  const pageErrors = (run.logs ?? []).filter((line) => /error|failed|exception|uncaught/i.test(line) && !/ net-/.test(line)).slice(0, 8).map((line) => line.slice(0, 300));
  for (const line of pageErrors) console.log('NPM-SPIKE page: ' + line);
  const result = seen.result ? JSON.parse(seen.result) : {};
  const steps = result.steps ?? {};
  const lines = result.lines ?? [];
  check('edge: the npm CLI bundle is unpacked into the sandbox with a home and .npmrc', steps.unpack?.exitCode === 0 && String(steps.unpack?.stdout ?? '').includes('unpacked ' + BUNDLE_FILES), JSON.stringify({ state: seen.state ?? null, edgeError: seen.edgeError ?? null, pageErrors, lines, marks: result.marks ?? null }));
  check('edge: the real npm CLI prints its version with a home directory', steps.version?.exitCode === 0 && (steps.version?.stdout ?? '').trim() === CLI_VERSION, JSON.stringify({ version: steps.version ?? null, lines }));
  check('edge: npm install express installs the express package in the sandbox project', steps.install?.exitCode === 0 && steps.require?.exitCode === 0, JSON.stringify({ install: steps.install ?? null, logTail: steps['npm-log-tail'] ?? null, require: steps.require ?? null, lines }));
  check('edge: npm init -y writes package.json in the sandbox project', steps.init?.exitCode === 0 && String(steps.pkg ?? '').includes('"name"'), JSON.stringify({ init: steps.init ?? null, lines }));
  check('edge: the install step finishes within ten minutes', (result.totalMs ?? Infinity) <= 600000, JSON.stringify({ totalMs: result.totalMs ?? null }));
});

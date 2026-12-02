import { check, getRelay, group, runAt } from '../shared.mjs';

const BOOT = [
  "const fs = require('fs');",
  "const path = require('path');",
  "const bundle = JSON.parse(fs.readFileSync('/workspace/.thebird/runtime/npm-cli-bundle.json', 'utf8'));",
  "for (const [rel, data] of Object.entries(bundle.files)) {",
  "  const target = path.join('/workspace/.thebird/runtime/npm', rel);",
  "  fs.mkdirSync(path.dirname(target), { recursive: true });",
  "  fs.writeFileSync(target, Buffer.from(data, 'base64'));",
  "}",
  "fs.mkdirSync('/workspace/.thebird/runtime/home/.npm', { recursive: true });",
  "fs.mkdirSync('/workspace/.thebird/runtime/tmp', { recursive: true });",
  "fs.writeFileSync('/workspace/.thebird/runtime/home/.npmrc', 'registry=https://registry.npmjs.org/\\ncache=/workspace/.thebird/runtime/home/.npm\\n');",
  "console.log('unpacked ' + Object.keys(bundle.files).length);",
].join('\n');

const HANDLER_PROBE = "const express = require('/workspace/proj/node_modules/express');\nconst EventEmitter = require('events');\nconst { Readable } = require('stream');\nconst app = express();\napp.get('/api/progress', (req, res) => res.json({ steps: 3, done: 2, state: 'working' }));\nconst res = new EventEmitter();\nres.statusCode = 200; res.headers = {}; res.body = ''; res.headersSent = false; res.finished = false;\nres.setHeader = (k, v) => { res.headers[String(k).toLowerCase()] = v; };\nres.getHeader = (k) => res.headers[String(k).toLowerCase()];\nres.removeHeader = (k) => { delete res.headers[String(k).toLowerCase()]; };\nres.hasHeader = (k) => String(k).toLowerCase() in res.headers;\nres.getHeaders = () => Object.assign({}, res.headers);\nres.writeHead = (status, headers) => { res.statusCode = status; for (const [k, v] of Object.entries(headers || {})) res.setHeader(k, v); res.headersSent = true; return res; };\nres.write = (chunk) => { res.body += String(chunk); return true; };\nres.end = (chunk, encoding, callback) => { if (chunk) res.body += typeof chunk === 'string' ? chunk : String(chunk); res.finished = true; res.headersSent = true; res.emit('finish'); if (typeof callback === 'function') callback(); return res; };\nconst req = Object.assign(new Readable({ read() {} }), { method: 'GET', url: '/api/progress', headers: { host: 'localhost' }, httpVersion: '1.1', connection: {}, socket: {} });\nreq.push(null);\napp.handle(req, res, (error) => { console.log('express-next ' + (error ? error.message : 'none')); });\nconst finish = setInterval(() => { if (res.finished) { clearInterval(finish); console.log('express-json ' + res.statusCode + ' ' + res.body); } }, 20);\nsetTimeout(() => { if (!res.finished) console.log('express-json timeout'); clearInterval(finish); }, 5000);";

const ENV = { HOME: '/workspace/.thebird/runtime/home', USERPROFILE: '/workspace/.thebird/runtime/home', TMPDIR: '/workspace/.thebird/runtime/tmp' };

const pageExpress = async (boot, env, handlerProbe) => {
  globalThis.__expressLines = [];
  const started = performance.now();
  const log = (line) => globalThis.__expressLines.push(Math.round(performance.now() - started) + 'ms ' + line);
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
    const text = await step('fetch-bundle', 120000, async () => {
      const response = await fetch('web/vendor/npm-cli/bundle.json');
      if (!response.ok) throw new Error('npm bundle answered ' + response.status);
      return response.text();
    });
    await step('write-bundle', 240000, () => THEBIRD_EDGE.fs.writeText('/workspace/.thebird/runtime/npm-cli-bundle.json', text));
    await step('write-bootstrap', 60000, () => THEBIRD_EDGE.fs.writeText('/workspace/.thebird/runtime/bootstrap.js', boot));
    const unpacked = await step('unpack', 300000, () => THEBIRD_EDGE.run(['/workspace/.thebird/runtime/bootstrap.js'], { env }));
    if (unpacked.exitCode !== 0) throw new Error('unpack exited ' + unpacked.exitCode + ': ' + unpacked.stderr.slice(0, 300));
    await THEBIRD_EDGE.fs.mkdir('/workspace/proj', { recursive: true });
    await step('init', 120000, () => THEBIRD_EDGE.run(['/workspace/.thebird/runtime/npm/bin/npm-cli.js', 'init', '-y'], { cwd: '/workspace/proj', env }));
    await step('install', 600000, () => THEBIRD_EDGE.runWithHttp(['/workspace/.thebird/runtime/npm/bin/npm-cli.js', 'install', 'express', '--no-audit', '--no-fund', '--no-progress', '--loglevel=http'], { cwd: '/workspace/proj', env }));
    if (steps.install?.exitCode !== 0) await step('npm-log-tail', 60000, async () => {
      const dir = '/workspace/.thebird/runtime/home/.npm/_logs';
      const names = (await THEBIRD_EDGE.fs.readDir(dir)).map((entry) => entry.name).filter((name) => name.endsWith('.log')).sort();
      const newest = names.at(-1);
      if (!newest) return 'no npm log files in ' + dir;
      const logText = await THEBIRD_EDGE.fs.readText(dir + '/' + newest);
      const logLines = logText.split('\n');
      const errorAt = logLines.findIndex((line) => / error /.test(line));
      const picked = logLines.length <= 400 ? logLines : logLines.slice(0, errorAt >= 0 ? errorAt + 8 : 200);
      return newest + ' (' + logLines.length + ' lines)\n' + picked.join('\n');
    });
    await step('require', 120000, () => THEBIRD_EDGE.run(['-e', "console.log(require('/workspace/proj/node_modules/express/package.json').version)"], { cwd: '/workspace/proj', env }));
    await THEBIRD_EDGE.fs.writeText('/workspace/proj/express-handler.js', handlerProbe);
    await step('handler', 120000, () => THEBIRD_EDGE.run(['/workspace/proj/express-handler.js'], { cwd: '/workspace/proj', env }));
  } catch (error) {
    log('stopped: ' + String(error?.message ?? error).slice(0, 200));
  }
  return { steps, lines: globalThis.__expressLines, totalMs: Math.round(performance.now() - started), marks: THEBIRD_EDGE.marks };
};

group('npm-express-edge-spike', async () => {
  const relay = await getRelay();
  const seen = { printed: 0 };
  const spikeUrl = process.env.SPIKE_LIVE ? 'https://anentrypoint.github.io/thebird/?edge=1' : relay.url + '?edge=1';
  await runAt(spikeUrl, {
    label: 'npm-express-edge-spike',
    timeoutMs: 2400000,
    interact: async ({ evaluate, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000);
      seen.ready = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 1200000);
      seen.state = await evaluate('THEBIRD_EDGE.state');
      if (seen.state !== 'ready') {
        console.log('EXPRESS-SPIKE engine ' + seen.state + ' error: ' + await evaluate('String(THEBIRD_EDGE.error ?? "")') + ' marks: ' + await evaluate('JSON.stringify(THEBIRD_EDGE.marks ?? null)'));
        for (const line of JSON.parse(await evaluate("JSON.stringify(performance.getEntriesByType('resource').filter((entry) => entry.responseStatus >= 400 || entry.responseStatus === 0).map((entry) => entry.responseStatus + ' ' + entry.name))"))) console.log('EXPRESS-SPIKE resource-error ' + line);
        return;
      }
      await evaluate('globalThis.__express = null; (' + pageExpress.toString() + ')(' + JSON.stringify(BOOT) + ', ' + JSON.stringify(ENV) + ', ' + JSON.stringify(HANDLER_PROBE) + ').then((value) => { globalThis.__express = JSON.stringify(value); }, (error) => { globalThis.__express = JSON.stringify({ error: String(error?.message ?? error) }); }); 0');
      const deadline = Date.now() + 1380000;
      while (Date.now() < deadline) {
        const lines = JSON.parse(await evaluate('JSON.stringify(globalThis.__expressLines ?? [])'));
        for (const line of lines.slice(seen.printed)) console.log('EXPRESS-SPIKE ' + line);
        seen.printed = lines.length;
        if (await evaluate('globalThis.__express !== null')) break;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      seen.result = await evaluate('globalThis.__express');
    },
  });
  const result = seen.result ? JSON.parse(seen.result) : {};
  const steps = result.steps ?? {};
  const step = (name) => steps[name] ?? null;
  const install = step('install');
  const handler = step('handler');
  if (step('npm-log-tail')) for (const line of String(step('npm-log-tail')).split('\n')) console.log('EXPRESS-NPM-LOG ' + line.slice(0, 400));
  for (const line of String(install?.stderr ?? '').split('\n').filter((text) => /SHIM|uncaught|unhandled|Error|error/.test(text)).slice(-80)) console.log('EXPRESS-SHIM ' + line.slice(0, 400));
  check('edge: npm install express succeeds with the real npm CLI through the page-backed route', install?.exitCode === 0 && step('require')?.exitCode === 0, JSON.stringify({ logTail: String(step('npm-log-tail') ?? '').slice(0, 2500), install: { exitCode: install?.exitCode, stats: install?.stats ?? null, stderr: String(install?.stderr ?? '').slice(0, 300) }, require: step('require') ?? null }));
  check('edge: npm keeps several registry requests in flight through the page bridge', (install?.stats?.maxInFlight ?? 0) > 1, JSON.stringify({ stats: install?.stats ?? null }));
  check('edge: the installed express answers a JSON route', String(handler?.stdout ?? '').includes('express-json 200 {"steps":3,"done":2,"state":"working"}'), JSON.stringify({ handler: handler ?? null, lines: result.lines ?? [] }).slice(0, 2000));
  check('edge: the express install and handler finish within ten minutes', (result.totalMs ?? Infinity) <= 600000, JSON.stringify({ totalMs: result.totalMs ?? null }));
});

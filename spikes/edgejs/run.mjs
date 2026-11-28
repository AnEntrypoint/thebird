import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBrowser } from '../../scripts/browser-driver.mjs';
import { handleWispUpgrade } from '../../src/wisp.js';
import { vendorWisp } from '../../scripts/vendor-edge.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const pin = JSON.parse(readFileSync(join(here, 'pin.json'), 'utf8'));
const scratch = mkdtempSync(join(tmpdir(), 'edgejs-spike-'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.txt': 'text/plain', '.json': 'application/json' };
let browser = null;
let server = null;
const finish = async (code, report) => {
  console.log(JSON.stringify(report, null, 1));
  await browser?.close().catch(() => {});
  server?.close();
  rmSync(scratch, { recursive: true, force: true });
  console.log('EDGEJS_SPIKE_DONE ' + code);
  process.exit(code);
};
try {
  const pack = spawnSync('npm', ['pack', pin.sdk.name + '@' + pin.sdk.version, '--silent', '--pack-destination', scratch], { encoding: 'utf8' });
  const tarball = join(scratch, pack.stdout.trim());
  const digest = createHash('sha256').update(readFileSync(tarball)).digest('hex');
  if (digest !== pin.sdk.sha256) await finish(2, { error: 'sdk digest ' + digest + ' is not the pinned ' + pin.sdk.sha256 });
  spawnSync('tar', ['xzf', tarball, '-C', scratch]);
  const sdk = join(scratch, 'package');
  server = createServer((req, res) => {
    const path = normalize(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
    const file = path.startsWith('sdk/') ? join(sdk, path.slice(4)) : path === 'fetch.txt' ? null : path === 'wisp-client.mjs' ? vendorWisp() : join(here, path);
    const headers = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin' };
    if (file === null) return res.writeHead(200, { ...headers, 'content-type': 'text/plain' }).end('spike-fetch-ok\n');
    let body;
    try {
      body = readFileSync(file);
    } catch {
      return res.writeHead(404, headers).end();
    }
    res.writeHead(200, { ...headers, 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  });
  server.on('upgrade', (req, socket, head) => handleWispUpgrade(req, socket, head, { policy: { loopback: true, private: false } }));
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const chosen = process.env.EDGEJS_SPIKE_PACKAGE === undefined ? pin.packages : [pin.packages[Number(process.env.EDGEJS_SPIKE_PACKAGE)]];
  const url = 'http://127.0.0.1:' + server.address().port + '/page.html?packages=' + encodeURIComponent(JSON.stringify(chosen));
  if (process.env.EDGEJS_SPIKE_DRY) {
    const origin = 'http://127.0.0.1:' + server.address().port;
    const probes = await Promise.all(['/page.html', '/page.js', '/steps.json', '/sdk/dist/index.js', '/sdk/pkg/wasmer_sdk_js_bg.wasm', '/fetch.txt', '/wisp-client.mjs'].map(async (path) => { const res = await fetch(origin + path); return [path, res.status, res.headers.get('cross-origin-opener-policy'), res.headers.get('cross-origin-embedder-policy')]; }));
    await finish(probes.every(([, status, opener, embedder]) => status === 200 && opener === 'same-origin' && embedder === 'require-corp') ? 0 : 1, { probes });
  }
  browser = await startBrowser({ chrome: process.env.CHROME_BIN ?? '/usr/bin/chromium-browser', profile: mkdtempSync(join(scratch, 'profile-')) });
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const evaluate = async (expression) => (await browser.send('Runtime.evaluate', { expression, returnByValue: true }, sessionId)).result?.value;
  const meets = (run) => run.steps.length > 0 && run.steps.every((step) => step.ok);
  const pass = async (number) => {
    const opened = performance.now();
    await browser.send('Page.navigate', { url: url + '&pass=' + number }, sessionId);
    const deadline = Date.now() + Number(process.env.EDGEJS_SPIKE_TIMEOUT_MS ?? 1500000);
    let results = null;
    while (!results && Date.now() < deadline) {
      results = await evaluate('document.body?.dataset.pass === "' + number + '" ? document.body.dataset.result : null').catch(() => null);
      if (!results) await new Promise((ok) => setTimeout(ok, 1000));
    }
    const parsed = results ? JSON.parse(results) : [];
    return { pass: number, pageMs: Math.round(performance.now() - opened), timedOut: results === null, runs: parsed.map((run) => ({ ...run, meetsWitnesses: meets(run) })) };
  };
  const passes = [await pass(1)];
  if (!passes[0].timedOut) passes.push(await pass(2));
  const report = {
    baselineBytes: statSync(join(root, pin.baseline)).size,
    sdkWasmBytes: statSync(join(sdk, 'pkg', 'wasmer_sdk_js_bg.wasm')).size,
    passes,
  };
  await finish(passes.every((entry) => !entry.timedOut && entry.runs.length === chosen.length && entry.runs.every(meets)) ? 0 : 1, report);
} catch (error) {
  await finish(3, { error: String(error?.stack ?? error).slice(0, 600) });
}

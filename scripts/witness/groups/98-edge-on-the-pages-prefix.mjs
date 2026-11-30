import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { check, group, runAt, sharedPages, SITE_TYPES } from '../shared.mjs';

group('edge-on-the-pages-prefix', async () => {
  const dir = await sharedPages();
  const served = [];
  const server = createServer((req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    const outside = !pathname.startsWith('/thebird/');
    const rest = outside ? null : pathname.slice('/thebird/'.length) || 'index.html';
    const file = rest === null ? null : join(dir, rest);
    const isFile = file !== null && file.startsWith(dir) && existsSync(file) && statSync(file).isFile();
    const status = req.method !== 'GET' && req.method !== 'HEAD' ? 405 : isFile ? 200 : 404;
    served.push({ method: req.method, pathname, status });
    if (status !== 200) {
      res.writeHead(status).end();
      return;
    }
    res.writeHead(200, { 'content-type': SITE_TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/thebird/`;
  const seen = {};
  const runEdge = async (evaluate, settle, args) => {
    await evaluate('globalThis.__edgeRun = null; THEBIRD_EDGE.run(' + JSON.stringify(args) + ').then((result) => { globalThis.__edgeRun = JSON.stringify(result); }, (error) => { globalThis.__edgeRun = JSON.stringify({ exitCode: -1, stdout: "", stderr: String(error) }); }); 0');
    await settle('globalThis.__edgeRun !== null', 180000);
    return JSON.parse(await evaluate('globalThis.__edgeRun'));
  };
  try {
    await runAt(base + '?edge=1', {
      label: 'edge-pages-prefix',
      timeoutMs: 900000,
      interact: async ({ evaluate, settle }) => {
        seen.isolated = await evaluate('globalThis.crossOriginIsolated === true');
        seen.shell = await settle('!!document.body.dataset.shellMs', 240000);
        seen.settled = await settle("['ready', 'failed'].includes(document.body.dataset.edge)", 900000);
        seen.state = await evaluate('JSON.stringify({ state: THEBIRD_EDGE.state, error: THEBIRD_EDGE.error ?? null })');
        if (JSON.parse(seen.state).state === 'ready') seen.eval = await runEdge(evaluate, settle, ['-e', 'console.log(6 * 7)']);
      },
    });
  } finally {
    server.close();
  }
  const tjs = served.filter((entry) => /tjs\.wasm/.test(entry.pathname));
  const outside = served.filter((entry) => !entry.pathname.startsWith('/thebird/'));
  check('edge: the page shell answers while the engine loads, under the Pages prefix', seen.shell === true, JSON.stringify({ isolated: seen.isolated }));
  check('edge: the engine loads on the Pages prefix, which is not cross-origin isolated', seen.state !== undefined && JSON.parse(seen.state).state === 'ready', JSON.stringify({ isolated: seen.isolated, state: seen.state }));
  check('edge: node -e runs on edge on the Pages prefix', seen.eval?.exitCode === 0 && seen.eval.stdout.trim() === '42', JSON.stringify(seen.eval ?? null));
  check('edge: requests stay under /thebird/ and no tjs.wasm is requested', outside.length === 0 && tjs.length === 0, JSON.stringify({ outside: outside.length, tjs: tjs.length }));
  const failed = served.filter((entry) => entry.status !== 200);
  check('edge: every request the engine makes is served with its file', failed.length === 0, JSON.stringify({ failed: failed.slice(0, 20), state: seen.state }));
});

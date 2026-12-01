import { spawn, spawnSync } from 'node:child_process';
import { connect, createServer as createNetServer } from 'node:net';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { startNpmMirror } from '../../npm-mirror.mjs';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startRelay } from '../../../src/relay.js';
import { closeBrowserTree, closeBrowserTrees, runTerminal, startBrowser, withTimeout } from '../../browser-driver.mjs';
import { vendorBashkit } from '../../vendor-bashkit.mjs';
import { vendorFx } from '../../vendor-fx.mjs';
import { vendorFloosie } from '../../vendor-floosie.mjs';
import { buildPages } from '../../build-pages.mjs';
import { startFxStubGateway, FX_STUB_KEY } from '../../fx-stub-gateway.mjs';
import { PAGE_HOST_TOOL_NAMES } from '../../../web/fx-host-tools.js';
import { COLD_START_MS, DEFAULT_CONTEXT_GROUPS, FX_TUI_TOOLS, GRAPHEMES, GROUP_BUDGET_MS, JOBS, LIVE_UNAVAILABLE, OPENROUTER_MODELS_URL, OPENROUTER_URL, PAGE_TOOLS, SITE_TYPES, TUI_PALETTE_RESIZE_SETTLED, TUI_RESIZE_SETTLED, TUI_SCREEN, TUI_STATE, TUI_TITLE, alive, binRunner, browserFor, check, chrome, craftCli, current, disposeContext, dotenvValue, fetchWithFallback, freeModels, freePort, getMirror, getRelay, group, groups, haveChrome, heavyTail, listening, liveCheck, liveProvider, liveRun, liveVerdict, loadAverage, pollAnswer, profileDir, providerVerdict, reapBrowserTrees, registryNet, root, runAt, runGroup, runHeavy, scope, scratchDir, scratchDirs, servePages, serveThenStop, services, shared, sharedBrowserFor, sharedBrowserStart, sharedPages, sharedProfile, skip, skipLive, spawnedPids, startChatStub, startProviderStub, stopPid, terminal, trackPid, webhostCli, webserverCli, within } from '../shared.mjs';
import { vendorEdge } from '../../vendor-edge.mjs';

const requestsFor = (logs, pattern) => logs.filter((line) => line.includes(' net-request ') && pattern.test(line)).map((line) => line.split(' ')[2]);

const finishedBytes = (logs, ids) => ids.map((id) => Number(logs.find((line) => line.includes(' net-finished ' + id + ' '))?.split(' ')[4] ?? NaN));

group('edge-engine-load', async () => {
  const { manifest } = await vendorEdge();
  process.env.THEBIRD_WISP_ALLOW_LOOPBACK = '1';
  const relay = await getRelay();
  const fetchUrl = relay.url + 'web/terminal.html';
  const fetchCode = 'fetch(process.argv[1]).then((res) => res.text()).then((body) => console.log("fetched", body.includes("<title") ? "html" : "other", body.length > 100))';
  const pass = async (label) => {
    const seen = { label };
    const run = await terminal([], {
      params: [['edge', '1']],
      timeoutMs: 1500000,
      interact: async ({ evaluate, settle, type, press }) => {
        const runEdge = async (args) => {
          await evaluate('globalThis.__edgeRun = null; THEBIRD_EDGE.run(' + JSON.stringify(args) + ').then((result) => { globalThis.__edgeRun = JSON.stringify(result); }, (error) => { globalThis.__edgeRun = JSON.stringify({ exitCode: -1, stdout: "", stderr: String(error) }); }); 0');
          await settle('globalThis.__edgeRun !== null', 180000);
          return JSON.parse(await evaluate('globalThis.__edgeRun'));
        };
        seen.shellReady = await settle("!!document.body.dataset.shellMs", 300000);
        seen.shellMs = Number(await evaluate('document.body.dataset.shellMs'));
        await type('echo shell-while-loading');
        await press('Enter');
        seen.echoed = await settle("globalThis.thebird.text().split('\\n').filter((line) => line === 'shell-while-loading').length === 1", 60000);
        seen.stateAtEcho = await evaluate('document.body.dataset.edge');
        seen.settled = await settle("['ready', 'failed'].includes(document.body.dataset.edge)", 1200000);
        seen.status = JSON.parse(await evaluate('JSON.stringify({ state: THEBIRD_EDGE.state, marks: THEBIRD_EDGE.marks, bytes: THEBIRD_EDGE.bytes, error: THEBIRD_EDGE.error ?? null })'));
        if (seen.status.state === 'ready') {
          seen.eval = await runEdge(['-e', 'console.log(6 * 7)']);
          seen.fetch = await runEdge(['-e', fetchCode, fetchUrl]);
        }
      },
    });
    const engineIds = requestsFor(run.logs, /\.webc\.br/);
    seen.engineRequests = engineIds.length;
    seen.engineBytes = finishedBytes(run.logs, engineIds);
    seen.wasmerUrls = requestsFor(run.logs, /cdn\.wasmer\.io|registry\.wasmer\.io/);
    seen.wasmerRequests = seen.wasmerUrls.length;
    return seen;
  };
  const cold = await pass('cold');
  const warm = await pass('warm');
  delete process.env.THEBIRD_WISP_ALLOW_LOOPBACK;
  const detail = (seen) => JSON.stringify({ shellMs: seen.shellMs, stateAtEcho: seen.stateAtEcho, status: seen.status, engineRequests: seen.engineRequests, engineBytes: seen.engineBytes, wasmerRequests: seen.wasmerRequests, wasmerUrls: seen.wasmerUrls, eval: seen.eval, fetch: seen.fetch });
  check('cold: the shell answers a command while the engine is still loading', cold.shellReady === true && cold.echoed === true && cold.stateAtEcho === 'loading', detail(cold));
  check('cold: the engine loads from the page origin, bytes verified against the pinned digest, and runs node -e', cold.status?.state === 'ready' && cold.eval?.exitCode === 0 && cold.eval?.stdout.trim() === '42' && cold.status.bytes.compressed === manifest.engine.bytes && cold.status.bytes.webc === manifest.webc.bytes, detail(cold));
  check('cold: the engine and its two packages come from the page origin, and no request goes to the Wasmer registry or CDN', cold.engineRequests === 3 && cold.wasmerRequests === 0, detail(cold));
  check('cold: fetch inside the engine reaches the network through the relay WISP endpoint', cold.fetch?.exitCode === 0 && cold.fetch.stdout.trim() === 'fetched html true', detail(cold));
  check('warm: time to shell is under 10 s', warm.shellReady === true && warm.shellMs < 10000, detail(warm));
  check('warm: the engine loads again and runs node -e', warm.status?.state === 'ready' && warm.eval?.exitCode === 0 && warm.eval?.stdout.trim() === '42', detail(warm));
  check('warm: the engine and its packages are served from cache, not the network', warm.engineRequests === 3 && warm.engineBytes.every((bytes) => bytes === 0), detail(warm));
});

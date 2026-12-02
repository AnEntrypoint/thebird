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
import { vendorFx } from '../../vendor-fx.mjs';
import { vendorFloosie } from '../../vendor-floosie.mjs';
import { buildPages } from '../../build-pages.mjs';
import { startFxStubGateway, FX_STUB_KEY } from '../../fx-stub-gateway.mjs';
import { PAGE_HOST_TOOL_NAMES } from '../../../web/fx-host-tools.js';
import { COLD_START_MS, DEFAULT_CONTEXT_GROUPS, FX_TUI_TOOLS, GRAPHEMES, GROUP_BUDGET_MS, JOBS, LIVE_UNAVAILABLE, OPENROUTER_MODELS_URL, OPENROUTER_URL, PAGE_TOOLS, SITE_TYPES, TUI_PALETTE_RESIZE_SETTLED, TUI_RESIZE_SETTLED, TUI_SCREEN, TUI_STATE, TUI_TITLE, alive, binRunner, browserFor, check, chrome, craftCli, current, disposeContext, dotenvValue, fetchWithFallback, freeModels, freePort, getMirror, getRelay, group, groups, haveChrome, heavyTail, listening, liveCheck, liveProvider, liveRun, liveVerdict, loadAverage, pollAnswer, profileDir, providerVerdict, reapBrowserTrees, registryNet, root, runAt, runGroup, runHeavy, scope, scratchDir, scratchDirs, servePages, serveThenStop, services, shared, sharedBrowserFor, sharedBrowserStart, sharedPages, sharedProfile, skip, skipLive, spawnedPids, startChatStub, startProviderStub, stopPid, terminal, trackPid, webhostCli, webserverCli, within } from '../shared.mjs';

group('npm run host:check passes every check of the canonical host on its own port', async () => {
  const port = await freePort();
  const run = spawnSync('npm', ['run', '-s', 'host:check'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 1500000, env: { ...process.env, THEBIRD_HOST_CHECK_PORT: String(port) } });
  const out = run.stdout ?? '';
  const summary = out.match(/RESULT PASS=(\d+) FAIL=(\d+)/);
  const failLines = out.split('\n').filter((line) => line.startsWith('FAIL ')).length;
  check('npm run host:check exits 0', run.status === 0, `exit ${run.status} ${run.error?.message ?? ''}`);
  check('npm run host:check leaves bin/thebird-relay.js at its committed mode 644', (statSync(join(root, 'bin', 'thebird-relay.js')).mode & 0o777) === 0o644, (statSync(join(root, 'bin', 'thebird-relay.js')).mode & 0o777).toString(8));
  check('npm run host:check reports RESULT with no failed check', summary !== null && Number(summary[1]) > 0 && Number(summary[2]) === 0 && failLines === 0, summary ? summary[0] : 'no RESULT line');
});

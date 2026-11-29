import { spawn, spawnSync } from 'node:child_process';
import { connect, createServer as createNetServer } from 'node:net';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { startNpmMirror } from '../../npm-mirror.mjs';
import { writeFileSync } from 'node:fs';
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
import { startFxStubMessages } from '../../fx-stub-messages.mjs';

group('fx-provider-trace', async () => {
  const outPath = process.env.FX_PROVIDER_TRACE_OUT;
  if (!outPath) return skip('fx provider TUI trace is captured to a file', 'set FX_PROVIDER_TRACE_OUT to the file to write');
  const stub = await startFxStubMessages();
  const sections = [];
  const captured = {};
  for (const [name, extra] of [['trace', {}], ['trace-wasi', { traceWasi: true }]]) {
    const fx = { model: 'stub/model', env: { FX_TRACE: '1', FX_TRACE_STDERR: '1' }, ...extra, provider: { name: 'stubm', protocol: 'anthropic-messages', models: { 'stub/model': { contextWindow: 200000, maxOutputTokens: 8192, supportsToolUse: true } } } };
    const init = `window.THEBIRD_FX = ${JSON.stringify(fx).replace('"models"', '"baseUrl": location.origin + "/__thebird/port/" + ' + stub.port + ' + "/v1", "models"')};`;
    const state = { screen: '', welcome: false };
    const before = stub.streams.length;
    const run = await terminal([], {
      initScript: init,
      timeoutMs: 300000,
      interact: async ({ type, press, evaluate, settle }) => {
        await type('fx');
        await press('Enter');
        await settle("['Welcome to fx', 'Run /help for commands'].some((banner) => globalThis.thebird.text().includes(banner)) || globalThis.thebird.text().includes('fx exited with status')", 60000);
        state.welcome = await evaluate("['Welcome to fx', 'Run /help for commands'].some((banner) => globalThis.thebird.text().includes(banner))");
        if (state.welcome) {
          await type('[cut:none] build it');
          await press('Enter');
          state.answered = await settle("globalThis.thebird.text().includes('tool-result=seen') || globalThis.thebird.text().includes('incomplete stream')", 90000);
        }
        state.screen = await evaluate(TUI_SCREEN);
      },
    });
    const pageLines = run.logs.filter((line) => !/ net-(response|headers|finished) /.test(line));
    const requests = run.logs.filter((line) => / net-request /.test(line)).map((line) => line.split(' ').slice(4).join(' ').slice(0, 160));
    captured[name] = { lines: pageLines.length, welcome: state.welcome, posts: stub.streams.length - before };
    sections.push('=== ' + name + ' ===', 'banner reached: ' + state.welcome, 'turn finished (answer or error shown): ' + Boolean(state.answered), 'POST /messages seen by the stub: ' + (stub.streams.length - before), 'distinct request urls: ' + JSON.stringify([...new Set(requests)].slice(0, 12)), 'screen:', state.screen.split('\n').filter((line) => line.trim()).slice(0, 30).join('\n'), 'page log (' + pageLines.length + ' lines, console and worker, no response events):', ...pageLines.map((line) => line.slice(0, 400)), '');
  }
  await stub.close();
  writeFileSync(outPath, sections.join('\n') + '\n');
  check('the provider TUI trace and page log were written to ' + outPath, existsSync(outPath) && captured.trace.lines > 0, JSON.stringify({ path: outPath, captured }));
});

import { startBrowser, closeBrowserTree } from './browser-driver.mjs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { getRelay } from './witness/shared.mjs';

const url = process.env.THEBIRD_PROBE_LOCAL === '1' ? (await getRelay()).url : (process.argv[2] ?? 'https://anentrypoint.github.io/thebird/');
const NO_SW = process.env.THEBIRD_PROBE_NO_SW === '1' ? 'delete Navigator.prototype.serviceWorker;' : '';
const CAPTURE = `(() => { ${NO_SW} window.__errs = []; const push = (k, v) => { window.__errs.push(k + ': ' + String(v).slice(0, 300)); }; const oe = console.error.bind(console); console.error = (...a) => { push('console.error', a.map(String).join(' ')); oe(...a); }; addEventListener('error', (e) => push('uncaught', (e.message || '') + ' @' + (e.filename || '') + ':' + (e.lineno || ''))); addEventListener('unhandledrejection', (e) => push('rejection', e.reason && (e.reason.stack || e.reason.message || e.reason))); })();`;
const profile = mkdtempSync(join(process.env.THEBIRD_PROBE_DIR ?? tmpdir(), 'live-req-'));
const browser = await startBrowser({ chrome: process.env.CHROME_BIN ?? '/data/cache/bin/chromium', profile });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const { browserContextId } = await browser.send('Target.createBrowserContext');
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params = {}) => browser.send(method, params, sessionId, 60000);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  const failures = [];
  await send('Page.addScriptToEvaluateOnNewDocument', { source: CAPTURE });
  browser.sessions.set(sessionId, { logs: [], blockUrls: [] });
  await send('Page.navigate', { url });
  await sleep(40000);
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
  console.log('STATE ' + await evaluate("JSON.stringify({ boot: document.body?.dataset?.boot ?? null, edge: document.body?.dataset?.edge ?? null, done: document.body?.dataset?.done ?? null, controlled: navigator.serviceWorker ? !!navigator.serviceWorker.controller : 'no-sw-api', hasTerminal: !!globalThis.thebird, bodyText: document.body?.innerText?.slice(0, 120) ?? null })"));
  console.log('ERRS ' + await evaluate('JSON.stringify(window.__errs ?? [])'));
  console.log('SCREEN ' + JSON.stringify(await evaluate("(globalThis.thebird ? globalThis.thebird.text() : 'NO TERMINAL').slice(-200)")));
  for (const line of browser.sessions.get(sessionId)?.logs ?? []) if (/net-response|net-request/.test(line) && /__thebird|features|registry/.test(line)) console.log('NET ' + line.slice(0, 240));
  console.log('SCRIPTS ' + await evaluate("JSON.stringify([...document.scripts].map((s) => s.src || 'inline').slice(0, 12))"));
} finally {
  closeBrowserTree(browser.child?.pid ?? process.pid);
}
process.exit(0);

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { accessSync, appendFileSync, constants, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const KEYS = {
  Enter: { code: 'Enter', keyCode: 13, text: '\r' },
  ArrowUp: { code: 'ArrowUp', keyCode: 38 },
  ArrowDown: { code: 'ArrowDown', keyCode: 40 },
  Tab: { code: 'Tab', keyCode: 9 },
  Escape: { code: 'Escape', keyCode: 27 },
  Backspace: { code: 'Backspace', keyCode: 8 },
  c: { code: 'KeyC', keyCode: 67 },
  o: { code: 'KeyO', keyCode: 79 },
  a: { code: 'KeyA', keyCode: 65 },
  e: { code: 'KeyE', keyCode: 69 },
  l: { code: 'KeyL', keyCode: 76 },
  u: { code: 'KeyU', keyCode: 85 },
};

const CDP_TIMEOUT_MS = 60000;

export function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, fail) => {
      timer = setTimeout(() => fail(new Error(`${label} did not answer within ${ms} ms`)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

const runDir = process.env.THEBIRD_BROWSER_RUN_DIR ?? join(tmpdir(), `thebird-browser-${process.pid}`);
const recordFile = join(runDir, 'chromium-trees.json');
const recorded = new Map();

const processTable = () => {
  const table = new Map();
  for (const entry of readdirSync('/proc')) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      const stat = readFileSync(`/proc/${entry}/stat`, 'utf8');
      const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      table.set(Number(entry), { ppid: Number(fields[1]), start: fields[19] });
    } catch {
      continue;
    }
  }
  return table;
};

const persist = () => {
  mkdirSync(runDir, { recursive: true });
  writeFileSync(recordFile, JSON.stringify([...recorded].map(([pid, start]) => ({ pid, start })), null, 1));
};

const refresh = (seed) => {
  const table = processTable();
  const children = new Map();
  for (const [pid, { ppid }] of table) children.set(ppid, [...(children.get(ppid) ?? []), pid]);
  let changed = false;
  const queue = [];
  if (seed !== undefined) {
    if (table.has(seed) && !recorded.has(seed)) {
      recorded.set(seed, table.get(seed).start);
      changed = true;
    }
    queue.push(seed);
  } else {
    for (const [pid, start] of recorded) if (table.get(pid)?.start === start) queue.push(pid);
  }
  for (let index = 0; index < queue.length; index++) {
    for (const child of children.get(queue[index]) ?? []) {
      if (!recorded.has(child)) {
        recorded.set(child, table.get(child).start);
        changed = true;
      }
      queue.push(child);
    }
  }
  if (changed) persist();
};

export function recordBrowserTree(pid) {
  refresh(pid);
}

export function closeBrowserTrees() {
  const closed = [];
  const table = processTable();
  for (const [pid, start] of recorded) {
    if (table.get(pid)?.start !== start) continue;
    try {
      process.kill(pid, 'SIGKILL');
      closed.push(pid);
    } catch {
      continue;
    }
  }
  rmSync(runDir, { recursive: true, force: true });
  return closed;
}

export function closeBrowserTree(root) {
  const table = processTable();
  const tree = new Set([root]);
  for (let grew = true; grew;) {
    grew = false;
    for (const [pid, { ppid }] of table) {
      if (tree.has(ppid) && !tree.has(pid)) {
        tree.add(pid);
        grew = true;
      }
    }
  }
  const closed = [];
  for (const pid of tree) {
    if (!recorded.has(pid) || table.get(pid)?.start !== recorded.get(pid)) continue;
    try {
      process.kill(pid, 'SIGKILL');
      closed.push(pid);
    } catch {
      continue;
    }
  }
  return closed;
}

process.on('exit', () => closeBrowserTrees());
for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) {
  process.on(signal, () => process.exit(code));
}

function renderNodeWritable() {
  return ['/dev/dri/renderD129', '/dev/dri/renderD128'].some((path) => {
    try {
      accessSync(path, constants.R_OK | constants.W_OK);
      return true;
    } catch {
      return false;
    }
  });
}

const MIME_BY_EXTENSION = { '.wasm': 'application/wasm', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.br': 'application/octet-stream' };

let liveRun = false;

export function fetchInterception() {
  return liveRun && process.env.THEBIRD_DRIVER_FETCH !== '0' && Boolean(proxyFromEnvironment() || process.env.THEBIRD_EDGE_CACHE);
}

export function localAssetFor(url) {
  const dir = process.env.THEBIRD_EDGE_CACHE;
  if (!dir || !url.includes('/vendor/edge/')) return null;
  const rel = decodeURIComponent(new URL(url).pathname.split('/vendor/edge/')[1] ?? '');
  if (!rel || rel.includes('..') || rel === 'manifest.json') return null;
  const file = join(dir, rel);
  return existsSync(file) ? file : null;
}

export function traceRequest(entry) {
  const path = process.env.THEBIRD_DRIVER_TRACE;
  if (path) appendFileSync(path, JSON.stringify(entry) + '\n');
}

export function mimeOf(file) {
  return MIME_BY_EXTENSION[file.slice(file.lastIndexOf('.'))] ?? 'application/octet-stream';
}

export function proxyFromEnvironment() {
  const raw = process.env.HTTPS_PROXY || process.env.https_proxy || '';
  if (!raw) return null;
  const url = new URL(raw);
  return { server: `${url.protocol}//${url.host}`, username: decodeURIComponent(url.username), password: decodeURIComponent(url.password) };
}

export function gpuFlags() {
  if (process.env.THEBIRD_WITNESS_SOFTWARE === '1' || !renderNodeWritable()) return ['--disable-gpu'];
  return ['--use-angle=vulkan'];
}

export async function startBrowser({ chrome, profile }) {
  rmSync(join(profile, 'DevToolsActivePort'), { force: true });
  const child = spawn(chrome, [
    '--headless',
    '--no-sandbox',
    ...(proxyFromEnvironment() ? [`--proxy-server=${proxyFromEnvironment().server}`] : []),
    ...gpuFlags(),
    ...(process.env.THEBIRD_DRIVER_CHROME_ARGS ?? '').split(' ').filter(Boolean),
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ], { stdio: 'ignore', detached: true });
  recordBrowserTree(child.pid);
  const poller = setInterval(() => refresh(), 500);
  try {
    const portFile = join(profile, 'DevToolsActivePort');
    const deadline = performance.now() + 30000;
    while (!existsSync(portFile)) {
      if (performance.now() > deadline) throw new Error('Chromium did not expose a DevTools port');
      await sleep(100);
    }
    const [port, path] = readFileSync(portFile, 'utf8').split('\n');
    const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
    await new Promise((ok, fail) => {
      socket.onopen = ok;
      socket.onerror = () => fail(new Error('could not open the DevTools socket'));
    });

    let nextId = 1;
    const waiting = new Map();
    const rejectPending = (sessionId, error) => {
      for (const [id, pending] of waiting) {
        if (pending.sessionId !== sessionId) continue;
        waiting.delete(id);
        pending.fail(error);
      }
    };
    let browserExit = null;
    child.once('exit', (code, signal) => {
      browserExit = new Error(`Chromium exited during the run (code ${code}, signal ${signal})`);
      for (const pending of waiting.values()) pending.fail(browserExit);
      waiting.clear();
    });
    const sessions = new Map();
    const owners = new Map();
    const send = (method, params = {}, sessionId, budgetMs = CDP_TIMEOUT_MS) => withTimeout(new Promise((ok, fail) => {
      if (browserExit) return fail(browserExit);
      const id = nextId++;
      waiting.set(id, { ok, fail, sessionId });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    }), budgetMs, method);
    const blockRequests = (sessionId, blockUrls) => {
      if (blockUrls.length === 0) return;
      send('Network.enable', {}, sessionId).catch(() => {});
      send('Network.setBlockedURLs', { urls: blockUrls }, sessionId).catch(() => {});
    };
    const onEvent = ({ method, params = {}, sessionId: from }) => {
      if (method === 'Target.attachedToTarget') {
        const owner = sessions.get(owners.get(from) ?? from);
        if (owner && ['worker', 'service_worker', 'shared_worker'].includes(params.targetInfo.type)) {
          owners.set(params.sessionId, owners.get(from) ?? from);
          send('Runtime.enable', {}, params.sessionId).catch(() => {});
          send('Log.enable', {}, params.sessionId).catch(() => {});
          send('Network.enable', {}, params.sessionId).catch(() => {});
          if (fetchInterception() && params.targetInfo.type === 'service_worker') send('Fetch.enable', { handleAuthRequests: true, patterns: [{ urlPattern: '*' }] }, params.sessionId).catch(() => {});
          blockRequests(params.sessionId, owner.blockUrls);
          if (owner.blockUrls.length) send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, params.sessionId).catch(() => {});
        }
        if (owner?.blockUrls.length) send('Runtime.runIfWaitingForDebugger', {}, params.sessionId).catch(() => {});
        return;
      }
      if (method === 'Inspector.targetCrashed') {
        const crashed = sessions.get(from);
        if (crashed) crashed.crashed = new Error('the page renderer crashed during the run');
        rejectPending(from, crashed?.crashed ?? new Error('the page renderer crashed during the run'));
        return;
      }
      if (method === 'Target.detachedFromTarget') {
        const detached = sessions.get(params.sessionId);
        if (detached) detached.crashed = new Error('the page target detached during the run');
        rejectPending(params.sessionId, detached?.crashed ?? new Error('the page target detached during the run'));
        return;
      }
      if (method === 'Fetch.authRequired') {
        const proxy = proxyFromEnvironment();
        send('Fetch.continueWithAuth', { requestId: params.requestId, authChallengeResponse: proxy ? { response: 'ProvideCredentials', username: proxy.username, password: proxy.password } : { response: 'CancelAuth' } }, from).catch(() => {});
        return;
      }
      if (method === 'Fetch.requestPaused') {
        const local = localAssetFor(params.request.url);
        const started = performance.now();
        if (local) {
          const body = readFileSync(local).toString('base64');
          const encoded = performance.now();
          send('Fetch.fulfillRequest', { requestId: params.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: mimeOf(local) }, { name: 'access-control-allow-origin', value: '*' }], body }, from).catch(() => {});
          traceRequest({ url: params.request.url, kind: 'local', bytes: body.length, readEncodeMs: Math.round(encoded - started), sentAtMs: Math.round(encoded) });
        } else {
          send('Fetch.continueRequest', { requestId: params.requestId }, from).catch(() => {});
          traceRequest({ url: params.request.url, kind: 'continue', bytes: 0, readEncodeMs: 0, sentAtMs: Math.round(started) });
        }
        return;
      }
      const owner = sessions.get(owners.has(from) ? owners.get(from) : from);
      if (!owner) return;
      const origin = owners.has(from) ? 'worker' : 'page';
      if (method === 'Runtime.consoleAPICalled') owner.logs.push(`${origin} console.${params.type}: ${params.args.map((arg) => arg.value ?? arg.description ?? arg.type).join(' ')}`);
      else if (method === 'Runtime.exceptionThrown') owner.logs.push(`${origin} exception: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`);
      else if (method === 'Network.requestWillBeSent') owner.logs.push(`${origin} net-request ${params.requestId} ${params.timestamp.toFixed(3)} ${params.request.url}`);
      else if (method === 'Network.responseReceived') {
        owner.logs.push(`${origin} net-response ${params.requestId} ${params.timestamp.toFixed(3)} ${params.response.status} ${params.response.url} ${params.response.fromServiceWorker ? 'from-sw' : 'from-network'}`);
        owner.logs.push(`${origin} net-headers ${params.requestId} ${JSON.stringify(params.response.headers)}`);
      }
      else if (method === 'Network.loadingFailed') owner.logs.push(`${origin} net-failed ${params.requestId} ${params.timestamp.toFixed(3)} ${params.errorText} ${params.blockedReason ?? ''}`);
      else if (method === 'Network.loadingFinished') owner.logs.push(`${origin} net-finished ${params.requestId} ${params.timestamp.toFixed(3)} ${params.encodedDataLength}`);
      else if (method === 'Log.entryAdded') owner.logs.push(`${origin} log ${params.entry.level}: ${params.entry.text} ${params.entry.url ?? ''}`);
    };
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id === undefined) return onEvent(message);
      const pending = waiting.get(message.id);
      if (!pending) return;
      waiting.delete(message.id);
      if (message.error) pending.fail(new Error(message.error.message));
      else pending.ok(message.result);
    };
    return {
      child,
      profile,
      send,
      sessions,
      blockRequests,
      async close() {
        clearInterval(poller);
        await send('Browser.close').catch(() => {});
        socket.close();
        await Promise.race([once(child, 'exit'), sleep(10000)]);
        closeBrowserTree(child.pid);
      },
    };
  } catch (error) {
    clearInterval(poller);
    closeBrowserTree(child.pid);
    throw error;
  }
}

export async function runTerminal({ browser, browserContextId, url, timeoutMs = 120000, interact, blockUrls = [], onProgress, initScript, beforeNavigate }) {
  const { send, sessions, blockRequests } = browser;
  const logs = [];
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', ...(browserContextId ? { browserContextId } : {}) });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  sessions.set(sessionId, { logs, blockUrls });
  try {
    await send('Page.enable', {}, sessionId);
    await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId).catch(() => {});
    await send('Page.bringToFront', {}, sessionId).catch(() => {});
    await send('Network.enable', {}, sessionId);
    liveRun = /^https:\/\//.test(url);
    if (fetchInterception()) await send('Fetch.enable', { handleAuthRequests: true, patterns: [{ urlPattern: '*' }] }, sessionId);
    if (initScript) await send('Page.addScriptToEvaluateOnNewDocument', { source: initScript }, sessionId);
    await send('Runtime.enable', {}, sessionId);
    await send('Log.enable', {}, sessionId);
    await send('Inspector.enable', {}, sessionId).catch(() => {});
    blockRequests(sessionId, blockUrls);
    await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: blockUrls.length > 0, flatten: true }, sessionId);
    if (beforeNavigate) await beforeNavigate((method, params = {}) => send(method, params, sessionId, timeoutMs));
    await send('Page.navigate', { url }, sessionId);

    const evaluate = async (expression, budgetMs = timeoutMs) => {
      if (sessions.get(sessionId)?.crashed) throw sessions.get(sessionId).crashed;
      const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId, budgetMs);
      return result.result?.value;
    };
    const until = performance.now() + timeoutMs;
    while (!(await evaluate("document.body && document.body.dataset.done === 'true'"))) {
      if (performance.now() > until) {
        const screen = await evaluate("globalThis.thebird ? globalThis.thebird.text().slice(-900) : 'no terminal'").catch((error) => `screen unreadable: ${error.message}`);
        throw new Error(`terminal did not finish: ${url} — screen tail: ${JSON.stringify(screen)}`);
      }
      if (onProgress) onProgress(await evaluate("globalThis.thebird ? globalThis.thebird.text() : ''"));
      await sleep(300);
    }
    if (interact) {
      await interact(driverFor({
        evaluate,
        cdp: (method, params = {}) => send(method, params, sessionId, timeoutMs),
        press: async (key, { ctrl = false } = {}) => {
          const spec = KEYS[key];
          const base = { key, code: spec.code, windowsVirtualKeyCode: spec.keyCode, nativeVirtualKeyCode: spec.keyCode, modifiers: ctrl ? 2 : 0 };
          await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, text: spec.text }, sessionId);
          await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base }, sessionId);
        },
        type: async (text) => {
          await send('Input.insertText', { text }, sessionId);
        },
        note: async (name, read) => read(),
        pause: () => sleep(100),
        limit: timeoutMs,
      }));
    }
    return { logs, ...(await evaluate("({ engine: document.body.dataset.engine, out: globalThis.thebird.text() })", timeoutMs)) };
  } finally {
    sessions.delete(sessionId);
    liveRun = false;
    await send('Target.closeTarget', { targetId }).catch(() => {});
  }
}

let waiting = null;
const missedWaits = [];

export const currentWait = () => (waiting ? `${waiting.expression} (for ${Math.round((performance.now() - waiting.since) / 1000)} s)` : 'no page wait in progress');

export const takeMissedWaits = () => missedWaits.splice(0);

function driverFor({ evaluate, cdp, press, type, note, pause, limit }) {
  const waitFor = async (expression, wait = limit) => {
    const since = performance.now();
    const deadline = since + wait;
    waiting = { expression: expression.slice(0, 160), since };
    try {
      while (!(await evaluate(expression))) {
        if (performance.now() > deadline) throw new Error(`timed out after ${Math.round(wait / 1000)} s waiting for: ${expression.slice(0, 160)}`);
        await pause();
      }
    } finally {
      waiting = null;
    }
  };
  const settle = (expression, wait = 60000) => waitFor(expression, wait).then(() => true, (error) => {
    missedWaits.push(error.message);
    return false;
  });
  return { evaluate, cdp, waitFor, settle, press, type, note, pause };
}

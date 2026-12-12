const ISOLATION_RELOAD = 'thebird-isolation-reload';
const SETTLE_MS = 15000;

const settled = (work, ms) => Promise.race([work, new Promise((resolve) => setTimeout(resolve, ms))]);

const isolateThroughWorker = async () => {
  if (globalThis.crossOriginIsolated || !('serviceWorker' in navigator) || sessionStorage.getItem(ISOLATION_RELOAD)) return;
  await settled(navigator.serviceWorker.register('sw.js', { type: 'module' }).then(() => navigator.serviceWorker.ready), SETTLE_MS);
  if (!navigator.serviceWorker.controller) await settled(new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true })), SETTLE_MS);
  if (!navigator.serviceWorker.controller) return;
  sessionStorage.setItem(ISOLATION_RELOAD, '1');
  location.reload();
  await new Promise(() => {});
};

await isolateThroughWorker();

import { Terminal } from './vendor/xterm/xterm.mjs';
import { FitAddon } from './vendor/xterm/addon-fit.mjs';
import { Unicode11Addon } from './vendor/xterm/addon-unicode11.mjs';
import { shellClient } from './shell-client.js';
import { createPtyAdapter } from './pty-adapter.js';
import { createSplash } from './splash.js';
import { interruptFxTui, runFxTui } from './fx-tui.js';
import './webserver-autostart.js';
import { createPageHostTools, hostToolExecutor, pageWorkspace } from './fx-host-tools.js';
import { createPageAsk } from './fx-ask.js';
import { THEBIRD_FX_CAPABILITIES, THEBIRD_FX_SYSTEM_PROMPT, assertNoHostRefusal } from './fx-capabilities.js';
import { localThebirdSnapshot, observeRuns, startThebirdState } from './thebird-state.js';
import './features.js';
import { applyFeatureRequest, loadFeatureRequests } from './features-bridge.js';
import './webserver-shell.js';
import './craft-workspace.js';
import { startEdge } from './edge-in-page.js';
import { backgroundRequest, hasBackground, startBackground } from './edge-server.js';
import { prewarmEdge } from './npm-edge.js';
import { mountSettings, restoreFx } from './settings-panel.js';
import { startPanelHost } from './panel-host.js';
import { publishOnPage } from './publish-webserver.js';
restoreFx();
mountSettings(document);
import { registerFxProgressStatus } from './fx-program-status.js';

const params = new URLSearchParams(location.search);

const mountSession = ({ box, primary }) => {
  const term = new Terminal({
    cursorBlink: true,
    convertEol: true,
    fontFamily: 'Menlo, Consolas, "DejaVu Sans Mono", monospace',
    fontSize: 14,
    scrollback: 10000,
    allowProposedApi: true,
    theme: { background: '#000000', foreground: '#e5e5e5', cursor: '#e5e5e5' },
  });
  const screenText = () => {
    const buffer = term.buffer.active;
    const lines = [];
    for (let row = 0; row < buffer.length; row++) {
      const line = buffer.getLine(row);
      const text = line.translateToString(!buffer.getLine(row + 1)?.isWrapped);
      if (line.isWrapped && lines.length) lines[lines.length - 1] += text;
      else lines.push(text);
    }
    return lines.join('\n').replace(/\n+$/, '');
  };
  const fit = new FitAddon();
  term.loadAddon(fit);
  term.loadAddon(new Unicode11Addon());
  term.unicode.activeVersion = '11';
  term.open(box);
  fit.fit();
  if (primary) document.body.dataset.renderer = 'dom';

  const edgePrewarm = primary ? prewarmEdge().then((marks) => {
    document.body.dataset.edgePrewarmMs = String(marks.bash);
    return marks;
  }).catch(() => null) : null;
  const observed = observeRuns(shellClient({ commandTimeoutMs: params.get('commandTimeoutMs') ?? undefined }));
  const client = observed.client;
  const fxBash = (command) => client.tool(command);
  const fxTools = createPageHostTools({
    bash: fxBash,
    ask: createPageAsk(),
    publish: (payload) => publishOnPage(payload),
    localState: () => localThebirdSnapshot({ term, current: observed.current }),
  });
  const fxWorkspace = pageWorkspace(fxBash);
  const fxHostToolExecutor = hostToolExecutor(fxTools);
  if (primary) {
    globalThis.THEBIRD_FX_CAPABILITIES = THEBIRD_FX_CAPABILITIES;
    globalThis.THEBIRD_FX_SYSTEM_PROMPT = THEBIRD_FX_SYSTEM_PROMPT;
    globalThis.THEBIRD_FX_TOOLS = fxTools;
    globalThis.THEBIRD_FX_WORKSPACE = fxWorkspace;
    globalThis.THEBIRD_WEBSERVERS = globalThis.THEBIRD_WEBSERVERS ?? null;
    globalThis.THEBIRD_CRAFT = globalThis.THEBIRD_CRAFT ?? null;
    document.body.dataset.fxTools = 'wired';
    document.body.dataset.fxPrompt = 'normal-computer';
    document.body.dataset.fxRefusals = assertNoHostRefusal(THEBIRD_FX_SYSTEM_PROMPT).length ? 'present' : 'none';
    navigator.serviceWorker?.addEventListener('message', async (event) => {
      const [port] = event.ports;
      if (!event.data?.bridge || !port) return;
      try {
        const { port: servedPort, method, path, headers } = event.data.bridge;
        const response = hasBackground(servedPort) ? await backgroundRequest(servedPort, { method, path, headers }) : await client.bridge(event.data.bridge);
        port.postMessage({ ok: true, response });
      } catch (error) {
        port.postMessage({ ok: false, error: error.message });
      }
    });
    globalThis.thebird_serveBridgeStub = (port) => client.serve(port);
    globalThis.thebird_startBackground = (port, files) => startBackground(port, files);
    client.onFeature(async ({ id, payload }) => {
      try {
        const result = plainValue(await applyFeatureRequest(payload));
        client.finishFeature({ id, ok: true, result });
      } catch (error) {
        client.finishFeature({ id, ok: false, error: error?.message ?? String(error) });
      }
    });
  }

  const pty = createPtyAdapter({
    term,
    client,
    onBusy: (busy) => {
      if (busy) document.body.dataset.busy = 'true';
      else delete document.body.dataset.busy;
    },
  });
  if (primary) {
    registerFxProgressStatus(term);
    globalThis.thebird = { term, pty, text: screenText, features: globalThis.THEBIRD_FEATURES, applyFeatureRequest, loadFeatureRequests };
    startThebirdState({ term, current: observed.current });
    globalThis.THEBIRD_FEATURE_READY = loadFeatureRequests();
  }
  client.onOutput((text) => pty.writeOutput(text));
  const splash = primary ? createSplash(document.getElementById('splash')) : null;
  if (primary) {
    client.onPhase((phase, detail) => {
      if (phase === 'loading') splash.loading();
      else if (phase === 'failed') splash.failed(detail);
      else splash.done();
    });
  }
  client.ready.then(() => {
    if (primary) document.body.dataset.engine = 'ready';
  }).catch(() => {
    if (primary) document.body.dataset.engine = 'failed';
  });

  let takingOver = false;
  client.onTakeover(async ({ id, fx }) => {
    takingOver = true;
    if (primary) document.body.dataset.tui = 'fx';
    let code = 0;
    try {
      code = await runFxTui(term, fx, { tools: fxTools, hostToolExecutor: fxHostToolExecutor, workspace: fxWorkspace });
    } catch (error) {
      term.write('fx: ' + error.message + '\r\n');
      code = 1;
    }
    takingOver = false;
    if (primary) delete document.body.dataset.tui;
    client.finishTakeover(id, code);
  });
  term.onData((data) => {
    if (!takingOver) pty.onData(data);
    else if (data === '\x03') interruptFxTui();
  });
  term.onResize(({ cols }) => pty.resize(cols));
  new ResizeObserver(() => fit.fit()).observe(box);
  box.addEventListener('paste', (event) => {
    if (takingOver) return;
    event.preventDefault();
    event.stopPropagation();
    pty.paste(event.clipboardData?.getData('text/plain') ?? '');
  }, { capture: true });
  const touchScroll = { y: null, lines: 0 };
  box.addEventListener('touchstart', (event) => {
    touchScroll.y = event.touches[0].clientY;
  }, { passive: true });
  box.addEventListener('touchmove', (event) => {
    if (touchScroll.y === null) return;
    event.preventDefault();
    const y = event.touches[0].clientY;
    const lineHeight = box.clientHeight / term.rows;
    touchScroll.lines += (touchScroll.y - y) / lineHeight;
    const whole = Math.trunc(touchScroll.lines);
    if (whole) term.scrollLines(whole);
    touchScroll.lines -= whole;
    touchScroll.y = y;
  }, { passive: false });
  box.addEventListener('touchend', () => {
    touchScroll.y = null;
    touchScroll.lines = 0;
  });

  const engineBoot = (async () => {
    if (primary) splash.loading('loading the shell');
    let engineReady = false;
    try {
      await client.ready;
      if (primary) splash.done();
      engineReady = true;
      await pty.refreshPrompt();
      if (primary) {
        document.body.dataset.shellMs = String(Math.round(performance.now()));
        edgePrewarm.then(() => { document.body.dataset.edgeReadyMs = String(Math.round(performance.now())); });
      }
    } catch (err) {
      if (primary) splash.failed(err.message);
      pty.writeOutput('engine error: ' + err.message + '\n');
    }
    if (engineReady && primary) {
      for (const command of params.getAll('run')) pty.runLine(command);
    }
    await pty.whenIdle();
  })();

  return { term, fit, box, client, pty, screenText, engineBoot };
};

const plainValue = (value) => (value === undefined ? null : JSON.parse(JSON.stringify(value)));

const primaryBox = document.getElementById('terminal');
const primarySession = mountSession({ box: primaryBox, primary: true });
startPanelHost({ doc: document });

const featureBoot = (async () => {
  const requestCount = await globalThis.THEBIRD_FEATURE_READY.catch((error) => {
    document.body.dataset.featureError = String(error?.message ?? error).slice(0, 200);
    return 0;
  });
  document.body.dataset.features = String(requestCount);
})();

const tabBar = document.createElement('nav');
tabBar.id = 'tabs';
document.body.append(tabBar);
const newTab = document.createElement('button');
newTab.type = 'button';
newTab.id = 'tab-new';
newTab.textContent = '+';
newTab.title = 'new terminal';
tabBar.append(newTab);

const tabs = [];
let activeTab = 0;

const showTab = (index) => {
  activeTab = index;
  tabs.forEach((tab, position) => {
    if (!tab || tab.closed) return;
    tab.button.dataset.active = String(position === index);
    tab.box.hidden = position !== index;
  });
  const session = tabs[index]?.session;
  if (session) {
    session.fit.fit();
    session.term.focus();
  }
};

const addTab = () => {
  const index = tabs.length;
  const box = document.createElement('div');
  box.className = 'term-box';
  box.id = 'terminal-' + (index + 1);
  document.body.insertBefore(box, document.getElementById('features'));
  const session = mountSession({ box, primary: false });
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tab';
  button.dataset.tab = String(index);
  button.textContent = 'terminal ' + (index + 1);
  const close = document.createElement('span');
  close.className = 'tab-close';
  close.textContent = '×';
  close.title = 'close terminal ' + (index + 1);
  button.append(close);
  const tab = { session, box, button, closed: false };
  tabs.push(tab);
  button.addEventListener('click', (event) => {
    if (event.target === close) closeTab(index);
    else showTab(index);
  });
  tabBar.insertBefore(button, newTab);
  showTab(index);
  return index;
};

const closeTab = (index) => {
  const tab = tabs[index];
  if (!tab || tab.closed || tabs.filter((item) => item && !item.closed).length <= 1) return false;
  tab.closed = true;
  tab.session.client.close();
  tab.button.remove();
  tab.box.remove();
  if (activeTab === index) showTab(tabs.findIndex((item) => item && !item.closed));
  return true;
};

newTab.addEventListener('click', () => addTab());
tabs.push({ session: primarySession, box: primaryBox, button: null, closed: false });
const primaryButton = document.createElement('button');
primaryButton.type = 'button';
primaryButton.className = 'tab';
primaryButton.dataset.tab = '0';
primaryButton.textContent = 'terminal 1';
const primaryClose = document.createElement('span');
primaryClose.className = 'tab-close';
primaryClose.textContent = '×';
primaryButton.append(primaryClose);
primaryButton.addEventListener('click', (event) => {
  if (event.target === primaryClose) closeTab(0);
  else showTab(0);
});
tabs[0].button = primaryButton;
tabBar.insertBefore(primaryButton, newTab);
showTab(0);

globalThis.thebirdTabs = {
  count: () => tabs.filter((tab) => tab && !tab.closed).length,
  open: () => addTab(),
  activate: (index) => { if (tabs[index] && !tabs[index].closed) showTab(index); return activeTab; },
  close: (index) => closeTab(index),
  active: () => activeTab,
  text: (index) => (tabs[index] && !tabs[index].closed ? tabs[index].session.screenText() : null),
  ready: (index) => tabs[index]?.session.engineBoot.then(() => true, () => false) ?? Promise.resolve(false),
};

Promise.all([featureBoot, primarySession.engineBoot]).then(() => {
  document.body.dataset.boot = 'ready';
  document.body.dataset.done = 'true';
  primarySession.term.focus();
});

import { repairingFetch } from './fx-provider.js';
import { createFxTerminal } from './vendor/fx/wasm-terminal.js';
import { edgeBridge } from './edge-in-page.js';
import { treeSyncedBridge } from './edge-builtin.js';
import { fxWasm } from './fx-wasm.js';
import { GhosttyScreen, ghosttyAdapter, loadGhosttyVt } from './ghostty-screen.js';
import { applyProgramStatus } from './fx-program-status.js';
import { hydrate, mkdirSync } from './shims/fs.js';
import { DEFAULT_MODEL, providerFetch, providerOf, providerRegistry } from './fx-provider.js';

const WASM_URL = new URL('./vendor/fx/fx-term.wasm', import.meta.url).href;
const GHOSTTY_URL = new URL('./vendor/ghostty/ghostty-vt.wasm', import.meta.url).href;
const REVISION_CONFLICT = Object.assign(new Error('fx session revision conflict'), { code: 'FX_OAUTH_SESSION_REVISION_CONFLICT' });

const tuiStatus = { state: 'idle', model: null, exitCode: null, cols: null, rows: null, updatedAt: null };
const tuiListeners = new Set();

const publishTuiStatus = (patch) => {
  Object.assign(tuiStatus, patch, { updatedAt: new Date().toISOString() });
  const snapshot = { ...tuiStatus };
  for (const listener of tuiListeners) listener(snapshot);
};

export const fxTuiStatus = () => ({ ...tuiStatus });

export const onFxTuiStatus = (listener) => {
  tuiListeners.add(listener);
  return () => tuiListeners.delete(listener);
};

const JOURNAL_LIMIT = 500;
const journal = (globalThis.THEBIRD_FX_JOURNAL ??= []);

const onTuiEvent = (event) => {
  journal.push({ type: event.type, at: Math.round(performance.now()), ...(event.code === undefined ? {} : { code: event.code }), ...(event.message === undefined ? {} : { message: String(event.message).slice(0, 300) }) });
  if (journal.length > JOURNAL_LIMIT) journal.splice(0, journal.length - JOURNAL_LIMIT);
  if (event.type === 'runtime.ready') publishTuiStatus({ state: 'running' });
  else if (event.type === 'runtime.exit') publishTuiStatus({ exitCode: event.code });
  else if (event.type === 'terminal.resize') publishTuiStatus({ cols: event.cols, rows: event.rows });
};

const memoryOauthSessionStore = () => {
  let record = null;
  let counter = 0;
  return {
    load: () => record,
    commit(bytes, expected) {
      if (expected !== undefined && expected !== record?.revision) throw REVISION_CONFLICT;
      counter++;
      record = { bytes, revision: String(counter) };
      return { revision: record.revision };
    },
    remove(expected) {
      if (expected !== undefined && expected !== record?.revision) throw REVISION_CONFLICT;
      const existed = record !== null;
      record = null;
      return existed;
    },
  };
};

const memoryPromptHistoryStore = () => {
  const histories = new Map();
  const entriesFor = (workspaceRoot) => {
    if (!histories.has(workspaceRoot)) histories.set(workspaceRoot, []);
    return histories.get(workspaceRoot);
  };
  return {
    load: (workspaceRoot, limit) => (limit > 0 ? entriesFor(workspaceRoot).slice(-limit) : []),
    append(workspaceRoot, value) {
      const entries = entriesFor(workspaceRoot);
      if (entries.at(-1) === value) return 'duplicate';
      entries.push(value);
      return 'stored';
    },
    clear(workspaceRoot) {
      histories.delete(workspaceRoot);
    },
  };
};

const gatewayEnvironment = (fx) => {
  const env = {};
  if (fx.apiKey) env.AI_GATEWAY_API_KEY = fx.apiKey;
  if (fx.model) env.FX_MODEL = fx.model;
  if (fx.permissionMode) env.FX_PERMISSION_MODE = fx.permissionMode;
  if (fx.gatewayChatUrl) env.FX_GATEWAY_CHAT_URL = fx.gatewayChatUrl;
  return { ...env, ...(fx.env ?? {}) };
};

const providerEnvironment = (fx, provider) => ({
  FX_CONFIGURED_PROVIDERS: providerRegistry(provider),
  FX_PROVIDER: provider.name,
  FX_MODEL: fx.model || Object.keys(provider.models ?? {})[0] || DEFAULT_MODEL,
  ...(fx.permissionMode ? { FX_PERMISSION_MODE: fx.permissionMode } : {}),
  ...(fx.env ?? {}),
});

const pageSessions = new Map();
const journalSession = (type, detail) => { (globalThis.THEBIRD_FX_JOURNAL ??= []).push({ type, at: Math.round(performance.now()), ...detail }); };
let pageRevision = 0;
const pageSessionStore = {
  load: (id) => { const record = pageSessions.get(id) ?? null; journalSession('session.load', { id, found: record !== null }); return record; },
  commit: (id, bytes, expectedRevision) => {
    const current = pageSessions.get(id);
    if (expectedRevision !== undefined && current && current.revision !== expectedRevision) {
      const conflict = new Error('session revision conflict');
      conflict.code = 'FX_SESSION_REVISION_CONFLICT';
      throw conflict;
    }
    const revision = String(++pageRevision);
    journalSession('session.commit', { id, bytes: bytes.length, revision });
    pageSessions.set(id, { bytes, revision, updatedAtMs: Date.now() });
    return { revision };
  },
  list: () => { const records = [...pageSessions].map(([id, record]) => ({ id, updatedAtMs: record.updatedAtMs })); journalSession('session.list', { count: records.length }); return records; },
};
let activeApp = null;
export const interruptFxTui = () => { const app = activeApp; if (!app) return false; activeApp = null; app.abort(); return true; };

export async function runFxTui(term, fx = {}, host = {}) {
  await hydrate();
  mkdirSync('/workspace', { recursive: true });
  const screen = new GhosttyScreen(await loadGhosttyVt(GHOSTTY_URL), term.cols, term.rows);
  term.write("\x1b[?1049h");
  const provider = providerOf(fx);
  journalSession('tui.start', { args: pageSessions.size > 0 ? ['--continue'] : [], stored: [...pageSessions.keys()].join(',') });
  publishTuiStatus({ model: fx.model ?? (provider ? DEFAULT_MODEL : null), cols: term.cols, rows: term.rows, exitCode: null });
  const app = await createFxTerminal({
    terminal: ghosttyAdapter(term, screen, applyProgramStatus),
    wasm: await fxWasm(WASM_URL),
    env: provider ? providerEnvironment(fx, provider) : gatewayEnvironment(fx),
    fetch: provider ? providerFetch(provider, fx.apiKey) : repairingFetch,
    ...(fx.traceWasi ? { traceWasi: true } : {}),
    edge: treeSyncedBridge(edgeBridge),
    oauthSessionStore: memoryOauthSessionStore(),
    promptHistoryStore: memoryPromptHistoryStore(),
    ...(host.tools === undefined ? {} : { tools: host.tools }),
    ...(host.hostToolExecutor === undefined ? {} : { hostToolExecutor: host.hostToolExecutor }),
    ...(host.workspace === undefined ? {} : { workspace: host.workspace }),
    sessionStore: pageSessionStore,
    args: pageSessions.size > 0 ? ['--continue'] : [],
    onEvent: onTuiEvent,
  });
  activeApp = app;
  app.interactive.catch(() => {});
  try {
    return await app.exited;
  } finally {
    activeApp = null;
    app.abort();
    screen.free();
    term.write("\x1b[?1049l");
    publishTuiStatus({ state: 'idle' });
  }
}

import { Buffer } from './shims/buffer.js';
import { existsSync, flushFs, hydrate, mkdirSync, readdirSync, writeFileSync } from './shims/fs.js';
import { posix } from './shims/path.js';
import { createShell } from './bash-shell.js';
import { onPythonPhase } from './python-in-page.js';
import { settleTakeover } from './takeover.js';
import { publishWebserver } from './publish-webserver.js';
import { baseHref } from './thebird-base.js';
import { connectPage, settlePage } from './npm-request.js';
import { requestServer, serveMailbox } from './http-mailbox.js';

connectPage((message) => postMessage({ edge: message }));

const WORKSPACE = '/workspace';
const WORKSPACE_PACKAGE = { name: 'workspace', private: true, scripts: {} };
const seedWorkspace = (origin) => {
  if (existsSync(`${WORKSPACE}/package.json`)) return;
  mkdirSync(WORKSPACE, { recursive: true });
  writeFileSync(`${WORKSPACE}/package.json`, `${JSON.stringify(WORKSPACE_PACKAGE, null, 2)}\n`);
};
const featureReplies = new Map();
let nextFeatureId = 1;
globalThis.THEBIRD_FEATURE_TRANSPORT = (payload) => new Promise((ok, fail) => {
  const id = nextFeatureId++;
  featureReplies.set(id, { ok, fail });
  postMessage({ feature: { id, payload } });
});
const windowFromUrl = (search) => {
  const ms = Number(new URLSearchParams(search).get('commandTimeoutMs'));
  return Number.isFinite(ms) && ms > 0 ? ms : undefined;
};
globalThis.Buffer = Buffer;
onPythonPhase((phase, detail) => postMessage({ phase, detail }));

function completions(prefix, cwd) {
  const slash = prefix.lastIndexOf('/');
  const dirPart = slash === -1 ? '' : prefix.slice(0, slash + 1);
  const base = prefix.slice(slash + 1);
  let entries;
  try {
    entries = readdirSync(posix.resolve(cwd, dirPart || '.'), { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.name.startsWith(base) && (!entry.name.startsWith('.') || base.startsWith('.')))
    .map((entry) => dirPart + entry.name + (entry.isDirectory() ? '/' : ''))
    .sort();
}

try {
  await hydrate();
  mkdirSync(WORKSPACE, { recursive: true });
  seedWorkspace(baseHref);
  const shell = await createShell({ cwd: WORKSPACE, commandTimeoutMs: windowFromUrl(self.location.search) });
  await flushFs();
  postMessage({ ready: true });
  let queue = Promise.resolve();
  let toolShell = null;
  const stage = (id, name) => postMessage({ id, stage: name, at: Math.round(performance.now()) });
  const toolAnswer = async (data) => {
    stage(data.id, 'received');
    toolShell ??= await createShell({ cwd: WORKSPACE, commandTimeoutMs: windowFromUrl(self.location.search) });
    stage(data.id, 'shell-ready');
    const result = await toolShell.run(data.toolRun);
    stage(data.id, 'ran');
    await flushFs();
    stage(data.id, 'flushed');
    postMessage({ id: data.id, ok: true, result });
  };
  const publishAnswer = async (data) => {
    const result = await publishWebserver(data.publish);
    postMessage({ id: data.id, ok: true, result });
  };
  const answer = async (data) => {
    let reply;
    try {
      if (data.complete !== undefined) {
        const result = data.command ? shell.commands().filter((name) => name.startsWith(data.complete)) : completions(data.complete, shell.cwd());
        reply = { id: data.id, ok: true, result };
      } else if (data.query === 'cwd') {
        reply = { id: data.id, ok: true, result: shell.cwd() };
      } else {
        globalThis.THEBIRD_FX = data.fx;
        const result = await shell.run(data.run, { onOutput: (stdout, stderr) => postMessage({ output: stdout + stderr }) });
        reply = { id: data.id, ok: true, result };
      }
    } catch (err) {
      reply = { id: data.id, ok: false, error: err.message };
    }
    await flushFs();
    postMessage(reply);
  };
  const toolOnMain = async (data) => {
    postMessage({ id: data.id, stage: 'received', at: Math.round(performance.now()) });
    const result = await shell.run(data.toolRun);
    postMessage({ id: data.id, stage: 'ran', at: Math.round(performance.now()) });
    await flushFs();
    postMessage({ id: data.id, ok: true, result });
  };
  self.onmessage = ({ data }) => {
    if (data.init) return;
    if (data.serve !== undefined) {
      serveMailbox(data.serve, (request) => ({ status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' }, body: 'bridge ok ' + request.method + ' ' + request.url }));
      postMessage({ id: data.id, ok: true, result: true });
      return;
    }
    if (data.bridge !== undefined) {
      requestServer(data.bridge.port, { method: data.bridge.method, path: data.bridge.path, headers: data.bridge.headers }, 15000)
        .then((response) => postMessage({ id: data.id, ok: true, result: { status: response.status, headers: response.headers, body: response.body } }), (err) => postMessage({ id: data.id, ok: false, error: err.message }));
      return;
    }
    if (data.takeoverDone) {
      settleTakeover(data.takeoverDone);
      return;
    }
    if (data.edgeDone) {
      settlePage(data.edgeDone);
      return;
    }
    if (data.featureDone) {
      const waiter = featureReplies.get(data.featureDone.id);
      featureReplies.delete(data.featureDone.id);
      if (data.featureDone.ok) waiter?.ok(data.featureDone.result);
      else waiter?.fail(new Error(data.featureDone.error));
      return;
    }
    if (data.cancel) {
      shell.cancel();
      return;
    }
    if (data.resize) {
      shell.resize(data.resize);
      return;
    }
    if (data.toolRun !== undefined) {
      queue = queue.then(() => toolOnMain(data)).catch((err) => postMessage({ id: data.id, ok: false, error: err.message }));
      return;
    }
    if (data.publish !== undefined) {
      publishAnswer({ id: data.id, publish: data.publish }).catch((err) => postMessage({ id: data.id, ok: false, error: err.message }));
      return;
    }
    if (data.cancelTool) {
      toolShell?.cancel();
      return;
    }
    queue = queue.then(() => answer(data)).catch((err) => postMessage({ id: data.id, ok: false, error: err.message }));
  };
} catch (err) {
  postMessage({ ready: false, error: err.message });
}

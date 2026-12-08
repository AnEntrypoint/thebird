import { cancelEdgeRun, runBashLine, runNpmOnEdge } from './npm-edge.js';
const CANCEL_GRACE_MS = 1500;

const fxConfig = () => {
  const value = globalThis.THEBIRD_FX;
  if (!value || typeof value !== 'object') return undefined;
  return { apiKey: value.apiKey, model: value.model, permissionMode: value.permissionMode, gatewayChatUrl: value.gatewayChatUrl, provider: value.provider };
};

export function shellClient({ url = new URL('./shell-worker.js', import.meta.url).href, commandTimeoutMs } = {}) {
  const cancelFlag = globalThis.crossOriginIsolated ? new SharedArrayBuffer(4) : null;
  const cancelWord = cancelFlag && new Int32Array(cancelFlag);
  const pending = new Map();
  let nextId = 1;
  let worker = null;
  let runId = null;
  let grace = null;
  let markReady;
  let markFailed;
  let markOnline;
  let online = null;
  const ready = new Promise((ok, fail) => {
    markReady = ok;
    markFailed = fail;
  });

  let outputSink = () => {};
  let phaseSink = () => {};
  let takeoverSink = () => {};
  let featureSink = () => {};

  function answerEdge({ id, payload }) {
    if (payload.cancel !== undefined) {
      cancelEdgeRun(payload.cancel);
      return;
    }
    (globalThis.THEBIRD_EDGE_SYNC ??= []).push({ name: payload.name, sent: Object.keys(payload.files ?? {}).length, known: payload.known ? Object.keys(payload.known).length : null });
    (payload.name === 'bash-session' ? runBashLine({ command: payload.argv[0], cwd: payload.cwd, files: payload.files, keep: payload.keep, known: payload.known, deleted: payload.deleted, readBack: payload.readBack, status: payload.argv[1] === '' ? undefined : Number(payload.argv[1]) }) : runNpmOnEdge({ ...payload, id }))
      .then((result) => worker.postMessage({ edgeDone: { id, ok: true, result } }), (error) => worker.postMessage({ edgeDone: { id, ok: false, error: String(error?.message ?? error) } }));
  }

  function onMessage({ data }) {
    if (data.journal !== undefined) {
      const list = (globalThis.THEBIRD_FX_JOURNAL ??= []);
      list.push(data.journal);
      if (list.length > 500) list.splice(0, list.length - 500);
      return;
    }
    if (data.stage !== undefined) {
      (globalThis.THEBIRD_FX_JOURNAL ??= []).push({ type: 'bash.stage', stage: data.stage, id: data.id, at: data.at });
      return;
    }
    if (data.output !== undefined) {
      outputSink(data.output);
      return;
    }
    if (data.takeover !== undefined) {
      takeoverSink(data.takeover);
      return;
    }
    if (data.edge !== undefined) {
      answerEdge(data.edge);
      return;
    }
    if (data.feature !== undefined) {
      featureSink(data.feature);
      return;
    }
    if (data.phase !== undefined) {
      phaseSink(data.phase, data.detail);
      return;
    }
    if ('ready' in data) {
      if (data.ready) {
        markOnline();
        markReady();
      } else markFailed(new Error(data.error));
      return;
    }
    const waiter = pending.get(data.id);
    pending.delete(data.id);
    if (!waiter) return;
    if (waiter.run) settleRun();
    if (data.ok) waiter.ok(data.result);
    else waiter.fail(new Error(data.error));
  }

  function settleRun() {
    runId = null;
    clearTimeout(grace);
    grace = null;
  }

  function spawn() {
    const target = new Worker(commandTimeoutMs ? `${url}?commandTimeoutMs=${encodeURIComponent(commandTimeoutMs)}` : url, { type: 'module' });
    worker = target;
    target.onmessage = onMessage;
    target.onerror = (event) => markFailed(new Error(event.message || 'shell worker failed to start'));
    online = new Promise((ok) => {
      markOnline = ok;
    });
    online.then(() => target.postMessage({ init: { flag: cancelFlag } }));
  }

  function replaceWorker() {
    const id = runId;
    grace = null;
    settleRun();
    worker.terminate();
    for (const [key, waiter] of pending) {
      pending.delete(key);
      if (key === id) waiter.ok({ ok: false, exitCode: 130, signal: null, output: 'cancelled\n' });
      else waiter.fail(new Error('the shell restarted'));
    }
    spawn();
    const target = worker;
    online.then(() => target.postMessage({ id: 0, run: '(exit 130)' }));
  }

  function request(message, run = false) {
    const id = nextId++;
    if (run) runId = id;
    const target = worker;
    const sent = online;
    return new Promise((ok, fail) => {
      pending.set(id, { ok, fail, run });
      sent.then(() => target.postMessage({ id, ...message }));
    });
  }

  spawn();

  return {
    ready,
    run: (command) => request({ run: command, fx: fxConfig() }, true),
    tool: (command) => request({ toolRun: command }),
    bridge: (payload) => request({ bridge: payload }),
    serve: (port) => request({ serve: port }),
    publish: (payload) => request({ publish: payload }),
    complete: (prefix, { command = false } = {}) => request({ complete: prefix, command }),
    cwd: () => request({ query: 'cwd' }),
    cancel() {
      if (cancelWord) Atomics.store(cancelWord, 0, 1);
      worker.postMessage({ cancel: true });
      if (runId !== null && grace === null) grace = setTimeout(replaceWorker, CANCEL_GRACE_MS);
    },
    resize(cols, rows) {
      worker.postMessage({ resize: { cols, rows } });
    },
    onOutput(sink) {
      outputSink = sink;
    },
    onPhase(sink) {
      phaseSink = sink;
    },
    onTakeover(sink) {
      takeoverSink = sink;
    },
    finishTakeover(id, code) {
      worker.postMessage({ takeoverDone: { id, code } });
    },
    onFeature(sink) {
      featureSink = sink;
    },
    finishFeature(reply) {
      worker.postMessage({ featureDone: reply });
    },
    close() {
      clearTimeout(grace);
      worker.terminate();
    },
  };
}

export const FRAME_VERB = 'FXVERB ';
export const FRAME_REPORT = 'FXREPORT ';
export const DRIVER_PATH = '/workspace/.thebird/edge/driver.cjs';
const RUN_DIR = '/workspace/.thebird/edge';
const DEFAULT_BUDGET_MS = 900000;
const BACKSTOP_MS = 5000;
import { withDeadline } from './deadline.js';

const EDGE_STEP_MS = 120000;

export const runDirName = (runId) => {
  const text = String(runId ?? '');
  if (/^[A-Za-z0-9_-]{1,96}$/.test(text)) return text;
  let hash = 5381;
  for (const char of text) hash = ((hash * 33) ^ char.codePointAt(0)) >>> 0;
  return `${text.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64) || 'run'}-${hash.toString(16)}`;
};

const DRIVER_BODY = String.raw`function fxEdgeDriver(frames) {
  const fs = require('fs');
  const util = require('util');
  const vm = require('vm');
  globalThis.require = require;
  globalThis.fs = fs;
  globalThis.util = util;
  globalThis.__nodeImport = (specifier) => Promise.resolve(require(String(specifier)));
  const request = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const logs = [];
  const capture = (...values) => {
    logs.push(util.format(...values) + '\n');
  };
  console.log = capture;
  console.info = capture;
  console.warn = capture;
  console.error = capture;
  console.debug = capture;
  const emit = (frame, payload) => { const bytes = Buffer.from(frame + JSON.stringify(payload) + '\n'); let offset = 0; while (offset < bytes.length) { try { offset += fs.writeSync(1, bytes, offset); } catch (error) { if (error.code !== 'EAGAIN') throw error; } } };
  const replies = new Map();
  let nextId = 1;
  let inbox = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    inbox += chunk;
    for (let end = inbox.indexOf('\n'); end >= 0; end = inbox.indexOf('\n')) {
      const reply = JSON.parse(inbox.slice(0, end));
      inbox = inbox.slice(end + 1);
      const resolve = replies.get(reply.id);
      replies.delete(reply.id);
      if (resolve) resolve(reply.result);
    }
  });
  const builtinShim = (name) => {
    const dir = '/workspace/.thebird/edge/builtins';
    fs.mkdirSync(dir, { recursive: true });
    const file = dir + '/' + name.replace(/[^A-Za-z0-9_-]/g, '_') + '.cjs';
    fs.writeFileSync(file, 'module.exports = require(' + JSON.stringify('node:' + name) + ');\n');
    return file;
  };
  const resolveReply = (text) => {
    const lines = text.split('\n');
    const mode = lines[0];
    const base = lines[1] ?? '';
    const specifier = lines.slice(2).join('\n');
    const bare = specifier.replace(/^node:/, '');
    if (require('module').isBuiltin(specifier)) return builtinShim(bare);
    const from = base.startsWith('file://') ? require('url').fileURLToPath(base) : base;
    try {
      return require('module').createRequire(from || fx.root + '/(require)').resolve(specifier);
    } catch (error) {
      return "!Cannot find module '" + specifier + "' imported from " + base + (mode ? '' : '');
    }
  };
  const readReply = (args) => {
    let path = '';
    try { path = JSON.parse(args).path; } catch { return JSON.stringify({ ok: false, missing: true }); }
    const absolute = String(path).startsWith('/') ? String(path) : fx.root + '/' + path;
    try {
      return JSON.stringify({ ok: true, text: fs.readFileSync(absolute, 'utf8') });
    } catch {
      return JSON.stringify({ ok: false, missing: true });
    }
  };
  let finished = false;
  const finish = (value, error, code) => {
    if (finished) return;
    finished = true;
    emit(frames.report, { value: value ?? null, error: error ?? null, exit_code: code === -1 && !error ? 0 : (code ?? 0), console: logs.join('') });
    process.exit(0);
  };
  globalThis.fxHost = {
    root: request.root || '/workspace',
    sourceName: request.sourceName || '<body>',
    isModule: Boolean(request.isModule),
    source: typeof request.source === 'string' ? request.source : '',
    bootstrap: request.bootstrap ?? '',
    verbs: request.verbs ?? '{}',
    budgetMs: request.budgetMs ?? 0,
    denyNodeIo: Boolean(request.denyNodeIo),
    mainEntry: undefined,
    sink: (text) => { logs.push(String(text)); },
    embedded: () => undefined,
    call: (name, args) => {
      if (name === 'fx.resolve') return resolveReply(String(args));
      if (name === 'fx.read_text') return readReply(String(args));
      return JSON.stringify({ error: 'the host verb ' + name + ' is not available on the browser route yet' });
    },
    finish,
    callAsync: (name, args) => new Promise((resolve) => {
      const id = nextId++;
      replies.set(id, resolve);
      emit(frames.verb, { id, name, args });
    }),
  };
  const budget = request.budgetMs > 0 ? request.budgetMs : 900000;
  const deadline = setTimeout(() => finish(null, 'the body passed its deadline of ' + budget + ' ms', 124), budget);
  if (typeof deadline.unref === 'function') deadline.unref();
  try {
    vm.runInThisContext(request.prelude, { filename: '<prelude>' });
  } catch (error) {
    finish(null, String(error?.stack ?? error), 1);
  }
}
`;

export const DRIVER_SOURCE = `${DRIVER_BODY}
fxEdgeDriver(${JSON.stringify({ verb: FRAME_VERB, report: FRAME_REPORT })});
`;

async function pump(run, request) {
  const { proc } = run;
  let stray = '';
  const errors = (async () => { let text = ''; if (proc.stderr) for await (const line of proc.stderr.lines()) text += `${line}\n`; return text; })();
  for await (const line of proc.stdout.lines()) {
    if (line.startsWith(FRAME_VERB)) {
      const call = JSON.parse(line.slice(FRAME_VERB.length));
      stage('verb-start', call.name);
      const result = await Promise.resolve().then(() => run.verb(request.handle, call.name, call.args)).catch((error) => JSON.stringify({ error: String(error?.message ?? error) }));
      stage('verb-done', call.name);
      await proc.stdin.write(`${JSON.stringify({ id: call.id, result })}\n`);
    } else if (line.startsWith(FRAME_REPORT)) {
      const report = JSON.parse(line.slice(FRAME_REPORT.length));
      return JSON.stringify({ ...report, console: stray + (report.console ?? '') });
    } else {
      stray += `${line}\n`;
    }
  }
  const output = await proc.wait({ check: false });
  const stderrText = await errors;
  return JSON.stringify({ value: null, error: `engine exited with status ${output.exitCode}`, exit_code: output.exitCode, console: stray, stderr: stderrText.slice(0, 2000) });
}

const stage = (name, detail = '') => console.error(`[fx stage] ${name} ${Math.round(performance.now())} ${detail}`.trimEnd());

const summarizeReport = (text) => {
  try {
    const report = JSON.parse(text);
    return { value: String(report.value ?? '').slice(0, 300), error: String(report.error ?? '').slice(0, 300), exit: report.exit_code ?? null, console: String(report.console ?? '').slice(0, 300) };
  } catch {
    return { unparsed: String(text).slice(0, 300) };
  }
};

let runSequence = 0;
const mintRunId = () => `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${(++runSequence).toString(36)}`;

export function createEdgeBridge(engine) {
  const runs = new Map();
  let verb = null;
  return {
    attachVerbs(handler) {
      verb = handler;
    },
    available: () => (engine.enabled() ? 1 : 0),
    async run(requestText) {
      const request = JSON.parse(requestText);
      if (!request.runId) request.runId = mintRunId();
      stage('run-enter', `runId=${request.runId}`);
      stage('run-request', requestText.slice(0, 6000));
      await withDeadline(engine.ready(), EDGE_STEP_MS, 'fx edge engine ready');
      stage('run-ready');
      const dir = `${RUN_DIR}/${runDirName(request.runId)}`;
      await withDeadline(engine.fs.mkdir(dir, { recursive: true }), EDGE_STEP_MS, 'fx run directory');
      stage('run-dir');
      await withDeadline(engine.fs.writeText(DRIVER_PATH, DRIVER_SOURCE), EDGE_STEP_MS, 'fx driver file');
      await withDeadline(engine.fs.writeText(`${dir}/request.json`, requestText), EDGE_STEP_MS, 'fx request file');
      stage('run-files');
      const proc = await withDeadline(engine.spawn([DRIVER_PATH, `${dir}/request.json`]), EDGE_STEP_MS, 'fx edge script start');
      stage('run-spawned');
      const run = { proc, verb, cancelled: false };
      runs.set(request.runId, run);
      const budget = request.budgetMs > 0 ? request.budgetMs : DEFAULT_BUDGET_MS;
      const backstop = setTimeout(() => proc.kill().catch(() => {}), budget + BACKSTOP_MS);
      try {
        const report = await pump(run, request);
        stage('run-report', `cancelled=${run.cancelled} ${JSON.stringify(summarizeReport(report))}`);
        return run.cancelled ? null : report;
      } finally {
        clearTimeout(backstop);
        runs.delete(request.runId);
      }
    },
    cancel(runId) {
      const run = runs.get(runId);
      if (!run) return 0;
      run.cancelled = true;
      run.proc.kill().catch(() => {});
      return 0;
    },
  };
}

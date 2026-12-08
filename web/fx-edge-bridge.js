export const FRAME_VERB = 'FXVERB ';
export const FRAME_REPORT = 'FXREPORT ';
export const DRIVER_PATH = '/workspace/.thebird/edge/driver.cjs';
const RUN_DIR = '/workspace/.thebird/edge';
const DEFAULT_BUDGET_MS = 120000;
const MAX_BUDGET_MS = 120000;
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
  const childProcess = require('child_process');
  globalThis.require = require;
  globalThis.fs = fs;
  fs.mkdirSync('/workspace', { recursive: true });
  globalThis.util = util;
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
  let nextId = 1;
  const sleepBriefly = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
  const unusedAwaitVerbReply = (replyPath) => {
    for (;;) {
      if (fs.existsSync(replyPath)) {
        const text = fs.readFileSync(replyPath, 'utf8');
        fs.unlinkSync(replyPath);
        return JSON.parse(text).result;
      }
      sleepBriefly();
    }
  };
  const callVerb = (name) => JSON.stringify({ error: 'gm.' + name + ' is not available on the browser route yet: host verbs from run_code need an asynchronous verb bridge in fx' });
  const builtinShim = (name) => {
    const dir = '/workspace/.thebird/edge/builtins';
    fs.mkdirSync(dir, { recursive: true });
    const file = dir + '/' + name.replace(/[^A-Za-z0-9_-]/g, '_') + '.cjs';
    fs.writeFileSync(file, 'module.exports = require(' + JSON.stringify('node:' + name) + ');\n');
    return file;
  };
  const NODE_IO = ['child_process', 'cluster', 'dgram', 'dns', 'fs', 'fs/promises', 'http', 'http2', 'https', 'inspector', 'net', 'tls', 'worker_threads'];
  const resolveReply = (text) => {
    const lines = text.split('\n');
    const base = lines[1] ?? '';
    const specifier = lines.slice(2).join('\n');
    const bare = specifier.replace(/^node:/, '');
    if (require('module').isBuiltin(specifier)) {
      if (request.denyNodeIo && NODE_IO.includes(bare)) return "!'" + specifier + "' is refused by the fx permission gate; use the gm verbs";
      return builtinShim(bare);
    }
    const from = base.startsWith('file://') ? require('url').fileURLToPath(base) : base;
    try {
      return require('module').createRequire(from || fx.root + '/(require)').resolve(specifier);
    } catch (error) {
      return "!Cannot find module '" + specifier + "' imported from " + base;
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
  const LOCAL_VERBS = [
    { name: 'read_file', kind: 'local', description: 'Read a text file under /workspace. Returns the file text as a string; throws if the file is missing.', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
    { name: 'write_file', kind: 'local', description: 'Create a new text file under /workspace (its folders are created). Returns a string confirmation. Throws if the file already exists unless overwrite is true; to change an existing file use edit_file or append_file.', inputSchema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' }, overwrite: { type: 'boolean' } }, required: ['path', 'content'] } },
    { name: 'append_file', kind: 'local', description: 'Add text to the end of a text file under /workspace, keeping what is already in it; creates the file if missing. Returns a string confirmation.', inputSchema: { type: 'object', properties: { path: { type: 'string' }, text: { type: 'string' } }, required: ['path', 'text'] } },
    { name: 'bash', kind: 'local', description: 'Not available inside run_code on this page. Use list_dir, read_file, write_file, append_file or edit_file instead.', inputSchema: { type: 'object', properties: { command: { type: 'string' } } } },
    { name: 'list_dir', kind: 'local', description: 'List the entries of a folder under /workspace. Returns one name per line as a string; folders end with a slash.', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
    { name: 'edit_file', kind: 'local', description: 'Replace one exact occurrence of old with new in an existing file under /workspace. Returns a string confirmation; throws if old is not found or occurs more than once. Read the file first to copy old exactly.', inputSchema: { type: 'object', properties: { path: { type: 'string' }, old: { type: 'string' }, new: { type: 'string' } }, required: ['path', 'old', 'new'] } },
  ];
  const underWorkspace = (p) => {
    const abs = require('path').resolve('/workspace', String(p ?? ''));
    if (abs !== '/workspace' && !abs.startsWith('/workspace/')) throw new Error('path ' + p + ' is outside /workspace');
    return abs;
  };
  const localVerbs = {
    read_file: (a) => ({ ok: true, text: fs.readFileSync(underWorkspace(a.path), 'utf8') }),
    write_file: (a) => {
      const target = underWorkspace(a.path);
      if (fs.existsSync(target) && a.overwrite !== true) return { ok: false, error: target + ' already exists; use edit_file or append_file to change it, or pass overwrite true to replace it' };
      fs.mkdirSync(require('path').dirname(target), { recursive: true });
      fs.writeFileSync(target, String(a.content ?? ''));
      return { ok: true, text: 'wrote ' + target };
    },
    append_file: (a) => {
      const target = underWorkspace(a.path);
      fs.mkdirSync(require('path').dirname(target), { recursive: true });
      fs.appendFileSync(target, String(a.text ?? ''));
      return { ok: true, text: 'appended to ' + target };
    },
    list_dir: (a) => ({ ok: true, text: fs.readdirSync(underWorkspace(a.path ?? '/workspace'), { withFileTypes: true }).map((entry) => entry.name + (entry.isDirectory() ? '/' : '')).join('\n') }),
    edit_file: (a) => {
      const target = underWorkspace(a.path);
      const text = fs.readFileSync(target, 'utf8');
      if (!text.includes(a.old)) return { ok: false, error: 'the old text was not found in ' + target };
      if (text.split(a.old).length > 2) return { ok: false, error: 'the old text occurs more than once in ' + target + '; include more context so it is unique' };
      fs.writeFileSync(target, text.replace(a.old, () => a.new));
      return { ok: true, text: 'edited ' + target };
    },
    bash: () => ({ ok: false, error: 'bash is not available inside run_code on this page: use list_dir, read_file, write_file, append_file or edit_file' }),
  };
  const mergedVerbs = (text) => {
    let catalog = [];
    try { const parsed = JSON.parse(text ?? '[]'); if (Array.isArray(parsed)) catalog = parsed; } catch {}
    const localNames = new Set(LOCAL_VERBS.map((verb) => verb.name));
    return JSON.stringify([...catalog.filter((verb) => !localNames.has(verb.name)), ...LOCAL_VERBS]);
  };
  const callLocal = (name, args) => {
    try {
      return JSON.stringify(localVerbs[name](JSON.parse(args || '{}')));
    } catch (error) {
      return JSON.stringify({ ok: false, error: String(error?.message ?? error) });
    }
  };
  let finished = false;
  const finish = (value, error, code) => {
    if (finished) return;
    finished = true;
    emit(frames.report, { value: value ?? null, error: error ?? null, exit_code: code === -1 && !error ? 0 : (code ?? 0), console: logs.join('') });
    process.exit(0);
  };
  const NODE_IO_NAMES = ['child_process', 'cluster', 'dgram', 'dns', 'fs', 'fs/promises', 'http', 'http2', 'https', 'inspector', 'net', 'tls', 'worker_threads'];
  globalThis.__nodeImport = (specifier) => {
    const name = String(specifier).replace(/^node:/, '');
    if (request.denyNodeIo && NODE_IO_NAMES.includes(name)) return Promise.reject(new Error("'" + specifier + "' is refused by the fx permission gate; use the gm verbs"));
    try {
      return Promise.resolve(require(String(specifier)));
    } catch (error) {
      return Promise.reject(error);
    }
  };
  globalThis.fxHost = {
    root: request.root || '/workspace',
    sourceName: request.sourceName || '<body>',
    isModule: Boolean(request.isModule),
    source: typeof request.source === 'string' ? request.source.replace(/\bimport\(\s*(['"])([^'"]+)\1\s*\)/g, '((m) => new Proxy(m, { get: (t, k) => (k === "default" ? t : t[k]) }))(require($1$2$1))') : '',
    bootstrap: request.bootstrap ?? '',
    verbs: mergedVerbs(request.verbs),
    budgetMs: request.budgetMs ?? 0,
    denyNodeIo: Boolean(request.denyNodeIo),
    mainEntry: undefined,
    sink: (text) => { logs.push(String(text)); },
    embedded: () => undefined,
    finish,
    callAsync: (name, args) => Promise.resolve().then(() => callVerb(name, args)),
    call: (name, args) => {
      if (name === 'fx.resolve') return resolveReply(String(args));
      if (name === 'fx.read_text') return readReply(String(args));
      if (Object.prototype.hasOwnProperty.call(localVerbs, name)) return callLocal(name, args);
      return callVerb(name, args);
    },
  };
  const budget = request.budgetMs > 0 ? Math.min(request.budgetMs, 120000) : 120000;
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
      await run.reply(call.reply, JSON.stringify({ id: call.id, result }));
    } else if (line.startsWith(FRAME_REPORT)) {
      const report = JSON.parse(line.slice(FRAME_REPORT.length));
      return JSON.stringify({ ...report, console: stray + (report.console ?? '') });
    } else {
      stray += `${line}\n`;
    }
  }
  const output = await proc.wait({ check: false });
  const stderrText = await errors;
  if (run.timedOut) return JSON.stringify({ value: null, error: `the run did not finish within its ${Math.round(Math.min(request.budgetMs > 0 ? request.budgetMs : DEFAULT_BUDGET_MS, MAX_BUDGET_MS) / 1000)} s deadline; a body that awaits something that never settles (a dynamic import, a host call) stops here: check each await and use the gm file verbs`, exit_code: 124, console: stray });
  const reason = output.exitCode === 0 ? 'the run ended without reporting: the body did not complete before the process exited' : `engine exited with status ${output.exitCode}`;
  return JSON.stringify({ value: null, error: reason, exit_code: output.exitCode, console: stray, stderr: stderrText.slice(0, 2000) });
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
      stage('run-source', JSON.stringify(String(request.source ?? '').slice(0, 1500)));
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
      const run = { proc, verb, cancelled: false, reply: (path, body) => engine.fs.writeText(path + '.tmp', body).then(() => engine.fs.rename(path + '.tmp', path)) };
      runs.set(request.runId, run);
      const budget = request.budgetMs > 0 ? Math.min(request.budgetMs, MAX_BUDGET_MS) : DEFAULT_BUDGET_MS;
      run.timedOut = false;
      const backstop = setTimeout(() => { run.timedOut = true; proc.kill().catch(() => {}); }, budget + BACKSTOP_MS);
      try {
        const report = await pump(run, request);
        stage('run-report', `cancelled=${run.cancelled} ${JSON.stringify(summarizeReport(report))}`);
        return run.cancelled ? null : report;
      } finally {
        clearTimeout(backstop);
        runs.delete(request.runId);
        await withDeadline(proc.wait({ check: false }), 5000, 'fx driver exit').catch(() => proc.kill().catch(() => {}));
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

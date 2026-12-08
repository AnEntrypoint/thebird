import { BUILTIN_NAMES, runBuiltin } from './builtins.js';
import { runSessionLine, stageCommand } from './edge-builtin.js';
import { backgroundSplit, lookupAnswer, needsExpansion, splitPipes, splitSegments, takeRedirects } from './shell-split.js';
import { createHeredocCollector } from './shell-heredoc.js';
import { parseScript, tokenize } from './shell-parse.js';
import { changedSince, currentRevision, listFiles, flushFs, readFileSync, writeFileSync, statSync } from './shims/fs.js';
import { posix } from './shims/path.js';

const PAGE_BUILTINS = new Set(BUILTIN_NAMES);
const COMMAND_TIMEOUT_MS = 900000;
const JOB_DIR = '/workspace/.thebird/jobs';

const heredocOpen = (src) => {
  try {
    return tokenize(src).some((token) => token.warning);
  } catch {
    return false;
  }
};

export const createShell = async ({ cwd = '/workspace', commandTimeoutMs = COMMAND_TIMEOUT_MS } = {}) => {
  let current = cwd;
  let status = 0;
  const heredocs = createHeredocCollector();
  let quotePending = null;
  let pipeCount = 0;
  let jobCount = 0;
  let abort = new AbortController();
  let running = false;
  let cancelled = false;
  let columns = 80;
  let rows = 24;
  const jobs = new Map();
  let sandboxCommands = null;

  const envPrefix = () => `export COLUMNS=${columns} LINES=${rows}; `;

  const changeDir = (arg) => {
    const next = posix.resolve(current, arg);
    const info = statSync(next, { throwIfNoEntry: false });
    if (!info) throw new Error(`cd: ${arg}: No such file or directory`);
    if (!info.isDirectory()) throw new Error(`cd: ${arg}: Not a directory`);
    current = next;
    return '';
  };

  const READ_ONLY = new Set(['pwd', 'echo', 'printf', 'export', 'set', 'unset', 'alias', 'unalias', 'umask', 'true', 'false', ':', 'env', 'printenv', 'which', 'type', 'command', 'jobs', 'wait', 'history', 'help']);

  const runSegment = async (text, last) => {
    const source = text.trim();
    const { stripped, targets } = takeRedirects(source);
    const sourceStages = splitPipes(source);
    const head = splitPipes(stripped)[0].trim();
    const name = head.split(/\s+/)[0];
    const finish = async (output, exitCode) => {
      let kept = output;
      if (targets.stdout) {
        if (targets.stdout.target !== '/dev/null') await runSessionLine(`cat ${targets.stdout.append ? '>>' : '>'} ${targets.stdout.target} << 'THEBIRD_R_EOF'\n${kept}\nTHEBIRD_R_EOF`, current, exitCode);
        kept = '';
      }
      if (targets.stderr?.target === '/dev/null' && exitCode !== 0) kept = '';
      return { exitCode, output: kept && !kept.endsWith('\n') ? `${kept}\n` : kept };
    };
    const runPage = async () => {
      const argv = await expandWords(head.slice(name.length).trim(), last);
      return String((await runBuiltin(name, argv, { cwd: current, signal: abort.signal, timeoutMs: commandTimeoutMs })) ?? '');
    };
    const lookup = sourceStages.length === 1 ? lookupAnswer(head.split(/\s+/), PAGE_BUILTINS) : null;
    if (lookup !== null) return finish(lookup, 0);
    if (sourceStages.length === 1 && name === 'cd' && !targets.stdout && !targets.stderr) {
      const arg = head.slice(name.length).trim();
      const words = arg.split(/\s+/).filter(Boolean);
      if (words.length === 1 && !needsExpansion(arg)) {
        try {
          return finish(changeDir(words[0]), 0);
        } catch (error) {
          return finish(`${error.message}\n`, 1);
        }
      }
    }
    if (sourceStages.length === 1 && PAGE_BUILTINS.has(name)) {
      try {
        return await finish(await runPage(), 0);
      } catch (error) {
        return finish(error.stdout ?? `${error.message}\n`, error.exitCode ?? 1);
      }
    }
    let sandboxLine = source;
    if (sourceStages.length > 1 && PAGE_BUILTINS.has(name)) {
      const pipe = `/workspace/.thebird/pipe/${Date.now()}-${pipeCount++}`;
      const output = await runPage();
      await runSessionLine(`mkdir -p /workspace/.thebird/pipe && cat > ${pipe} << 'THEBIRD_PIPE_EOF'\n${output}\nTHEBIRD_PIPE_EOF`, current, last);
      sandboxLine = `cat ${pipe} | ${sourceStages.slice(1).join('|')}`;
    }
    if (sandboxLine.includes('\n')) sandboxLine = 'sh ' + stageCommand(sandboxLine);
    const result = await runSessionLine(envPrefix() + sandboxLine, current, last, { readBack: !READ_ONLY.has(name) || Boolean(targets.stdout || targets.stderr) });
    current = result.cwd || current;
    if (result.exitCode === 0 && targets.stdout && targets.stdout.target && !targets.stdout.target.endsWith('/') && targets.stdout.target !== '/dev/null' && !/<</.test(source)) {
      const path = posix.resolve(current, targets.stdout.target);
      const back = await runSessionLine("cat '" + path.replace(/'/g, "'\\''") + "'", current, 0, { readBack: false });
      if (back.exitCode !== 0) return { exitCode: 1, output: 'the write to ' + path + ' did not land in the sandbox: ' + back.stderr };
      writeFileSync(path, back.stdout);
    }
    return { exitCode: result.exitCode, output: result.stdout + result.stderr };
  };

  const expandWords = async (rest, last) => {
    if (!needsExpansion(rest)) return rest.split(/\s+/).filter(Boolean);
    const result = await runSessionLine(`printf '%s\\037' ${rest}`, current, last);
    if (result.exitCode !== 0) throw Object.assign(new Error(result.stderr), { exitCode: result.exitCode, stdout: result.stderr });
    return result.stdout.split('\x1f').slice(0, -1);
  };

  const runForeground = async (command) => {
    let last = status;
    let output = '';
    for (const { op, text } of splitSegments(command)) {
      if (op === '&&' && last !== 0) continue;
      if (op === '||' && last === 0) continue;
      const result = await runSegment(text, last);
      last = result.exitCode;
      output += result.output;
    }
    status = last;
    return { ok: last === 0, exitCode: last, signal: null, output };
  };

  const startJob = (line) => {
    jobCount += 1;
    const id = jobCount;
    const job = { id, command: line, state: 'running', exitCode: null, output: '' };
    jobs.set(id, job);
    job.done = runForeground(line).then((result) => {
      job.state = 'done';
      job.exitCode = result.exitCode;
      job.output = result.output;
    }, (error) => {
      job.state = 'done';
      job.exitCode = 1;
      job.output = String(error?.message ?? error);
    });
    return id;
  };

  const builtinsForJobs = {
    jobs: () => [...jobs.values()].map((job) => `[${job.id}] ${job.state === 'running' ? 'Running' : 'Done'}\t${job.command}\n`).join(''),
    wait: async (ids) => {
      const targets = ids.length ? ids.map(Number) : [...jobs.keys()];
      for (const id of targets) await jobs.get(id)?.done;
      let out = '';
      for (const id of targets) {
        const job = jobs.get(id);
        if (!job) continue;
        out += job.output;
        status = job.exitCode;
      }
      return out;
    },
  };

  return {
    async run(command, options = {}) {
      const lines = command.endsWith('\n') ? command.slice(0, -1).split('\n') : command.split('\n');
      if (lines.length === 1) return this.runOne(command, options);
      let whole = true;
      try { parseScript(command, 1); } catch { whole = false; }
      if (whole) return this.runOne(command, { ...options, whole: true });
      let output = '';
      let last = { ok: true, exitCode: 0, signal: null, output: '' };
      for (const line of lines) {
        last = await this.runOne(line, options);
        output += last.output ?? '';
      }
      return { ...last, output };
    },
    async runOne(command, { onOutput, whole = false } = {}) {
      const step = whole ? { status: 'none' } : heredocs.feed(command);
      if (step.status === 'open') return { ok: true, exitCode: 0, signal: null, output: '' };
      let text = command;
      if (step.status === 'complete') {
        text = step.text;
        quotePending = null;
      } else {
        text = quotePending === null ? command : `${quotePending}${command}\n`;
        if (!whole && heredocOpen(text)) {
          quotePending = `${text}\n`;
          return { ok: true, exitCode: 0, signal: null, output: '' };
        }
        quotePending = null;
      }
      const split = backgroundSplit(text);
      running = true;
      cancelled = false;
      abort = new AbortController();
      try {
        if (split.background !== null) {
          const id = startJob(split.background);
          if (split.foreground.trim() === '') return { ok: true, exitCode: 0, signal: null, output: `[${id}] started\n` };
          const foreground = await runForeground(split.foreground);
          return { ...foreground, output: foreground.output + `[${id}] started\n` };
        }
        const words = text.trim().split(/\s+/);
        if (words[0] === 'jobs') return { ok: true, exitCode: 0, signal: null, output: builtinsForJobs.jobs() };
        if (words[0] === 'wait') {
          const output = await builtinsForJobs.wait(words.slice(1));
          return { ok: true, exitCode: status, signal: null, output };
        }
        const result = await runForeground(text);
        return result;
      } finally {
        running = false;
      }
    },
    async cancel() {
      heredocs.reset();
      quotePending = null;
      if (!running) return;
      cancelled = true;
      abort.abort();
    },
    resize({ cols, rows: nextRows }) {
      columns = cols;
      rows = nextRows;
    },
    cwd() {
      return current;
    },
    commands() {
      return [...new Set([...BUILTIN_NAMES, ...(sandboxCommands ?? []), 'jobs', 'wait'])].sort();
    },
  };
};

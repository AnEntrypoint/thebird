import { withDeadline } from './deadline.js';
import { startEdge } from './edge-in-page.js';
import { Buffer } from './shims/buffer.js';

const BUNDLE = new URL('./vendor/npm-cli/bundle.json', import.meta.url).href;
const NPM_CLI = '/workspace/.thebird/runtime/npm/bin/npm-cli.js';
const NPX_CLI = '/workspace/.thebird/runtime/npm/bin/npx-cli.js';
const HOME = '/workspace/.thebird/runtime/home';
const ENV = { HOME, USERPROFILE: HOME, TMPDIR: '/workspace/.thebird/runtime/tmp', PATH: '/workspace/.thebird/runtime/bin:/usr/local/bin:/usr/bin:/bin' };
const SYNC = '/workspace/.thebird/runtime/sync';
const IN = `${SYNC}/in.json`;
const OUT = `${SYNC}/out.json`;
const WRITE_SCRIPT = `${SYNC}/write.js`;
const READ_SCRIPT = `${SYNC}/read.js`;
const BOOT_SCRIPT = '/workspace/.thebird/runtime/bootstrap.js';
const INTERNAL = ['.thebird'];
const SESSION = '/workspace/.thebird/session';

const shellQuote = (value) => `'${String(value).replace(/'/g, `'\\''`)}'`;

const sessionScript = (command, status, cwd) => [
  `mkdir -p ${SESSION}`,
  status === undefined ? ':' : `echo ${status} > ${SESSION}/status`,
  `. ${SESSION}/env 2>/dev/null`,
  `cd ${shellQuote(cwd)} 2>/dev/null || cd /workspace`,
  `(exit "$(cat ${SESSION}/status 2>/dev/null || echo 0)")`,
  command,
  '__thebird_rc=$?',
  `pwd > ${SESSION}/cwd`,
  `export -p > ${SESSION}/env`,
  `echo $__thebird_rc > ${SESSION}/status`,
  'printf "\\x1e%s\\x1e" "$(pwd)" >&2',
  'exit $__thebird_rc',
].join('\n');

const BOOT = [
  "const fs = require('fs');",
  "const path = require('path');",
  "const bundle = JSON.parse(fs.readFileSync('/workspace/.thebird/runtime/npm-cli-bundle.json', 'utf8'));",
  "for (const [rel, data] of Object.entries(bundle.files)) {",
  "  const target = path.join('/workspace/.thebird/runtime/npm', rel);",
  "  fs.mkdirSync(path.dirname(target), { recursive: true });",
  "  fs.writeFileSync(target, Buffer.from(data, 'base64'));",
  "}",
  "fs.mkdirSync('/workspace/.thebird/runtime/home/.npm', { recursive: true });",
  "fs.mkdirSync('/workspace/.thebird/runtime/tmp', { recursive: true });",
  "fs.writeFileSync('/workspace/.thebird/runtime/home/.npmrc', 'registry=https://registry.npmjs.org/\\ncache=/workspace/.thebird/runtime/home/.npm\\n');",
].join('\n');

const WRITE_SOURCE = [
  "const fs = require('fs');",
  "const path = require('path');",
  "const input = JSON.parse(fs.readFileSync('/workspace/.thebird/runtime/sync/in.json', 'utf8'));",
  "for (const [rel, data] of Object.entries(input.files)) {",
  "  if (rel.endsWith('/')) { fs.mkdirSync(path.join(input.root, rel), { recursive: true }); continue; }",
  "  const target = path.join(input.root, rel);",
  "  fs.mkdirSync(path.dirname(target), { recursive: true });",
  "  fs.writeFileSync(target, Buffer.from(data, 'base64'));",
  "}",
  "fs.mkdirSync(input.root, { recursive: true });",
  "const internal = new Set(" + JSON.stringify(INTERNAL) + ");",
  "const wanted = new Set(input.keep ?? Object.keys(input.files));",
  "const removeDeleted = (rel) => { const full = path.join(input.root, rel.endsWith('/') ? rel.slice(0, -1) : rel); if (!fs.existsSync(full)) return; if (rel.endsWith('/')) { try { fs.rmdirSync(full); } catch (error) {} } else fs.unlinkSync(full); };",
  "const keep = (rel) => input.root === '/workspace' && internal.has(rel.split(path.sep)[0]);",
  "const prune = (dir) => {",
  "  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {",
  "    const full = path.join(dir, entry.name);",
  "    if (entry.isDirectory()) prune(full);",
  "    else if (!wanted.has(path.relative(input.root, full)) && !keep(path.relative(input.root, full))) fs.unlinkSync(full);",
  "  }",
  "};",
  "if (input.scoped) (input.deleted ?? []).forEach(removeDeleted); else if (input.deleted) input.deleted.forEach(removeDeleted); else prune(input.root);",
].join('\n');

const READ_SOURCE = [
  "const fs = require('fs');",
  "const path = require('path');",
  "const input = JSON.parse(fs.readFileSync('/workspace/.thebird/runtime/sync/in.json', 'utf8'));",
  "const internal = new Set(" + JSON.stringify(INTERNAL) + ");",
  "const files = {};",
  "const walk = (dir) => {",
  "  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {",
  "    if (skipNames.has(entry.name)) continue;",
  "    const full = path.join(dir, entry.name);",
  "    if (entry.isDirectory()) { files[path.relative(input.root, full) + '/'] = ''; walk(full); }",
  "    else if (entry.isFile()) files[path.relative(input.root, full)] = fs.readFileSync(full).toString('base64');",
  "  }",
  "};",
  "const skipNames = new Set(input.skip ?? []);",
  "const skip = (rel) => input.root === '/workspace' && internal.has(rel.split(path.sep)[0]);",
  "walk(input.root);",
  "for (const rel of Object.keys(files)) if (skip(rel)) delete files[rel];",
  "const changed = {};",
  "for (const [rel, data] of Object.entries(files)) if (!input.known || input.known[rel] !== data) changed[rel] = data;",
  "fs.writeFileSync('/workspace/.thebird/runtime/sync/out.json', JSON.stringify({ files: changed, all: Object.keys(files) }));",
].join('\n');

const DIFF_DIR = '/workspace/.thebird/runtime/bin';

const installDiff = async (status) => {
  const source = await (await fetch(new URL('sandbox-diff.cjs', import.meta.url))).text();
  await status.fs.mkdir(DIFF_DIR, { recursive: true });
  await status.fs.writeText(DIFF_DIR + '/diff.cjs', source);
  await status.fs.writeText(DIFF_DIR + '/diff', '#!/bin/sh\nexec node ' + DIFF_DIR + '/diff.cjs "$@"\n');
  await status.exec('bash', ['-c', 'chmod +x ' + DIFF_DIR + '/diff'], { env: ENV });
};

const ensureNpmOnce = (status) => (npmReady ??= ensureNpm(status).then(() => installDiff(status).catch(() => {})).catch((error) => {
  npmReady = null;
  throw error;
}));

const ensureNpm = async (status) => {
  try {
    await status.fs.readText(NPM_CLI);
    return;
  } catch {
  }
  const response = await fetch(BUNDLE);
  if (!response.ok) throw new Error(`npm CLI bundle answered ${response.status}`);
  await status.fs.writeText('/workspace/.thebird/runtime/npm-cli-bundle.json', await response.text());
  await status.fs.writeText(BOOT_SCRIPT, BOOT);
  const unpacked = await status.run([BOOT_SCRIPT], { env: ENV });
  if (unpacked.exitCode !== 0) throw new Error(`npm CLI did not unpack: ${unpacked.stderr.slice(0, 300)}`);
  await status.fs.readText(NPM_CLI);
};

const commandFor = (name, argv, cli) => {
  if (name === 'node') return argv.map((arg) => (arg === '-v' ? '--version' : arg));
  const flags = ['--no-audit', '--no-fund'].filter((flag) => !argv.includes(flag));
  return [cli, ...argv, ...flags];
};

let syncChain = Promise.resolve();
globalThis.THEBIRD_RESET_SYNC = () => { syncChain = Promise.resolve(); };
let npmReady = null;

const exclusive = (work) => {
  const run = syncChain.then(() => withDeadline(work(), 120000, 'the sandbox sync'));
  syncChain = run.catch(() => {});
  return run;
};

const inflight = new Map();
globalThis.THEBIRD_EDGE_INFLIGHT = inflight;

export const cancelEdgeRun = (id) => {
  const proc = inflight.get(id);
  if (!proc) return;
  inflight.delete(id);
  proc.kill().catch(() => {});
};

export const runNpmOnEdge = async ({ id, name, argv, cwd, files, keep, known, deleted, readBack = true }) => {
  if (cwd !== '/workspace' && !cwd.startsWith('/workspace/')) throw new Error(`${name} runs in /workspace, and ${cwd} is outside it`);
  let mark = performance.now();
  const hop = (hopName) => { const now = performance.now(); (globalThis.THEBIRD_FX_JOURNAL ??= []).push({ type: 'edge.hop', hop: hopName, name, at: Math.round(now), ms: Math.round(now - mark) }); mark = now; };
  hop('call');
  await withDeadline(startEdge(), 600000, 'the edge engine (it is still loading)');
  const status = globalThis.THEBIRD_EDGE;
  hop('edge-ready');
  if (status.state !== 'ready') throw new Error(`${name} needs the edge engine, which is not ready: ${status.error ?? status.state}`);
  if (name === 'npm' || name === 'npx' || argv.some((arg) => /\b(npm|npx)\b/.test(String(arg)))) await ensureNpmOnce(status);
  hop('npm-check');
  const changed = Object.keys(files ?? {}).length > 0 || (deleted ?? []).length > 0;
  const written = !changed ? { exitCode: 0 } : await exclusive(async () => {
    hop('sync-lock');
    await status.fs.mkdir(SYNC, { recursive: true });
    await status.fs.writeText(IN, JSON.stringify({ root: cwd, files, keep, known, deleted }));
    await status.fs.writeText(WRITE_SCRIPT, WRITE_SOURCE);
    await status.fs.writeText(READ_SCRIPT, READ_SOURCE);
    hop('sync-write');
    const ran = await status.run([WRITE_SCRIPT], { env: ENV });
    hop('sync-run');
    return ran;
  });
  if (written.exitCode !== 0) throw new Error(`syncing ${cwd} into the sandbox failed: ${written.stderr.slice(0, 300)}`);
  const cli = name === 'npx' ? NPX_CLI : NPM_CLI;
  const run = name === 'sqlite3' || name === 'bash' ? await status.exec(name, argv, { cwd, env: ENV }).then((result) => { hop('exec'); return result; }) : await status.runWithHttp(commandFor(name, argv, cli), { cwd, env: ENV, onSpawn: (proc) => { if (id !== undefined) inflight.set(id, proc); } });
  inflight.delete(id);
  if (!readBack) return { exitCode: run.exitCode, stdout: run.stdout, stderr: run.stderr, files: {} };
  const out = await exclusive(async () => {
    hop('read-lock');
    const read = await status.run([READ_SCRIPT], { env: ENV });
    hop('read-run');
    if (read.exitCode !== 0) throw new Error(`reading ${cwd} back from the sandbox failed: ${read.stderr.slice(0, 300)}`);
    return JSON.parse(await status.fs.readText(OUT));
  });
  return { exitCode: run.exitCode, stdout: run.stdout, stderr: run.stderr, files: out.files, all: out.all };
};

const readyEngine = async (name) => {
  await withDeadline(startEdge(), 600000, 'the edge engine (it is still loading)');
  const status = globalThis.THEBIRD_EDGE;
  if (status.state !== 'ready') throw new Error(`${name} needs the edge engine, which is not ready: ${status.error ?? status.state}`);
  if (name === 'npm' || name === 'npx') await ensureNpmOnce(status);
  return status;
};

export const SYNC_LIMITS = { maxFiles: 2000, maxBytes: 16 * 1024 * 1024 };

const dirsMade = async (status, dirs, path) => {
  const parent = path.slice(0, path.lastIndexOf('/'));
  if (parent && !dirs.has(parent)) {
    await status.fs.mkdir(parent, { recursive: true });
    dirs.add(parent);
  }
};

export const pushTree = async ({ root, files, deleted = [] }) => {
  const status = await readyEngine('the sandbox sync');
  await exclusive(async () => {
    const dirs = new Set([root]);
    await status.fs.mkdir(root, { recursive: true });
    for (const [rel, data] of Object.entries(files)) {
      const full = `${root}/${rel.replace(/\/$/, '')}`;
      if (rel.endsWith('/')) {
        if (!dirs.has(full)) { await status.fs.mkdir(full, { recursive: true }); dirs.add(full); }
        continue;
      }
      await dirsMade(status, dirs, full);
      await status.fs.writeFile(full, Buffer.from(data, 'base64'));
    }
    for (const rel of deleted) {
      await status.fs.remove(`${root}/${rel.replace(/\/$/, '')}`, { recursive: true }).catch(() => {});
    }
  });
};

export const pullTree = async ({ root, skip = [], known = null }) => {
  const status = await readyEngine('the sandbox sync');
  const skipped = new Set(skip);
  return exclusive(async () => {
    const all = {};
    const changed = {};
    let files = 0;
    let bytes = 0;
    const walk = async (dir) => {
      for (const entry of await status.fs.readDir(dir)) {
        if (skipped.has(entry.name)) continue;
        const full = `${dir}/${entry.name}`;
        const rel = full.slice(root.length + 1);
        if (entry.kind === 'directory') {
          all[`${rel}/`] = '';
          await walk(full);
          continue;
        }
        files += 1;
        bytes += entry.size;
        if (files > SYNC_LIMITS.maxFiles) throw new Error(`workspace sync limit: more than ${SYNC_LIMITS.maxFiles} files under ${root} (${skip.join(', ')} are not synced)`);
        if (bytes > SYNC_LIMITS.maxBytes) throw new Error(`workspace sync limit: more than ${SYNC_LIMITS.maxBytes} bytes under ${root} (${skip.join(', ')} are not synced)`);
        const data = Buffer.from(await status.fs.readFile(full)).toString('base64');
        all[rel] = data;
        if (!known || known[rel] !== data) changed[rel] = data;
      }
    };
    await walk(root);
    return { files: changed, all: Object.keys(all) };
  });
};

export const prewarmEdge = async () => {
  const started = performance.now();
  await withDeadline(startEdge(), 600000, 'the edge engine (it is still loading)');
  const status = globalThis.THEBIRD_EDGE;
  if (status.state !== 'ready') throw new Error(`the edge engine is not ready: ${status.error ?? status.state}`);
  await status.exec('bash', ['-c', ':'], { env: ENV });
  const marks = { started: Math.round(started), bash: Math.round(performance.now() - started) };
  status.prewarm = marks;
  return marks;
};

export const runBashLine = async ({ command, cwd, files, keep, known, deleted, status, readBack }) => {
  const began = performance.now();
  const result = await runNpmOnEdge({ name: 'bash', argv: ['-c', sessionScript(command, status, cwd)], cwd, files, keep, known, deleted, readBack });
  (globalThis.THEBIRD_FX_JOURNAL ??= []).push({ type: 'bash.edge', ms: Math.round(performance.now() - began), exitCode: result.exitCode, command: command.slice(0, 100), timing: result.stats ?? null });
  const marker = result.stderr.match(/\x1e([^\x1e]*)\x1e/);
  return { ...result, stderr: result.stderr.replace(/\x1e[^\x1e]*\x1e/, ''), cwd: marker ? marker[1] : cwd };
};

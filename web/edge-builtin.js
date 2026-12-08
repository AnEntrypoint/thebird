import { Buffer } from './shims/buffer.js';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from './shims/fs.js';
import { requestPage } from './npm-request.js';
import { reconcile, scopedTree, walkTree } from './sync-state.js';
import { pullTree, pushTree } from './npm-edge.js';

const disk = {
  readdir: (dir) => readdirSync(dir, { withFileTypes: true }).map((entry) => ({ name: entry.name, isDirectory: entry.isDirectory() })),
  readBase64: (path) => Buffer.from(readFileSync(path)).toString('base64'),
  write: (path, base64) => writeFileSync(path, Buffer.from(base64, 'base64')),
  mkdir: (path) => mkdirSync(path, { recursive: true }),
  exists: (path) => existsSync(path),
  unlink: (path) => unlinkSync(path),
  removeDirIfEmpty: (path) => {
    try {
      rmdirSync(path);
    } catch {}
  },
};

const syncedRun = new Map();

export const runOnEdge = async (name, argv, cwd, signal) => {
  const known = syncedRun.get(cwd) ?? null;
  const files = walkTree(disk, cwd);
  const changed = known === null ? files : Object.fromEntries(Object.entries(files).filter(([rel, data]) => known[rel] !== data));
  let reply;
  try {
    reply = await requestPage({ name, argv, cwd, files: changed, deleted: Object.keys(known ?? {}).filter((rel) => !(rel in files)), known }, { signal });
  } catch (error) {
    if (error.cancelled) throw Object.assign(new Error('cancelled'), { exitCode: 130, stdout: 'cancelled\n' });
    throw error;
  }
  syncedRun.set(cwd, reconcile(disk, cwd, known ?? files, reply));
  const stdout = reply.stdout.trimEnd();
  if (reply.exitCode !== 0) {
    const text = reply.stderr.trimEnd() || `${name} exited ${reply.exitCode} with no output`;
    throw Object.assign(new Error(text), { exitCode: reply.exitCode, stdout: stdout ? `${stdout}\n${text}\n` : `${text}\n` });
  }
  return stdout;
};

export const npmBuiltin = (argv, cwd, { signal } = {}) => runOnEdge('npm', argv, cwd, signal);

export const npxBuiltin = (argv, cwd, { signal } = {}) => runOnEdge('npx', argv, cwd, signal);

export const nodeBuiltin = (argv, cwd, { signal } = {}) => runOnEdge('node', argv, cwd, signal);

export const sqliteBuiltin = (argv, cwd) => runOnEdge('sqlite3', argv, cwd);

const synced = new Map();
globalThis.THEBIRD_FORGET_SYNCED = () => synced.clear();

let stagedCommands = 0;
export const stageCommand = (text) => {
  const dir = '/workspace/.thebird/session';
  disk.mkdir(dir);
  const path = dir + '/cmd-' + stagedCommands++ + '.sh';
  writeFileSync(path, text + '\n');
  return path;
};

export const runSessionLine = async (command, cwd, status, options = {}) => {
  const known = synced.get(cwd) ?? null;
  const files = walkTree(disk, cwd);
  const changed = known === null ? files : Object.fromEntries(Object.entries(files).filter(([rel, data]) => known[rel] !== data));
  const reply = await requestPage({ name: 'bash-session', argv: [command, status === undefined ? '' : String(status)], cwd, files: changed, deleted: Object.keys(known ?? {}).filter((rel) => !(rel in files)), known, readBack: options.readBack !== false });
  synced.set(cwd, reconcile(disk, cwd, known ?? files, reply));
  return { exitCode: reply.exitCode, stdout: reply.stdout, stderr: reply.stderr, cwd: reply.cwd };
};

const BRIDGE_SKIP = ['node_modules', '.thebird', '.git'];

const applyPull = (root, known, out) => {
  const alive = new Set(out.all);
  for (const rel of Object.keys(known)) {
    if (alive.has(rel) || rel in out.files || rel.endsWith('/')) continue;
    const full = `${root}/${rel}`;
    if (disk.exists(full)) disk.unlink(full);
  }
  for (const [rel, data] of Object.entries(out.files)) {
    const full = `${root}/${rel.replace(/\/$/, '')}`;
    if (rel.endsWith('/')) disk.mkdir(full);
    else {
      disk.mkdir(full.slice(0, full.lastIndexOf('/')));
      disk.write(full, data);
    }
  }
};

export const treeSyncedBridge = (bridge) => ({
  ...bridge,
  run: async (requestText) => {
    const cwd = '/workspace';
    const files = scopedTree(disk, cwd, { skip: BRIDGE_SKIP });
    const dashEntries = (() => { try { return disk.readdir('/workspace/_dashboard').map((e) => e.name); } catch (error) { return 'ERR ' + error.message; } })();
    console.error('[fx stage] sync-push ' + Object.keys(files).length + ' ws=' + JSON.stringify(disk.readdir('/workspace').map((e) => e.name)) + ' dash=' + JSON.stringify(dashEntries) + ' keys=' + JSON.stringify(Object.keys(files).slice(0, 4)));
    await pushTree({ root: cwd, files, deleted: [] });
    try {
      return await bridge.run(requestText);
    } finally {
      const out = await pullTree({ root: cwd, skip: BRIDGE_SKIP, known: files });
      console.error('[fx stage] sync-pull ' + Object.keys(out.files).length + ' ' + JSON.stringify(Object.keys(out.files).slice(0, 6)));
      applyPull(cwd, files, out);
    }
  },
});

export const qjsBuiltin = (argv, cwd) => {
  if (argv.length !== 2 || argv[0] !== '-e') throw new Error('usage: qjs -e <code>');
  return runOnEdge('node', ['-e', `try { const result = eval(${JSON.stringify(argv[1])}); if (result !== undefined) console.log(String(result)); } catch (error) { console.error(String(error.name) + ': ' + String(error.message)); process.exit(1); }`], cwd);
};

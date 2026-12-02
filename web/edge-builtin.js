import { Buffer } from './shims/buffer.js';
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from './shims/fs.js';
import { requestPage } from './npm-request.js';

const walk = (dir, root, out) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      out[`${full.slice(root.length + 1)}/`] = '';
      walk(full, root, out);
    } else out[full.slice(root.length + 1)] = Buffer.from(readFileSync(full)).toString('base64');
  }
  return out;
};

const apply = (root, before, after) => {
  for (const [rel, data] of Object.entries(after)) {
    if (before[rel] === data) continue;
    const full = `${root}/${rel}`;
    if (rel.endsWith('/')) {
      mkdirSync(full, { recursive: true });
      continue;
    }
    mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true });
    writeFileSync(full, Buffer.from(data, 'base64'));
  }
  for (const rel of Object.keys(before)) if (!(rel in after)) unlinkSync(`${root}/${rel}`);
};

export const runOnEdge = async (name, argv, cwd) => {
  const files = walk(cwd, cwd, {});
  const reply = await requestPage({ name, argv, cwd, files });
  apply(cwd, files, reply.files);
  const stdout = reply.stdout.trimEnd();
  if (reply.exitCode !== 0) {
    const text = reply.stderr.trimEnd() || `${name} exited ${reply.exitCode} with no output`;
    throw Object.assign(new Error(text), { exitCode: reply.exitCode, stdout: stdout ? `${stdout}\n${text}\n` : `${text}\n` });
  }
  return stdout;
};

export const npmBuiltin = (argv, cwd) => runOnEdge('npm', argv, cwd);

export const npxBuiltin = (argv, cwd) => runOnEdge('npx', argv, cwd);

export const nodeBuiltin = (argv, cwd) => runOnEdge('node', argv, cwd);

export const sqliteBuiltin = (argv, cwd) => runOnEdge('sqlite3', argv, cwd);

export const runSessionLine = async (command, cwd, status) => {
  const files = walk(cwd, cwd, {});
  const reply = await requestPage({ name: 'bash-session', argv: [command, status === undefined ? '' : String(status)], cwd, files });
  apply(cwd, files, reply.files);
  return { exitCode: reply.exitCode, stdout: reply.stdout, stderr: reply.stderr, cwd: reply.cwd };
};

export const qjsBuiltin = (argv, cwd) => {
  if (argv.length !== 2 || argv[0] !== '-e') throw new Error('usage: qjs -e <code>');
  return runOnEdge('node', ['-e', `try { const result = eval(${JSON.stringify(argv[1])}); if (result !== undefined) console.log(String(result)); } catch (error) { console.error(String(error.name) + ': ' + String(error.message)); process.exit(1); }`], cwd);
};

import * as fs from './shims/fs.js';
import { hasServer, requestServer } from './http-mailbox.js';
import { posix } from './shims/path.js';
import { runOnEdge } from './edge-builtin.js';

const CORS_NOTE = 'the in-page shell reaches hosts that send CORS headers to this page, and localhost ports through the /__thebird/port/ proxy of this page';
const MARKER = '@@thebird-fetch ';

const SEND_GET = 'the page shell sends GET only; read the body with curl -s <url> or wget -qO- <url>';
const NO_EXTRAS = 'the page shell sends no headers or body; use fetch in a node -e script for other requests';
const BODY_ONLY = 'the page shell prints the body only; check the result with curl -sf <url>';
const ADVICE = {
  I: SEND_GET,
  head: SEND_GET,
  X: NO_EXTRAS,
  request: NO_EXTRAS,
  H: NO_EXTRAS,
  header: NO_EXTRAS,
  d: NO_EXTRAS,
  data: NO_EXTRAS,
  'data-raw': NO_EXTRAS,
  F: NO_EXTRAS,
  form: NO_EXTRAS,
  u: NO_EXTRAS,
  user: NO_EXTRAS,
  v: BODY_ONLY,
  verbose: BODY_ONLY,
  i: BODY_ONLY,
  include: BODY_ONLY,
  w: BODY_ONLY,
  'write-out': BODY_ONLY,
  r: 'recursive download is not supported; fetch each URL with wget -O <file> <url>',
  recursive: 'recursive download is not supported; fetch each URL with wget -O <file> <url>',
  c: 'resume is not supported; fetch the whole file with wget -O <file> <url>',
  continue: 'resume is not supported; fetch the whole file with wget -O <file> <url>',
};

const SPEC = {
  curl: {
    usage: 'curl [-sSfLkO] [-o file|-] <http(s) URL>',
    shortFlags: { s: 'silent', S: 'showError', f: 'fail', L: 'location', k: 'insecure', O: 'remoteName' },
    shortValues: { o: 'output' },
    longFlags: { '--silent': 'silent', '--show-error': 'showError', '--fail': 'fail', '--location': 'location', '--insecure': 'insecure', '--compressed': 'compressed', '--remote-name': 'remoteName' },
    longValues: { '--output': 'output' },
  },
  wget: {
    usage: 'wget [-q] [-O file|-] <http(s) URL>',
    shortFlags: { q: 'quiet' },
    shortValues: { O: 'output' },
    longFlags: { '--quiet': 'quiet', '--no-verbose': 'quiet' },
    longValues: { '--output-document': 'output' },
  },
};

export function parseFetchArgs(name, argv) {
  const spec = SPEC[name];
  const opts = {};
  const refuse = (flag) => {
    const advice = ADVICE[flag.replace(/^-+/, '')] ?? `not supported in the in-page shell; usage: ${spec.usage}`;
    throw new Error(`${flag}: ${advice}`);
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (/^https?:\/\//.test(arg)) {
      if (opts.url) throw new Error('one URL per call');
      opts.url = arg;
    } else if (arg.startsWith('--')) {
      const equals = arg.indexOf('=');
      const long = equals === -1 ? arg : arg.slice(0, equals);
      if (Object.hasOwn(spec.longFlags, long)) opts[spec.longFlags[long]] = true;
      else if (Object.hasOwn(spec.longValues, long)) {
        const value = equals === -1 ? argv[++i] : arg.slice(equals + 1);
        if (value === undefined) throw new Error(`${long} needs a value`);
        opts[spec.longValues[long]] = value;
      } else refuse(long);
    } else if (arg.length > 1 && arg.startsWith('-')) {
      for (let j = 1; j < arg.length; j++) {
        const letter = arg[j];
        if (Object.hasOwn(spec.shortFlags, letter)) opts[spec.shortFlags[letter]] = true;
        else if (Object.hasOwn(spec.shortValues, letter)) {
          const value = j + 1 < arg.length ? arg.slice(j + 1) : argv[++i];
          if (value === undefined) throw new Error(`-${letter} needs a value`);
          opts[spec.shortValues[letter]] = value;
          break;
        } else refuse(`-${letter}`);
      }
    } else throw new Error(`${arg}: unexpected argument; usage: ${spec.usage}`);
  }
  if (!opts.url) throw new Error(`usage: ${spec.usage}`);
  const remoteName = posix.basename(new URL(opts.url).pathname) || 'index.html';
  if (name === 'wget') return { url: opts.url, output: opts.output ?? remoteName, fail: true };
  return { url: opts.url, output: opts.output ?? (opts.remoteName ? remoteName : undefined), fail: opts.fail === true };
}

const scriptFor = (opts, name) => {
  const writes = opts.output === '/dev/null' ? '' : opts.output && opts.output !== '-' ? `require('fs').writeFileSync(${JSON.stringify(opts.output)}, body);` : 'process.stdout.write(body);';
  const failOnHttp = opts.fail ? `if (res.statusCode >= 400) { process.stderr.write(${JSON.stringify(name)} + ': HTTP ' + res.statusCode + '\\n'); process.exit(22); }` : '';
  return `const url = new URL(${JSON.stringify(opts.url)});
const mod = url.protocol === 'https:' ? require('https') : require('http');
const req = mod.request(url, { method: 'GET' }, (res) => {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
  res.on('end', () => {
    const body = Buffer.concat(chunks);
    ${writes}
    ${failOnHttp}
  });
});
req.on('error', (error) => { process.stderr.write('could not fetch from ' + url.host + ': ' + ${JSON.stringify(CORS_NOTE)} + ' (' + error.message + ')\\n'); process.exit(6); });
req.end();`;
};

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

const failure = (message, exitCode = 1) => Object.assign(new Error(message), { exitCode, stdout: `${message}\n` });

const httpFailure = (name, status, host) => (name === 'wget'
  ? failure(`ERROR ${status}: server returned an error response from ${host}`, 8)
  : failure(`HTTP ${status} from ${host}`, 22));

export async function curlBuiltin(name, argv, cwd, signal) {
  const opts = parseFetchArgs(name, argv);
  const target = new URL(opts.url);
  if (LOCAL_HOSTS.has(target.hostname) && target.port !== '' && hasServer(Number(target.port))) {
    const answer = await requestServer(Number(target.port), { method: 'GET', path: target.pathname + target.search });
    const bytes = new TextEncoder().encode(answer.body);
    if (opts.output === undefined || opts.output === '-') return new TextDecoder().decode(bytes);
    if (opts.output === '/dev/null') return '';
    fs.writeFileSync(posix.resolve(cwd, opts.output), bytes);
    return '';
  }
  return runOnEdge('node', ['-e', scriptFor(opts, name)], cwd);
}

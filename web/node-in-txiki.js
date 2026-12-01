import { runTjs, TJS_CANCELLED, TJS_TIMED_OUT } from './txiki-in-page.js';
import * as fs from './shims/fs.js';
import { createHost } from './fx-host-core.js';
import { hostImports, MIRROR_ROOT, mirrorRelativeImports } from './host-imports.js';
import { dirname, resolve } from './shims/path.js';

const USAGE = 'usage: node <script> [args] | node -e <code> | node -v';

function installNodeGlobals(cwd, argv, tjsPath) {
  const absolute = (path) => (path.startsWith('/') ? path : `${cwd}/${path}`);
  const enoent = (path) => Object.assign(new Error(`ENOENT: no such file or directory, open '${path}'`), { code: 'ENOENT' });
  const fsModule = {
    readFileSync(path, options) {
      const bytes = __thebirdFs.readFile(absolute(path));
      if (bytes === undefined) throw enoent(path);
      const encoding = typeof options === 'string' ? options : options?.encoding;
      return encoding ? new TextDecoder().decode(bytes) : Object.assign(new Uint8Array(bytes), { toString: () => new TextDecoder().decode(bytes) });
    },
    writeFileSync(path, data) {
      const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
      if (!__thebirdFs.writeFile(absolute(path), bytes.buffer)) throw Object.assign(new Error(`EIO: i/o error, open '${path}'`), { code: 'EIO' });
    },
    existsSync: (path) => __thebirdFs.stat(absolute(path)) != null,
    readdirSync(path) {
      const names = __thebirdFs.readdir(absolute(path));
      if (names === undefined) throw enoent(path);
      return names;
    },
    mkdirSync(path, options) {
      const target = absolute(path);
      if (options?.recursive) {
        let built = '';
        for (const part of target.split('/').filter(Boolean)) {
          built += '/' + part;
          if (__thebirdFs.stat(built) == null) __thebirdFs.mkdir(built);
        }
        return;
      }
      if (!__thebirdFs.mkdir(target)) throw Object.assign(new Error(`EEXIST: file already exists, mkdir '${path}'`), { code: 'EEXIST' });
    },
  };
  const httpModule = (() => {
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    class Request {
      constructor(record) {
        this.method = record.method;
        this.url = record.url;
        this.headers = record.headers ?? {};
        this.body = record.body ?? '';
        this.listeners = {};
      }
      on(event, listener) {
        (this.listeners[event] ??= []).push(listener);
        return this;
      }
      deliver() {
        for (const listener of this.listeners.data ?? []) listener(this.body);
        for (const listener of this.listeners.end ?? []) listener();
      }
    }
    class Response {
      constructor(finish) {
        this.statusCode = 200;
        this.headers = {};
        this.chunks = [];
        this.finished = false;
        this.finish = finish;
      }
      setHeader(name, value) {
        this.headers[String(name).toLowerCase()] = String(value);
      }
      getHeader(name) {
        return this.headers[String(name).toLowerCase()];
      }
      writeHead(status, headers = {}) {
        this.statusCode = status;
        for (const [name, value] of Object.entries(headers)) this.setHeader(name, value);
        return this;
      }
      write(chunk) {
        this.chunks.push(String(chunk));
        return true;
      }
      end(chunk) {
        if (chunk !== undefined) this.chunks.push(String(chunk));
        if (!this.finished) {
          this.finished = true;
          this.finish({ status: this.statusCode, headers: this.headers, body: this.chunks.join('') });
        }
        return this;
      }
    }
    function serve(root, name) {
      const id = name.replace(/\.json$/, '');
      let record;
      try {
        record = JSON.parse(fsModule.readFileSync(root + '/in/' + name, 'utf8'));
      } catch {
        return;
      }
      const respond = (answer) => fsModule.writeFileSync(root + '/out/' + id + '.json', JSON.stringify(answer));
      const request = new Request(record);
      const response = new Response(respond);
      try {
        const handler = this.handler;
        handler(request, response);
        request.deliver();
      } catch (error) {
        response.statusCode = 500;
        response.end(String(error?.message ?? error));
      }
    }
    const createServer = (handler) => {
      const server = {
        handler,
        port: undefined,
        timer: null,
        listen(port, ...rest) {
          const callback = rest.find((value) => typeof value === 'function');
          server.port = Number(port);
          const root = '/.thebird/http/' + server.port;
          fsModule.mkdirSync(root + '/in', { recursive: true });
          fsModule.mkdirSync(root + '/out', { recursive: true });
          const seen = new Set();
          const poll = async () => {
            for (const name of fsModule.readdirSync(root + '/in')) {
              if (seen.has(name) || !name.endsWith('.json')) continue;
              seen.add(name);
              serve.call(server, root, name);
            }
            server.timer = setTimeout(poll, 25);
          };
          poll();
          if (callback) setTimeout(callback, 0);
          return server;
        },
        close(callback) {
          clearTimeout(server.timer);
          if (callback) setTimeout(callback, 0);
          return server;
        },
        address() {
          return { address: '127.0.0.1', family: 'IPv4', port: server.port };
        },
      };
      return server;
    };
    return { createServer, STATUS_CODES: { 200: 'OK', 404: 'Not Found', 500: 'Internal Server Error' }, pause };
  })();
  globalThis.process = {
    argv,
    env: {},
    platform: 'linux',
    version: 'v' + tjs.version,
    versions: { txiki: tjs.version },
    cwd: () => cwd,
    exit: (code = 0) => tjs.exit(code),
  };
  const wait = (ms, value) => new Promise((resolve) => setTimeout(resolve, ms, value));
  const host = createHost({
    host: 'thebird',
    modules: { fs: fsModule, http: httpModule, url: { URL, URLSearchParams }, path: tjsPath, 'timers/promises': { setTimeout: wait, scheduler: { wait } } },
    tools: {
      read_file: ({ path }) => fsModule.readFileSync(path, 'utf8'),
      write_file: ({ path, content }) => {
        fsModule.writeFileSync(path, content);
        return 'wrote ' + path;
      },
    },
  });
  globalThis.require = (name) => {
    const key = name.replace(/^(node:|fx:host\/)/, '');
    if (name === 'fx:host') return host;
    if (key in host.modules) return host.modules[key];
    throw Object.assign(new Error(`Cannot find module '${name}'`), { code: 'MODULE_NOT_FOUND' });
  };
}

export async function nodeBuiltin(argv, dir, options) {
  let source;
  let name = '<tjs -e>';
  let scriptArgv = ['node'];
  let file;
  if (argv.length === 2 && argv[0] === '-e') source = argv[1];
  else if (argv.length === 1 && (argv[0] === '-v' || argv[0] === '--version')) source = 'console.log(process.version);';
  else if (argv.length >= 1 && !argv[0].startsWith('-')) {
    const path = resolve(dir, argv[0]);
    try {
      source = mirrorRelativeImports(fs.readFileSync(path, 'utf8'), dirname(path), fs);
    } catch {
      throw new Error(`Cannot find module '${path}'`);
    }
    scriptArgv = ['node', path, ...argv.slice(1)];
    name = path;
    file = path;
  } else throw new Error(USAGE);
  const prelude = `import tjsPath from 'tjs:path';\nconst createHost = ${createHost.toString()};\n(${installNodeGlobals.toString()})(${JSON.stringify(dir)}, ${JSON.stringify(scriptArgv)}, tjsPath);\n`;
  let code = prelude + hostImports(source);
  if (file !== undefined) {
    fs.mkdirSync(MIRROR_ROOT, { recursive: true });
    fs.writeFileSync(MIRROR_ROOT + '/prelude.mjs', prelude);
    code = 'import ' + JSON.stringify(MIRROR_ROOT + '/prelude.mjs') + ';\n' + hostImports(source);
  }
  const { output, status } = await runTjs(code, dir, { ...options, name });
  if (status === TJS_CANCELLED) throw new Error('cancelled');
  if (status === TJS_TIMED_OUT) throw new Error('timeout: command timed out');
  if (status !== 0) throw Object.assign(new Error(`node exited with status ${status}`), { exitCode: status, stdout: output.trimEnd() });
  return output.trimEnd();
}

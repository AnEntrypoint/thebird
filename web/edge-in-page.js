import init, { decompress } from './vendor/brotli/brotli_dec_wasm.js';
import { createEdgeBridge } from './fx-edge-bridge.js';
import { SHIM_PATH, SHIM_SOURCE, handleHttpRequest } from './edge-http-shim.js';
import { loadRegistryFixtures, answerRegistryFromFixtures } from './edge-registry.js';
import { endpoint } from './thebird-base.js';
import { openDecodedCache, readDecoded, writeDecoded, digestHex } from './edge-cache.js';

const BASE = new URL('./vendor/edge/', import.meta.url);
const nativeFetch = globalThis.fetch.bind(globalThis);
const BASH_WEBC_SHA256 = '059606d132e2e6bc1afe3b432ee64dcb1b1b059815c8bb213cf3b24798ef21e1';

const loadRegistryFixturesCached = async (cache) => {
  const manifestText = await (await nativeFetch(new URL('./edge-registry/manifest.json', import.meta.url), { cache: 'no-cache' })).text();
  const key = `fixtures:${await digestHex(new TextEncoder().encode(manifestText))}`;
  const warm = await readDecoded(cache, key, await digestHex(new TextEncoder().encode(manifestText)));
  if (warm) return JSON.parse(new TextDecoder().decode(warm));
  const fixtures = await loadRegistryFixtures();
  await writeDecoded(cache, key, new TextEncoder().encode(JSON.stringify(fixtures)));
  return fixtures;
};

const withDeadline = (promise, ms, message) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms))]);

const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

const readAll = async (response, expected) => {
  const whole = new Uint8Array(await response.arrayBuffer());
  if (whole.length !== expected) throw new Error(`edge engine arrived as ${whole.length} bytes, expected ${expected}`);
  return whole;
};

const MANIFEST_KEY = 'thebird.edge.manifest';

const readStoredManifest = () => {
  try {
    return globalThis.localStorage?.getItem(MANIFEST_KEY) ?? null;
  } catch {
    return null;
  }
};

const fetchManifest = async (url) => {
  const response = await nativeFetch(url, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`edge manifest answered ${response.status}`);
  const text = await response.text();
  try {
    globalThis.localStorage?.setItem(MANIFEST_KEY, text);
  } catch {}
  return JSON.parse(text);
};

const wispUrl = () => endpoint('wisp').replace(/^http/, 'ws');

const collect = async (stream) => {
  let text = '';
  for await (const line of stream.lines()) text += `${line}\n`;
  return text;
};

const status = { state: 'idle', marks: {}, bytes: {}, requests: 0 };

const mark = (name) => {
  status.marks[name] = Math.round(performance.now());
};

const publish = (state) => {
  status.state = state;
  if (globalThis.document?.body) document.body.dataset.edge = state;
};

const load = async () => {
  publish('loading');
  mark('start');
  mark('loadEntered');
  const manifestUrl = new URL('manifest.json', BASE);
  const storedText = readStoredManifest();
  mark('manifestRead');
  status.bytes.manifestText = storedText ? storedText.length : 0;
  const manifest = storedText ? JSON.parse(storedText) : await fetchManifest(manifestUrl);
  mark('manifestParsed');
  if (storedText) fetchManifest(manifestUrl).catch(() => {});
  mark('manifest');
  status.manifest = { engine: manifest.engine, package: manifest.package, sharedPin: manifest.sharedPin };
  const engineUrl = new URL(manifest.engine.file, BASE);
  const engineCache = globalThis.caches ? await caches.open('thebird-edge-engine') : null;
  const cachedEngine = engineCache ? await engineCache.match(engineUrl.href) : undefined;
  mark('engineCached');
  const response = cachedEngine ?? await nativeFetch(engineUrl);
  if (!response.ok) throw new Error(`edge engine answered ${response.status}`);
  if (engineCache && !cachedEngine) await engineCache.put(engineUrl.href, response.clone());
  status.cached = Boolean(cachedEngine);
  status.requests += 1;
  const decodedCache = await openDecodedCache();
  const compressed = await readAll(response, manifest.engine.bytes);
  mark('engineRead');
  status.bytes.compressed = manifest.engine.bytes;
  status.bytes.transfer = performance.getEntriesByName(engineUrl.href)[0]?.transferSize ?? null;
  mark('fetched');
  let brotliReady = false;
  const ensureBrotli = async () => {
    if (brotliReady) return;
    await init({ module_or_path: new URL('./vendor/brotli/brotli_dec_wasm_bg.wasm', import.meta.url) });
    brotliReady = true;
  };
  await ensureBrotli();
  const webc = decompress(compressed);
  status.bytes.webc = webc.length;
  mark('decoded');
  if (hex(await crypto.subtle.digest('SHA-256', webc)) !== manifest.webc.sha256) throw new Error('edge engine does not match its pinned digest');
  mark('verified');
  const dependencies = [];
  for (const entry of manifest.packages ?? []) {
    const packageKey = `decoded:${entry.webcSha256}`;
    const warmPackage = await readDecoded(decodedCache, packageKey, entry.webcSha256);
    if (warmPackage) {
      dependencies.push(warmPackage);
      continue;
    }
    const url = new URL(entry.file, BASE);
    const cachedPackage = engineCache ? await engineCache.match(url.href) : undefined;
    const packageResponse = cachedPackage ?? await nativeFetch(url);
    if (!packageResponse.ok) throw new Error(`edge package ${entry.file} answered ${packageResponse.status}`);
    if (engineCache && !cachedPackage) await engineCache.put(url.href, packageResponse.clone());
    await ensureBrotli();
    const webcPackage = decompress(await readAll(packageResponse, entry.bytes));
    if (webcPackage.length !== entry.webcBytes || hex(await crypto.subtle.digest('SHA-256', webcPackage)) !== entry.webcSha256) throw new Error(`edge package ${entry.file} does not match its pinned digest`);
    await writeDecoded(decodedCache, packageKey, webcPackage);
    dependencies.push(webcPackage);
  }
  mark('packages');
  const fixtureSet = await loadRegistryFixturesCached(decodedCache);
  answerRegistryFromFixtures(fixtureSet, Object.fromEntries((manifest.packages ?? []).map((entry, index) => [entry.webcSha256, dependencies[index]])));
  mark('registry');
  const sdk = await import(new URL(`${manifest.sdk.dir}/dist/index.js`, BASE).href);
  mark('sdk');
  const wasmer = new sdk.Wasmer();
  const pageNetwork = typeof globalThis.window === 'undefined' ? { mode: 'disabled' } : { mode: 'wisp', url: wispUrl() };
  const createSandbox = () => withDeadline(wasmer.sandboxes.create({ packages: [webc, ...dependencies], network: pageNetwork }), 120000, 'edge sandbox did not start within 120 s');
  let sandbox = await createSandbox();
  status.resetSandbox = async () => {
    sandbox = await createSandbox();
    status.fs = sandbox.fs;
    globalThis.THEBIRD_FORGET_SYNCED?.();
    globalThis.THEBIRD_RESET_SYNC?.();
    (globalThis.THEBIRD_FX_JOURNAL ??= []).push({ type: 'edge.reset', at: Math.round(performance.now()) });
    return true;
  };
  mark('ready');
  status.fs = sandbox.fs;
  status.wasmer = wasmer;
  status.instanceId = globalThis.crypto?.randomUUID?.() ?? String(Date.now());
  status.sandboxCreates = (status.sandboxCreates ?? 0) + 1;
  status.webc = webc;
  status.spawn = (argv, options = {}) => {
    const { stdin = 'closed', ...rest } = options;
    return sandbox.command('node', argv, rest).spawn({ stdin, stdout: 'pipe', stderr: 'pipe' });
  };
  status.run = async (args, options = {}) => {
    const proc = await status.spawn(args, options);
    const [stdout, stderr, finished] = await Promise.all([collect(proc.stdout), collect(proc.stderr), proc.wait({ check: false })]);
    return { exitCode: finished.exitCode, stdout, stderr };
  };
  let bashPackage = null;
  const selectorFor = async (command) => {
    if (command !== 'bash') return command;
    if (!bashPackage) {
      const index = (manifest.packages ?? []).findIndex((entry) => entry.webcSha256 === BASH_WEBC_SHA256);
      const loadBegan = performance.now();
      bashPackage = wasmer.packages.load(dependencies[index]).then((loaded) => { (globalThis.THEBIRD_FX_JOURNAL ??= []).push({ type: 'edge.hop', hop: 'bash-package-load', at: Math.round(performance.now()), ms: Math.round(performance.now() - loadBegan), bytes: dependencies[index]?.length ?? null }); return loaded; });
    }
    const pkg = await bashPackage;
    const commandBegan = performance.now();
    const selected = pkg.command('bash');
    (globalThis.THEBIRD_FX_JOURNAL ??= []).push({ type: 'edge.hop', hop: 'bash-command-select', at: Math.round(performance.now()), ms: Math.round(performance.now() - commandBegan) });
    return selected;
  };
  const liveProcs = new Set();
  globalThis.THEBIRD_KILL_LIVE = () => { for (const live of liveProcs) live.kill().catch(() => {}); liveProcs.clear(); };
  status.exec = async (command, args, options = {}) => {
    const selectorBegan = performance.now();
    const selector = await selectorFor(command);
    (globalThis.THEBIRD_FX_JOURNAL ??= []).push({ type: 'edge.hop', hop: 'selector', at: Math.round(performance.now()), ms: Math.round(performance.now() - selectorBegan) });
    const spawnBegan = performance.now();
    const proc = await sandbox.command(selector, args, options).spawn({ stdin: 'closed', stdout: 'pipe', stderr: 'pipe' });
    liveProcs.add(proc);
    (globalThis.THEBIRD_FX_JOURNAL ??= []).push({ type: 'edge.hop', hop: 'spawn', at: Math.round(performance.now()), ms: Math.round(performance.now() - spawnBegan) });
    const [stdout, stderr, finished] = await Promise.all([collect(proc.stdout), collect(proc.stderr), proc.wait({ check: false })]);
    liveProcs.delete(proc);
    return { exitCode: finished.exitCode, stdout, stderr };
  };
  status.runWithHttp = async (args, { onSpawn, ...options } = {}) => {
    await status.fs.writeText(SHIM_PATH, SHIM_SOURCE);
    const proc = await sandbox.command('node', ['--require', SHIM_PATH, ...args], options).spawn({ stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' });
    onSpawn?.(proc);
    const stats = { requests: 0, bytes: 0, bridgeMs: 0, inFlight: 0, maxInFlight: 0 };
    const serve = async () => {
      let stdout = '';
      const replies = [];
      const answer = (request) => {
        stats.requests += 1;
        stats.inFlight += 1;
        stats.maxInFlight = Math.max(stats.maxInFlight, stats.inFlight);
        const began = performance.now();
        replies.push(handleHttpRequest(request).then(async (reply) => {
          stats.bridgeMs += performance.now() - began;
          stats.inFlight -= 1;
          stats.bytes += reply.body?.length ?? 0;
          for (const key of ['fetchMs', 'readMs', 'encodeMs']) stats[key] = (stats[key] ?? 0) + (reply.timing?.[key] ?? 0);
          const wrote = performance.now();
          await proc.stdin.write(JSON.stringify(reply) + '\n').catch(() => {});
          stats.stdinMs = (stats.stdinMs ?? 0) + performance.now() - wrote;
        }));
      };
      for await (const line of proc.stdout.lines()) {
        if (line.startsWith('HTTPREQ ')) answer(JSON.parse(line.slice(8)));
        else stdout += line + '\n';
      }
      await Promise.all(replies);
      return stdout;
    };
    const [stdout, stderr, finished] = await Promise.all([serve(), collect(proc.stderr), proc.wait({ check: false })]);
    return { exitCode: finished.exitCode, stdout, stderr, stats: Object.assign({ bridgeMs: Math.round(stats.bridgeMs) }, stats, { bridgeMs: Math.round(stats.bridgeMs) }) };
  };
  publish('ready');
};

let started = null;

export function startEdge() {
  started ??= load().catch((error) => {
    status.error = String(error?.message ?? error);
    status.errorStack = String(error?.stack ?? '').slice(0, 900);
    publish('failed');
  });
  status.ready = started;
  return started;
}

const engine = {
  enabled: () => globalThis.crossOriginIsolated === true,
  ready: async () => {
    await startEdge();
    if (status.state !== 'ready') throw new Error(status.error ?? 'the edge engine is not ready');
  },
  get fs() {
    return status.fs;
  },
  spawn: (argv, options) => status.spawn(argv, options),
};

const bridge = createEdgeBridge(engine);
const runBridged = bridge.run;
bridge.run = async (requestText) => {
  try {
    return await runBridged(requestText);
  } catch (error) {
    const detail = {
      message: String(error?.message ?? error),
      stack: String(error?.stack ?? '').split('\n').slice(0, 4).join(' | '),
      crossOriginIsolated: globalThis.crossOriginIsolated === true,
      sharedArrayBuffer: typeof SharedArrayBuffer,
      engineState: status.state,
      engineError: status.error ?? null,
    };
    globalThis.THEBIRD_EDGE_RUN_FAILURE = detail;
    console.error('[edge run failure]', JSON.stringify(detail));
    throw error;
  }
};
export const edgeBridge = bridge;

globalThis.THEBIRD_EDGE = status;

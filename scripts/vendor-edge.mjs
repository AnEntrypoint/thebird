import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pin = JSON.parse(readFileSync(join(root, 'scripts', 'edge-pin.json'), 'utf8'));
const out = join(root, 'web', 'vendor', 'edge');
const cache = join(tmpdir(), 'thebird-edge-cache');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sdkDir = `sdk-${pin.sdk.sha256.slice(0, 12)}`;
const wispDir = 'wisp-js';
const wispFile = join(wispDir, 'client.mjs');

const readManifest = () => {
  try {
    return JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
  } catch {
    return null;
  }
};

const fileMatches = (path, bytes, digest) => existsSync(path) && statSync(path).size === bytes && sha256(readFileSync(path)) === digest;

const pack = (name, version, digest) => {
  const scratch = mkdtempSync(join(tmpdir(), 'thebird-edge-pack-'));
  const result = spawnSync('npm', ['pack', `${name}@${version}`, '--silent', '--pack-destination', scratch], { encoding: 'utf8' });
  const tarball = join(scratch, result.stdout.trim());
  if (result.status !== 0 || sha256(readFileSync(tarball)) !== digest) {
    rmSync(scratch, { recursive: true, force: true });
    throw new Error(`${name}@${version} tarball is not the pinned ${digest}`);
  }
  spawnSync('tar', ['xzf', tarball, '-C', scratch]);
  return { scratch, root: join(scratch, 'package') };
};

const vendorSdk = () => {
  const { scratch, root: unpacked } = pack(pin.sdk.name, pin.sdk.version, pin.sdk.sha256);
  try {
    for (const folder of ['dist', 'pkg']) cpSync(join(unpacked, folder), join(out, sdkDir, folder), { recursive: true });
    cpSync(join(unpacked, 'LICENSE'), join(out, sdkDir, 'LICENSE'));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
};

const vendorWispClient = () => {
  const wisp = pin.wispClient;
  const { scratch, root: unpacked } = pack(wisp.name, wisp.version, wisp.tarballSha256);
  try {
    const bytes = readFileSync(join(unpacked, wisp.file));
    if (sha256(bytes) !== wisp.sha256) throw new Error(`${wisp.name} client is not the pinned ${wisp.sha256}`);
    mkdirSync(join(out, wispDir), { recursive: true });
    writeFileSync(join(out, wispFile), bytes);
    cpSync(join(unpacked, 'LICENSE'), join(out, wispDir, 'LICENSE'));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
};

const fetchPackage = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`engine package download answered ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
};

const download = async () => {
  mkdirSync(cache, { recursive: true });
  const file = join(cache, `${pin.package.sha256}.webc`);
  if (fileMatches(file, pin.package.bytes, pin.package.sha256)) return readFileSync(file);
  const bytes = /^https?:/.test(pin.package.url) ? await fetchPackage(pin.package.url) : readFileSync(join(root, 'web', pin.package.url));
  if (bytes.length !== pin.package.bytes || sha256(bytes) !== pin.package.sha256) throw new Error(`engine package is not the pinned ${pin.package.sha256}`);
  writeFileSync(file, bytes);
  return bytes;
};

const engineIsCurrent = (manifest) => manifest?.webc?.sha256 === pin.package.sha256
  && manifest.engine?.brotli?.quality === pin.brotli.quality
  && manifest.engine?.brotli?.window === pin.brotli.window
  && fileMatches(join(out, manifest.engine.file), manifest.engine.bytes, manifest.engine.sha256);

const sdkIsCurrent = () => existsSync(join(out, sdkDir, 'dist', 'index.js')) && existsSync(join(out, sdkDir, 'pkg'));

const vendorEngine = async () => {
  const webc = await download();
  const compressed = brotliCompressSync(webc, { params: { [constants.BROTLI_PARAM_QUALITY]: pin.brotli.quality, [constants.BROTLI_PARAM_LGWIN]: pin.brotli.window, [constants.BROTLI_PARAM_SIZE_HINT]: webc.length } });
  const digest = sha256(compressed);
  const file = `engine.${digest.slice(0, 12)}.webc.br`;
  writeFileSync(join(out, file), compressed);
  return { file, bytes: compressed.length, sha256: digest, brotli: pin.brotli, webcBytes: webc.length };
};

const packagesAreCurrent = (manifest) => Array.isArray(manifest?.packages)
  && pin.dependencies.every((dep) => manifest.packages.some((entry) => entry.webcSha256 === dep.sha256 && entry.brotli?.quality === pin.brotli.quality && fileMatches(join(out, entry.file), entry.bytes, entry.sha256)));

const vendorDependency = async (dep) => {
  mkdirSync(cache, { recursive: true });
  const file = join(cache, `${dep.sha256}.webc`);
  let webc;
  if (fileMatches(file, dep.bytes, dep.sha256)) {
    webc = readFileSync(file);
  } else {
    const res = await fetch(dep.url);
    if (!res.ok) throw new Error(`${dep.name} download answered ${res.status}`);
    webc = Buffer.from(await res.arrayBuffer());
    if (webc.length !== dep.bytes || sha256(webc) !== dep.sha256) throw new Error(`${dep.name} is not the pinned ${dep.sha256}`);
    writeFileSync(file, webc);
  }
  const compressed = brotliCompressSync(webc, { params: { [constants.BROTLI_PARAM_QUALITY]: pin.brotli.quality, [constants.BROTLI_PARAM_LGWIN]: pin.brotli.window } });
  const file2 = `package.${dep.sha256.slice(0, 12)}.webc.br`;
  writeFileSync(join(out, file2), compressed);
  return { file: file2, bytes: compressed.length, sha256: sha256(compressed), webcSha256: dep.sha256, webcBytes: webc.length, brotli: pin.brotli };
};

const vendorDependencies = async () => {
  const packages = [];
  for (const dep of pin.dependencies) packages.push(await vendorDependency(dep));
  return packages;
};

const manifestFor = (engine, packages) => ({
  generator: 'scripts/vendor-edge.mjs',
  sharedPin: pin.sharedPin,
  package: { name: pin.package.name, version: pin.package.version, builtFromCommit: pin.package.builtFromCommit, commitsBehindSharedPin: pin.package.commitsBehindSharedPin },
  webc: { bytes: engine.webcBytes, sha256: pin.package.sha256 },
  engine: { file: engine.file, bytes: engine.bytes, sha256: engine.sha256, brotli: engine.brotli },
  packages,
  sdk: { name: pin.sdk.name, version: pin.sdk.version, sha256: pin.sdk.sha256, dir: sdkDir },
  wispClient: { name: pin.wispClient.name, version: pin.wispClient.version, sha256: pin.wispClient.sha256, file: wispFile, specifier: pin.wispClient.specifier },
});

export function verifyVendorEdge() {
  const manifest = readManifest();
  if (!manifest || !engineIsCurrent(manifest)) throw new Error('edge vendor engine does not match its manifest and the pin');
  if (!packagesAreCurrent(manifest)) throw new Error('edge vendor dependency packages do not match scripts/edge-pin.json');
  if (!sdkIsCurrent() || manifest.sdk?.sha256 !== pin.sdk.sha256) throw new Error('edge vendor sdk does not match scripts/edge-pin.json');
  if (!existsSync(join(out, wispFile)) || sha256(readFileSync(join(out, wispFile))) !== pin.wispClient.sha256 || manifest.wispClient?.sha256 !== pin.wispClient.sha256) throw new Error('edge vendor wisp client does not match scripts/edge-pin.json');
  return { out, manifest };
}

export async function vendorEdge() {
  try {
    return verifyVendorEdge();
  } catch {
    mkdirSync(out, { recursive: true });
  }
  const previous = readManifest();
  if (!sdkIsCurrent()) {
    rmSync(join(out, sdkDir), { recursive: true, force: true });
    vendorSdk();
  }
  if (!existsSync(join(out, wispFile)) || sha256(readFileSync(join(out, wispFile))) !== pin.wispClient.sha256) vendorWispClient();
  const engine = engineIsCurrent(previous) ? { file: previous.engine.file, bytes: previous.engine.bytes, sha256: previous.engine.sha256, brotli: previous.engine.brotli, webcBytes: previous.webc.bytes } : await vendorEngine();
  const packages = packagesAreCurrent(previous) ? previous.packages : await vendorDependencies();
  writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifestFor(engine, packages), null, 2)}\n`);
  return verifyVendorEdge();
}

export function vendorWisp() {
  mkdirSync(out, { recursive: true });
  if (!existsSync(join(out, wispFile)) || sha256(readFileSync(join(out, wispFile))) !== pin.wispClient.sha256) vendorWispClient();
  return join(out, wispFile);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = process.argv.includes('--verify') ? verifyVendorEdge() : await vendorEdge();
  console.log(`edge vendor ready at ${result.out}: ${result.manifest.engine.file} ${result.manifest.engine.bytes} bytes (webc ${result.manifest.webc.bytes}), wisp client ${result.manifest.wispClient.sha256.slice(0, 12)}`);
}

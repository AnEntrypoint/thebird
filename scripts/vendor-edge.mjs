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

const download = async () => {
  mkdirSync(cache, { recursive: true });
  const file = join(cache, `${pin.package.sha256}.webc`);
  if (existsSync(file) && statSync(file).size === pin.package.bytes && sha256(readFileSync(file)) === pin.package.sha256) return readFileSync(file);
  const res = await fetch(pin.package.url);
  if (!res.ok) throw new Error(`engine package download answered ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length !== pin.package.bytes || sha256(bytes) !== pin.package.sha256) throw new Error(`engine package is not the pinned ${pin.package.sha256}`);
  writeFileSync(file, bytes);
  return bytes;
};

const vendorSdk = () => {
  const scratch = mkdtempSync(join(tmpdir(), 'thebird-edge-sdk-'));
  try {
    const pack = spawnSync('npm', ['pack', `${pin.sdk.name}@${pin.sdk.version}`, '--silent', '--pack-destination', scratch], { encoding: 'utf8' });
    const tarball = join(scratch, pack.stdout.trim());
    if (pack.status !== 0 || sha256(readFileSync(tarball)) !== pin.sdk.sha256) throw new Error(`sdk tarball is not the pinned ${pin.sdk.sha256}`);
    spawnSync('tar', ['xzf', tarball, '-C', scratch]);
    for (const folder of ['dist', 'pkg']) cpSync(join(scratch, 'package', folder), join(out, sdkDir, folder), { recursive: true });
    cpSync(join(scratch, 'package', 'LICENSE'), join(out, sdkDir, 'LICENSE'));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
};

export function verifyVendorEdge() {
  const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
  const engine = readFileSync(join(out, manifest.engine.file));
  if (engine.length !== manifest.engine.bytes || sha256(engine) !== manifest.engine.sha256) throw new Error('edge vendor engine does not match its manifest');
  if (manifest.webc.sha256 !== pin.package.sha256 || manifest.sdk.sha256 !== pin.sdk.sha256) throw new Error('edge vendor does not match scripts/edge-pin.json');
  return { out, manifest };
}

export async function vendorEdge() {
  try {
    return verifyVendorEdge();
  } catch {
    rmSync(out, { recursive: true, force: true });
  }
  mkdirSync(out, { recursive: true });
  vendorSdk();
  const webc = await download();
  const compressed = brotliCompressSync(webc, { params: { [constants.BROTLI_PARAM_QUALITY]: pin.brotli.quality, [constants.BROTLI_PARAM_LGWIN]: pin.brotli.window, [constants.BROTLI_PARAM_SIZE_HINT]: webc.length } });
  const engineHash = sha256(compressed);
  const file = `engine.${engineHash.slice(0, 12)}.webc.br`;
  writeFileSync(join(out, file), compressed);
  const manifest = {
    generator: 'scripts/vendor-edge.mjs',
    sharedPin: pin.sharedPin,
    package: { name: pin.package.name, version: pin.package.version, builtFromCommit: pin.package.builtFromCommit, commitsBehindSharedPin: pin.package.commitsBehindSharedPin },
    webc: { bytes: webc.length, sha256: pin.package.sha256 },
    engine: { file, bytes: compressed.length, sha256: engineHash, brotli: pin.brotli },
    sdk: { name: pin.sdk.name, version: pin.sdk.version, sha256: pin.sdk.sha256, dir: sdkDir },
  };
  writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return { out, manifest };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = process.argv.includes('--verify') ? verifyVendorEdge() : await vendorEdge();
  console.log(`edge vendor ready at ${result.out}: ${result.manifest.engine.file} ${result.manifest.engine.bytes} bytes (webc ${result.manifest.webc.bytes})`);
}

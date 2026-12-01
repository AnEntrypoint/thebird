import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pin = JSON.parse(readFileSync(join(root, 'scripts', 'npm-cli-pin.json'), 'utf8'));
const out = join(root, 'web', 'vendor', 'npm-cli');
const target = join(out, pin.version);
const integrityOf = (bytes) => 'sha512-' + createHash('sha512').update(bytes).digest('base64');

const listFiles = (dir, prefix = '') => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  const rel = prefix + name;
  return statSync(path).isDirectory() ? listFiles(path, rel + '/') : [rel];
});

export function writeNpmCliBundle() {
  const files = Object.fromEntries(listFiles(target).sort().map((rel) => [rel, readFileSync(join(target, rel)).toString('base64')]));
  writeFileSync(join(out, 'bundle.json'), JSON.stringify({ name: pin.name, version: pin.version, integrity: pin.integrity, files }) + '\n');
  return Object.keys(files).length;
}

export function verifyVendorNpmCli() {
  const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
  if (manifest.integrity !== pin.integrity || manifest.version !== pin.version) throw new Error('npm CLI vendor does not match scripts/npm-cli-pin.json');
  if (!existsSync(join(target, 'bin', 'npm-cli.js'))) throw new Error('npm CLI vendor is missing bin/npm-cli.js');
  return { out, manifest };
}

export function vendorNpmCli() {
  mkdirSync(join(root, '.thebird'), { recursive: true });
  const scratch = mkdtempSync(join(root, '.thebird', 'npm-cli-'));
  try {
    const packed = spawnSync('npm', ['pack', pin.name + '@' + pin.version, '--silent', '--pack-destination', scratch], { encoding: 'utf8' });
    if (packed.status !== 0) throw new Error('npm pack failed: ' + packed.stderr);
    const tarball = join(scratch, packed.stdout.trim());
    if (integrityOf(readFileSync(tarball)) !== pin.integrity) throw new Error('npm CLI tarball is not the pinned integrity');
    spawnSync('tar', ['xzf', tarball, '-C', scratch]);
    rmSync(target, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    cpSync(join(scratch, 'package'), target, { recursive: true });
    writeFileSync(join(out, 'manifest.json'), JSON.stringify({ name: pin.name, version: pin.version, integrity: pin.integrity, dir: pin.version }, null, 2) + '\n');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  writeNpmCliBundle();
  return verifyVendorNpmCli();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { out: where, manifest } = vendorNpmCli();
  console.log('npm CLI ' + manifest.version + ' vendored at ' + where);
}

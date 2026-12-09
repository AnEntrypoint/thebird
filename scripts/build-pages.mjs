import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { brotliCompressSync, constants } from 'node:zlib';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { vendorFx } from './vendor-fx.mjs';
import { vendorFloosie } from './vendor-floosie.mjs';
import { vendorEdge } from './vendor-edge.mjs';
import { vendorNpmCli } from './vendor-npm-cli.mjs';
import { packSiteBrotli, verifySiteBrotli } from './pack-site-brotli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const siteBuildId = (out) => {
  const hash = createHash('sha256');
  const walkInto = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const abs = join(dir, name);
      if (statSync(abs).isDirectory()) walkInto(abs);
      else hash.update(relative(out, abs) + '\0').update(readFileSync(abs));
    }
  };
  walkInto(join(out, 'web'));
  return hash.digest('hex').slice(0, 16);
};

const brotliCached = (bytes) => {
  const key = join(root, '.thebird', 'pages-cache', `fx-q11-${createHash('sha256').update(bytes).digest('hex')}.br`);
  if (existsSync(key)) return readFileSync(key);
  const out = brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 24 } });
  mkdirSync(dirname(key), { recursive: true });
  writeFileSync(key, out);
  return out;
};

export async function buildPages(out = join(root, '_site')) {
  if (!existsSync(join(root, 'web', 'vendor', 'fx', 'fx-core.wasm'))) await vendorFx();
  if (!existsSync(join(root, 'web', 'vendor', 'floosie', 'browser.js'))) await vendorFloosie();
  if (!existsSync(join(root, 'web', 'vendor', 'edge', 'manifest.json'))) await vendorEdge();
  if (!existsSync(join(root, 'web', 'vendor', 'npm-cli', 'bundle.json'))) vendorNpmCli();
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const npmCliPin = JSON.parse(readFileSync(join(root, 'scripts', 'npm-cli-pin.json'), 'utf8')).version;
  const npmCliRoot = join(root, 'web', 'vendor', 'npm-cli');
  const staleNpmCli = (source) => source.startsWith(npmCliRoot + '/') && !['bundle.json', 'manifest.json', npmCliPin].some((keep) => source === join(npmCliRoot, keep) || source.startsWith(join(npmCliRoot, keep) + '/'));
  cpSync(join(root, 'web'), join(out, 'web'), { recursive: true, filter: (source) => !source.startsWith(join(root, 'web', 'vendor', 'floosie')) && !staleNpmCli(source) });
for (const name of ['fx-term.wasm', 'fx-core.wasm']) writeFileSync(join(out, 'web', 'vendor', 'fx', name + '.br'), brotliCached(readFileSync(join(root, 'web', 'vendor', 'fx', name))));
  cpSync(join(root, 'sdk'), join(out, 'sdk'), { recursive: true });
  cpSync(join(root, 'web', 'vendor', 'edge-package'), join(out, 'vendor', 'edge-package'), { recursive: true });
  copyFileSync(join(root, 'web', 'terminal.html'), join(out, 'index.html'));
  writeFileSync(join(out, 'package.json'), '{"sideEffects": true}\n');
  await build({
    entryPoints: [join(out, 'web', 'terminal.js')],
    bundle: true,
    format: 'esm',
    target: 'es2022',
    outfile: join(out, 'web', 'terminal.bundle.js'),
  });
  rmSync(join(out, 'package.json'));
  writeFileSync(join(out, 'index.html'), readFileSync(join(out, 'index.html'), 'utf8').replace('src="web/terminal.js"', 'src="web/terminal.bundle.js"').replace('</head>', '<meta name="thebird-static" content="pages"></head>'));
  writeFileSync(join(out, '.nojekyll'), '');
  writeFileSync(join(out, 'sw.js'), `export const BUILD = '${siteBuildId(out)}';\nimport './web/package-sw.js';\n`);
  writeFileSync(join(out, 'web', 'features.json'), readFileSync(join(root, 'web', 'features.json')));
  await packSiteBrotli(out, join(out, 'thebird-package.tar.br'));
  verifySiteBrotli(out, join(out, 'thebird-package.json'));
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(`site written to ${await buildPages()}`);
}

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FX_REMOTE = process.env.FX_REMOTE ?? 'https://github.com/AnEntrypoint/gmfx.git';

export const vendoredCommit = (manifestPath = join(root, 'web', 'vendor', 'fx', 'manifest.json')) => {
  const source = JSON.parse(readFileSync(manifestPath, 'utf8')).source ?? '';
  const match = /^fx ([0-9a-f]{7,40})$/.exec(source);
  if (!match) throw new Error('web/vendor/fx/manifest.json does not name the fx commit it was built from (source: "' + source + '")');
  return match[1];
};

export const fxHead = () => {
  if (process.env.FX_HEAD) return process.env.FX_HEAD;
  const line = execFileSync('git', ['ls-remote', FX_REMOTE, 'refs/heads/main'], { encoding: 'utf8' }).trim();
  const head = line.split(/\s+/)[0];
  if (!/^[0-9a-f]{40}$/.test(head ?? '')) throw new Error('could not read fx main from ' + FX_REMOTE);
  return head;
};

export const checkFxCurrent = ({ vendored, head }) => {
  if (head.startsWith(vendored)) return { current: true, vendored, head };
  return { current: false, vendored, head };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const vendored = vendoredCommit();
  const head = fxHead();
  const result = checkFxCurrent({ vendored, head });
  if (!result.current) {
    console.error('web/vendor/fx is behind fx main: vendored fx ' + vendored + ', fx main ' + head + '. Re-vendor from fx main (scripts/vendor-fx.mjs with FX_REPO and FX_COMMIT) and commit web/vendor/fx.');
    process.exit(1);
  }
  console.log('web/vendor/fx is current: fx ' + vendored + ' matches fx main ' + head);
}

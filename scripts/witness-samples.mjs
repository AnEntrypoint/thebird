import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const GATE = '/data/workspace/hyperagent/scripts/gate-ticket.cjs';
const args = Object.fromEntries(process.argv.slice(2).map((arg) => {
  const [key, ...rest] = arg.replace(/^--/, '').split('=');
  return [key, rest.join('=') || 'true'];
}));
const group = args.group;
const samples = Number(args.samples ?? 1);
const out = args.out ?? join(process.env.TMPDIR ?? '/tmp', `witness-samples-${group}-${Date.now()}`);
if (!group || !Number.isInteger(samples) || samples < 1) throw new Error('usage: witness-samples.mjs --group=<name> --samples=<n> [--out=<dir>]');
mkdirSync(out, { recursive: true });

const runSample = (index) => new Promise((resolve) => {
  const tag = `thebird-sample-${group}-${index}`;
  const result = join(out, `sample-${index}.result`);
  const command = `THEBIRD_WITNESS_PROFILE=${join(out, `profile-${index}`)} node scripts/witness.mjs --group=${group} > ${result} 2>&1`;
  const child = spawn(process.execPath, [GATE, 'run', tag, '--', 'sh', '-c', command], { cwd: process.cwd(), stdio: 'ignore' });
  child.on('close', (code) => resolve({ index, code, result }));
});

const results = await Promise.all(Array.from({ length: samples }, (_, i) => runSample(i + 1)));
const summary = results.map((r) => {
  const text = readFileSync(r.result, 'utf8');
  const totals = text.match(/^totals: .*$/m)?.[0] ?? 'no totals line';
  return { sample: r.index, exit: r.code, totals };
});
writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
for (const s of summary) console.log(`sample ${s.sample}: exit ${s.exit} ${s.totals}`);
console.log(`group ${group}: ${results.filter((r) => r.code === 0).length} of ${samples} samples exit 0`);
process.exit(results.every((r) => r.code === 0) ? 0 : 1);

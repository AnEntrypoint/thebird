const fs = require('fs');

const readLines = (file) => {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n');
  if (text.endsWith('\n')) lines.pop();
  return lines;
};

const lcsOps = (a, b) => {
  const n = a.length;
  const m = b.length;
  const table = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ kind: 'eq', a: i, b: j });
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      ops.push({ kind: 'del', a: i, b: j });
      i++;
    } else {
      ops.push({ kind: 'add', a: i, b: j });
      j++;
    }
  }
  while (i < n) ops.push({ kind: 'del', a: i++, b: j });
  while (j < m) ops.push({ kind: 'add', a: i, b: j++ });
  return ops;
};

const range = (start, end) => (start === end ? String(start) : start + ',' + end);

const normalDiff = (a, b) => {
  const out = [];
  const ops = lcsOps(a, b);
  let k = 0;
  while (k < ops.length) {
    if (ops[k].kind === 'eq') {
      k++;
      continue;
    }
    const first = ops[k];
    const dels = [];
    const adds = [];
    while (k < ops.length && ops[k].kind !== 'eq') {
      if (ops[k].kind === 'del') dels.push(ops[k].a);
      else adds.push(ops[k].b);
      k++;
    }
    const aBefore = dels.length ? dels[0] : first.a;
    const bBefore = adds.length ? adds[0] : first.b;
    if (dels.length && adds.length) {
      out.push(range(aBefore + 1, aBefore + dels.length) + 'c' + range(bBefore + 1, bBefore + adds.length));
      for (const index of dels) out.push('< ' + a[index]);
      out.push('---');
      for (const index of adds) out.push('> ' + b[index]);
    } else if (dels.length) {
      out.push(range(aBefore + 1, aBefore + dels.length) + 'd' + bBefore);
      for (const index of dels) out.push('< ' + a[index]);
    } else {
      out.push(aBefore + 'a' + range(bBefore + 1, bBefore + adds.length));
      for (const index of adds) out.push('> ' + b[index]);
    }
  }
  return out;
};

const args = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
if (args.length !== 2) {
  console.error('usage: diff FILE1 FILE2');
  process.exit(2);
}
const a = readLines(args[0]);
const b = readLines(args[1]);
const lines = normalDiff(a, b);
if (lines.length) console.log(lines.join('\n'));
process.exit(lines.length ? 1 : 0);

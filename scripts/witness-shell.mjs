import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const CASE_MS = Number(process.env.WITNESS_CASE_MS ?? 5000);

const runFrom = async (from) => {
  const { cases } = await import(pathToFileURL(join(here, 'witness-shell-cases.mjs')).href);
  for (let i = from; i < cases.length; i++) {
    parentPort.postMessage({ start: i });
    let ok = false;
    let detail = '';
    try {
      ok = cases[i][1]() === true;
    } catch (err) {
      detail = String(err?.message ?? err);
    }
    parentPort.postMessage({ done: i, ok, detail });
  }
  parentPort.postMessage({ finished: true });
};

if (!isMainThread) {
  await runFrom(workerData.from);
} else {
  const { cases } = await import(pathToFileURL(join(here, 'witness-shell-cases.mjs')).href);
  let passes = 0;
  let failures = 0;
  const report = (name, ok, detail) => {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || !detail ? '' : ' — ' + detail}`);
    if (ok) passes++;
    else failures++;
  };
  const runWorker = (from) => new Promise((resolve) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { from } });
    let current = null;
    let timer = null;
    const settle = (next) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(next);
    };
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        report(cases[current][0], false, `no answer within ${CASE_MS} ms`);
        console.log(`RESULT pass=${passes} fail=${failures}`);
        process.exit(1);
      }, CASE_MS);
    };
    worker.on('message', (message) => {
      if (message.start !== undefined) {
        current = message.start;
        arm();
      } else if (message.done !== undefined) {
        report(cases[message.done][0], message.ok, message.detail);
        current = null;
        clearTimeout(timer);
      } else if (message.finished) {
        settle(cases.length);
      }
    });
    worker.on('error', (err) => {
      if (current !== null) report(cases[current][0], false, String(err?.message ?? err));
      settle(current === null ? cases.length : current + 1);
    });
    worker.on('exit', () => {
      clearTimeout(timer);
      resolve(cases.length);
    });
  });
  let next = 0;
  while (next < cases.length) next = await runWorker(next);
  console.log(`RESULT pass=${passes} fail=${failures}`);
  process.exit(failures === 0 ? 0 : 1);
}

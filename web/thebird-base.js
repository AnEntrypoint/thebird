const base = new URL('../', import.meta.url);
const READY_CAP_MS = 30000;

export const baseHref = base.href;

export const endpoint = (path) => new URL(`__thebird/${path}`, base).href;

const within = (work, ms) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('the thebird service worker did not take control of this page')), ms);
  work.then((value) => {
    clearTimeout(timer);
    resolve(value);
  }, (error) => {
    clearTimeout(timer);
    reject(error);
  });
});

export const serverReady = () => {
  const worker = globalThis.navigator?.serviceWorker;
  if (!worker) return Promise.resolve();
  return within(worker.ready.then(() => worker.controller ?? new Promise((resolve) => worker.addEventListener('controllerchange', () => resolve(worker.controller), { once: true }))), READY_CAP_MS);
};

const base = new URL('../', import.meta.url);
const READY_CAP_MS = 30000;

const registerWorker = async () => {
  if (!globalThis.navigator?.serviceWorker) return false;
  return navigator.serviceWorker.register(new URL('sw.js', base), { type: 'module', scope: base.pathname }).then(() => navigator.serviceWorker.ready).then(() => true, () => false);
};

const workerRegistration = registerWorker();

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

const controllerOf = (worker) => worker.controller ?? new Promise((resolve) => worker.addEventListener('controllerchange', () => resolve(worker.controller), { once: true }));

export const serverReady = () => {
  return within(workerRegistration.then((registered) => {
    if (!registered) throw new Error('this browser runs no thebird service worker (a private window or service workers disabled), so the thebird server routes are not available');
    return controllerOf(navigator.serviceWorker);
  }), READY_CAP_MS);
};

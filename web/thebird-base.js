const base = new URL('../', import.meta.url);
const READY_CAP_MS = 5000;

export const baseHref = base.href;

export const endpoint = (path) => new URL(`__thebird/${path}`, base).href;

export const serverReady = () => {
  const worker = globalThis.navigator?.serviceWorker;
  if (!worker || worker.controller) return Promise.resolve();
  return new Promise((resolve) => {
    worker.addEventListener('controllerchange', resolve, { once: true });
    setTimeout(resolve, READY_CAP_MS);
  });
};

import { startBackground } from './edge-server.js';
import { endpoint } from './thebird-base.js';

const started = new Set();

export const autostartBackground = async ({ id, port, files }) => {
  if (!port || !files || started.has(id)) return false;
  started.add(id);
  await globalThis.THEBIRD_EDGE?.ready;
  await startBackground(port, files);
  return true;
};

const whenControlled = () => navigator.serviceWorker.controller
  ? Promise.resolve()
  : new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));

if (globalThis.EventSource && globalThis.navigator?.serviceWorker) {
  whenControlled().then(() => {
    const stream = new EventSource(endpoint('events'));
    stream.addEventListener('registered', (event) => {
      autostartBackground(JSON.parse(event.data)).catch((error) => {
        started.delete(JSON.parse(event.data).id);
        console.error('[webserver] background start failed: ' + error.message);
      });
    });
  });
}

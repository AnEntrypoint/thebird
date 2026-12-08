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

if (globalThis.EventSource) {
  const stream = new EventSource(endpoint('events'));
  stream.addEventListener('registered', (event) => {
    autostartBackground(JSON.parse(event.data)).catch((error) => {
      started.delete(JSON.parse(event.data).id);
      console.error('[webserver] background start failed: ' + error.message);
    });
  });
}

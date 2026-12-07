const PAGE_DEADLINE_MS = 900000;
let send = null;
let nextId = 1;
const waiting = new Map();

export const connectPage = (sink) => {
  send = sink;
};

export const requestPage = (payload, { timeoutMs = PAGE_DEADLINE_MS, signal } = {}) => new Promise((resolve, reject) => {
  if (!send) {
    reject(new Error('the page is not connected'));
    return;
  }
  const id = nextId++;
  const timer = setTimeout(() => {
    waiting.delete(id);
    reject(new Error(`${payload?.name ?? 'request'} did not answer within ${Math.round(timeoutMs / 1000)} s; it may still be running`));
  }, timeoutMs);
  const onAbort = () => {
    if (!waiting.has(id)) return;
    waiting.delete(id);
    clearTimeout(timer);
    send({ id: nextId++, payload: { cancel: id } });
    reject(Object.assign(new Error('cancelled'), { cancelled: true }));
  };
  signal?.addEventListener('abort', onAbort, { once: true });
  waiting.set(id, { resolve: (value) => { clearTimeout(timer); signal?.removeEventListener('abort', onAbort); resolve(value); }, reject: (error) => { clearTimeout(timer); signal?.removeEventListener('abort', onAbort); reject(error); } });
  send({ id, payload });
});

export const settlePage = ({ id, ok, result, error }) => {
  const waiter = waiting.get(id);
  waiting.delete(id);
  if (!waiter) return;
  if (ok) waiter.resolve(result);
  else waiter.reject(new Error(error));
};

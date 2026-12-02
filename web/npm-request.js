const PAGE_DEADLINE_MS = 900000;
let send = null;
let nextId = 1;
const waiting = new Map();

export const connectPage = (sink) => {
  send = sink;
};

export const requestPage = (payload, { timeoutMs = PAGE_DEADLINE_MS } = {}) => new Promise((resolve, reject) => {
  if (!send) {
    reject(new Error('the page is not connected'));
    return;
  }
  const id = nextId++;
  const timer = setTimeout(() => {
    waiting.delete(id);
    reject(new Error(`${payload?.name ?? 'request'} did not answer within ${Math.round(timeoutMs / 1000)} s; it may still be running`));
  }, timeoutMs);
  waiting.set(id, { resolve: (value) => { clearTimeout(timer); resolve(value); }, reject: (error) => { clearTimeout(timer); reject(error); } });
  send({ id, payload });
});

export const settlePage = ({ id, ok, result, error }) => {
  const waiter = waiting.get(id);
  waiting.delete(id);
  if (!waiter) return;
  if (ok) waiter.resolve(result);
  else waiter.reject(new Error(error));
};

let send = null;
let nextId = 1;
const waiting = new Map();

export const connectPage = (sink) => {
  send = sink;
};

export const requestPage = (payload) => new Promise((resolve, reject) => {
  if (!send) {
    reject(new Error('the page is not connected'));
    return;
  }
  const id = nextId++;
  waiting.set(id, { resolve, reject });
  send({ id, payload });
});

export const settlePage = ({ id, ok, result, error }) => {
  const waiter = waiting.get(id);
  waiting.delete(id);
  if (!waiter) return;
  if (ok) waiter.resolve(result);
  else waiter.reject(new Error(error));
};

export const withDeadline = (promise, ms, label) => {
  let timer = null;
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(label + ' did not answer within ' + Math.round(ms / 1000) + ' s; it may still be running')), ms);
  });
  return Promise.race([promise, expired]).finally(() => clearTimeout(timer));
};

export const MAX_WAIT_MS = 60000;
export const MAX_TRIES = 4;
export const RATE_STATUSES = [429, 503];

export const retryDelayMs = (response, attempt, now = Date.now()) => {
  const header = response.headers.get('retry-after');
  if (header !== null) {
    const seconds = Number(header);
    if (Number.isFinite(seconds)) return Math.min(Math.max(0, seconds) * 1000, MAX_WAIT_MS);
    const at = Date.parse(header);
    if (!Number.isNaN(at)) return Math.min(Math.max(0, at - now), MAX_WAIT_MS);
  }
  return Math.min(1000 * 2 ** attempt, MAX_WAIT_MS);
};

export const budgetFrom = (response, now = Date.now()) => {
  const remaining = response.headers.get('x-ratelimit-remaining');
  const reset = response.headers.get('x-ratelimit-reset');
  if (remaining === null) return null;
  const resetMs = reset === null ? null : (Number(reset) > 1e12 ? Number(reset) : now + Number(reset) * 1000);
  return { remaining: Number(remaining), resetMs: Number.isFinite(resetMs) ? resetMs : null, seenAt: now };
};

const withModel = (init, model) => {
  if (typeof init?.body !== 'string') return init;
  try {
    const body = JSON.parse(init.body);
    if (!('model' in body)) return init;
    return { ...init, body: JSON.stringify({ ...body, model }) };
  } catch {
    return init;
  }
};

export const rateLimitedFetch = (inner, {
  fallbackModels = [],
  sleep = (ms) => new Promise((done) => setTimeout(done, ms)),
  onWait = () => {},
  state = (globalThis.THEBIRD_FX_BUDGET ??= { remaining: null, resetMs: null, seenAt: null }),
  now = () => Date.now(),
} = {}) => async (url, init) => {
  if (state.remaining === 0 && state.resetMs !== null && state.resetMs > now()) {
    const wait = Math.min(state.resetMs - now(), MAX_WAIT_MS);
    onWait({ reason: 'budget-exhausted', delayMs: wait });
    await sleep(wait);
  }
  const models = [undefined, ...fallbackModels];
  let last = null;
  for (const model of models) {
    const request = model === undefined ? init : withModel(init, model);
    for (let attempt = 0; attempt < MAX_TRIES; attempt += 1) {
      const response = await inner(url, request);
      const budget = budgetFrom(response, now());
      if (budget) Object.assign(state, budget);
      if (!RATE_STATUSES.includes(response.status)) return response;
      last = response;
      if (attempt === MAX_TRIES - 1) break;
      const delay = retryDelayMs(response, attempt, now());
      onWait({ reason: 'rate-limited', status: response.status, model: model ?? 'default', attempt: attempt + 1, delayMs: delay });
      await sleep(delay);
    }
    onWait({ reason: 'model-exhausted', model: model ?? 'default' });
  }
  return last;
};

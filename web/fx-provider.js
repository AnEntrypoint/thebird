import { ensureMaxTokens, repairHistoryBody } from './fx-tool-names.js';
export const DEFAULT_MODEL = 'anthropic/claude-haiku-5.5';
const GATEWAY_PATHS = ['/v4/ai/language-model', '/v3/ai/language-model'];
const CLI_MODEL_METADATA = {
  'claude-hy4[1m]': { contextWindow: 1000000, maxOutputTokens: 64000, supportsToolUse: true, supportsVision: true },
};

export const providerOf = (options) => {
  if (options.provider) return options.provider;
  const url = options.gatewayChatUrl ? new URL(options.gatewayChatUrl) : null;
  if (!url || url.hostname === 'ai-gateway.vercel.sh' || GATEWAY_PATHS.some((path) => url.pathname.endsWith(path))) return undefined;
  const baseUrl = options.gatewayChatUrl.replace(/\/chat\/completions\/?$/, '');
  const model = options.model ?? DEFAULT_MODEL;
  return { name: 'gy4', baseUrl, models: { [model]: options.modelMetadata ?? CLI_MODEL_METADATA[model] ?? {} } };
};

const snakeCase = (key) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

export const providerRegistry = (provider) => JSON.stringify({
  [provider.name]: {
    protocol: provider.protocol ?? 'openai-chat-completions',
    base_url: provider.baseUrl,
    auth: { type: 'none' },
    model_metadata: Object.fromEntries(Object.entries(provider.models).map(([model, metadata]) => [
      model,
      Object.fromEntries(Object.entries(metadata).map(([key, value]) => [snakeCase(key), value])),
    ])),
  },
});

export const providerFetch = (provider, apiKey) => (url, rawInit = {}) => {
  const init = typeof rawInit?.body === 'string' && /completions|responses/.test(String(url)) ? { ...rawInit, body: ensureMaxTokens(repairHistoryBody(rawInit.body)) } : rawInit;
  if (apiKey === undefined || !String(url).startsWith(`${provider.baseUrl}/`)) return fetch(url, init);
  const headers = new Headers(init.headers);
  headers.set('authorization', `Bearer ${apiKey}`);
  return fetch(url, { ...init, headers });
};

const redact = (text, apiKey) => (apiKey ? text.split(apiKey).join('[key]') : text);

export const recordingFetch = (inner, apiKey) => {
  const failures = [];
  const record = (entry) => {
    failures.push(entry);
    globalThis.THEBIRD_FX_GATEWAY_FAILURES = [...(globalThis.THEBIRD_FX_GATEWAY_FAILURES ?? []), entry];
    console.error('[fx gateway]', JSON.stringify(entry));
  };
  const fetchRecorded = async (url, init) => {
    console.error('[fx stage] gateway-request ' + Math.round(performance.now()) + ' ' + redact(String(url), apiKey));
    let response;
    try {
      response = await inner(url, init);
    } catch (error) {
      record({ url: redact(String(url), apiKey), status: 0, body: redact(String(error?.message ?? error), apiKey).slice(0, 400) });
      throw error;
    }
    console.error('[fx stage] gateway-response ' + Math.round(performance.now()) + ' ' + response.status);
    globalThis.THEBIRD_FX_GATEWAY_RESPONSES = [...(globalThis.THEBIRD_FX_GATEWAY_RESPONSES ?? []), { url: redact(String(url), apiKey), status: response.status }];
    if (!response.ok) {
      const text = await response.clone().text().catch(() => '');
      record({ url: redact(String(url), apiKey), status: response.status, body: redact(text, apiKey).slice(0, 400) });
    }
    return response;
  };
  return { fetch: fetchRecorded, failures };
};

export const withGatewayFailure = (error, failures) => {
  const failure = failures.at(-1);
  if (!failure) return error;
  return new Error(`${error.message}: gateway ${failure.status} ${failure.body}`, { cause: error });
};

export const repairingFetch = (url, rawInit = {}) => {
  const init = typeof rawInit?.body === 'string' && /completions|responses/.test(String(url)) ? { ...rawInit, body: ensureMaxTokens(repairHistoryBody(rawInit.body)) } : rawInit;
  return fetch(url, init);
};

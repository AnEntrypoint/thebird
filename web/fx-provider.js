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

const STREAM_RETRIES = 2;

const isStreamRequest = (response, init) => (response.headers.get('content-type') ?? '').includes('text/event-stream') || (typeof init?.body === 'string' && /"stream"\s*:\s*true/.test(init.body));

const looksStreamed = (text) => /^\s*(data|event):/m.test(text);

const streamComplete = (text) => /data:\s*\[DONE\]/.test(text) && /"finish_reason"\s*:\s*"[a-z_]+"/.test(text);

const escapeRawControls = (text) => {
  let out = '';
  let inString = false;
  let escaped = false;
  for (const char of text) {
    if (inString) {
      if (escaped) { out += char; escaped = false; continue; }
      if (char === '\\') { out += char; escaped = true; continue; }
      if (char === '"') { inString = false; out += char; continue; }
      if (char === '\n') { out += '\\n'; continue; }
      if (char === '\r') { out += '\\r'; continue; }
      if (char === '\t') { out += '\\t'; continue; }
      out += char;
      continue;
    }
    if (char === '"') inString = true;
    out += char;
  }
  return out;
};

export const completeArguments = (text) => {
  try {
    JSON.parse(text);
    return text;
  } catch {}
  const source = escapeRawControls(text.replace(/\s+$/, ''));
  const stack = [];
  let inString = false;
  let escaped = false;
  for (const char of source) {
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === '{') stack.push('}');
    else if (char === '[') stack.push(']');
    else if (char === '}' || char === ']') stack.pop();
  }
  let candidate = source;
  if (inString) candidate += escaped ? '' : '"';
  candidate = candidate.replace(/,\s*$/, '');
  if (/:\s*$/.test(candidate)) candidate += 'null';
  candidate += stack.reverse().join('');
  try {
    JSON.parse(candidate);
    return candidate;
  } catch {
    return null;
  }
};

const payloadOf = (line) => {
  if (!line.startsWith('data:')) return null;
  const body = line.slice(5).trim();
  if (!body || body === '[DONE]') return null;
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
};

const isFinishChunk = (json) => (json?.choices ?? []).some((choice) => choice?.finish_reason);

export const repairStreamText = (text) => {
  const lines = text.split('\n');
  const pieces = new Map();
  for (const line of lines) {
    const json = payloadOf(line);
    for (const choice of json?.choices ?? []) {
      for (const call of choice?.delta?.tool_calls ?? []) {
        const index = call?.index ?? 0;
        if (typeof call?.function?.arguments === 'string') pieces.set(index, (pieces.get(index) ?? '') + call.function.arguments);
      }
    }
  }
  const repaired = new Map();
  for (const [index, value] of pieces) {
    if (!value.trim()) continue;
    const fixed = completeArguments(value);
    if (fixed === null) return text;
    if (fixed !== value) repaired.set(index, fixed);
  }
  if (repaired.size === 0) return text;
  const out = [];
  let inserted = false;
  const insertion = () => 'data: ' + JSON.stringify({ choices: [{ index: 0, delta: { tool_calls: [...repaired].map(([index, args]) => ({ index, function: { arguments: args } })) } }] });
  for (const line of lines) {
    const json = payloadOf(line);
    if (!inserted && json && isFinishChunk(json)) {
      out.push(insertion());
      inserted = true;
    }
    if (json?.choices) {
      for (const choice of json.choices) {
        for (const call of choice?.delta?.tool_calls ?? []) {
          if (call && call.function && typeof call.function.arguments === 'string' && repaired.has(call.index ?? 0)) delete call.function.arguments;
        }
      }
      out.push('data: ' + JSON.stringify(json));
      continue;
    }
    out.push(line);
  }
  if (!inserted) {
    const done = out.lastIndexOf('data: [DONE]');
    if (done >= 0) out.splice(done, 0, insertion());
    else out.push(insertion());
  }
  return out.join('\n');
};

const bufferedResponse = (response, text) => new Response(text, { status: response.status, statusText: response.statusText, headers: response.headers });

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
    if (response.ok && isStreamRequest(response, init)) {
      for (let attempt = 1; ; attempt++) {
        const text = await response.clone().text();
        if (!looksStreamed(text)) return response;
        if (streamComplete(text) || attempt > STREAM_RETRIES) return bufferedResponse(response, repairStreamText(text));
        record({ url: redact(String(url), apiKey), status: 0, body: 'attempt ' + attempt + ': the stream ended before its finish chunk and [DONE]; retrying the request' });
        try {
          response = await inner(url, init);
        } catch (error) {
          record({ url: redact(String(url), apiKey), status: 0, body: redact(String(error?.message ?? error), apiKey).slice(0, 400) });
          throw error;
        }
        if (!response.ok) break;
      }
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

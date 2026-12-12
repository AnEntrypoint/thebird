import { createFxEngine, supportsJspi } from './vendor/fx/engine.js';
import { cleanedResponse, ensureMaxTokens, repairHistoryBody } from './fx-tool-names.js';
import { wasmRuntimeFactory } from './vendor/fx/wasm-runtime.js';
import { requestTakeover } from './takeover.js';
import { edgeBridge } from './edge-in-page.js';
import { treeSyncedBridge } from './edge-builtin.js';
import { PAGE_HOST_TOOLS, createPageHostTools } from './fx-host-tools.js';
import { THEBIRD_FX_SYSTEM_PROMPT, fxPromptFor } from './fx-capabilities.js';
import { DEFAULT_MODEL, providerFetch, providerOf, recordingFetch, withGatewayFailure } from './fx-provider.js';
import { rateLimitedFetch } from './fx-rate-limit.js';

const WASM_URL = new URL('./vendor/fx/fx-core.wasm', import.meta.url).href;
const MANIFEST_URL = new URL('./vendor/fx/manifest.json', import.meta.url).href;
const USAGE = 'usage: fx | fx --version | fx --help | fx check | fx ask <prompt>';
const HELP = `${USAGE}\n\nfx runs libfx's WebAssembly core in the browser with live normal-computer tools. Bash, node, npm, tjs, curl/wget, git, python3, pip, sqlite3, /workspace files, MCP/webserver routes, fetch and EventSource are available in-session. Set window.THEBIRD_FX to { apiKey, model, gatewayChatUrl } before fx ask, or { apiKey, model, provider: { name, baseUrl, models } } for a custom OpenAI-compatible provider. The key stays in this page and is never written to the workspace.`;
let manifest = null;

const loadManifest = async () => {
  manifest ??= fetch(MANIFEST_URL).then((response) => {
    if (!response.ok) throw new Error('fx vendor manifest is missing: run node scripts/vendor-fx.mjs');
    return response.json();
  }).catch((error) => {
    manifest = null;
    throw error;
  });
  return manifest;
};

const config = () => {
  const value = globalThis.THEBIRD_FX;
  if (!value || typeof value !== 'object') throw new Error('fx ask needs window.THEBIRD_FX with apiKey and model');
  if (typeof value.apiKey !== 'string' || !value.apiKey) throw new Error('fx ask needs window.THEBIRD_FX.apiKey');
  return { ...value, systemPrompt: value.systemPrompt ?? THEBIRD_FX_SYSTEM_PROMPT, capabilities: value.capabilities ?? { tools: (globalThis.THEBIRD_FX_TOOLS ?? PAGE_HOST_TOOLS).map((tool) => tool.name) } };
};

const textOf = (turn) => (async () => {
  let text = '';
  for await (const event of turn) {
    if (event.type === 'text_delta') text += event.delta;
  }
  await turn.result;
  return text.trimEnd();
})();

const customEngine = ({ provider, apiKey }) => ({ provider, credentials: () => ({ apiKey }) });
const gatewayEngine = ({ apiKey, gatewayChatUrl }) => ({ apiKey, gatewayChatUrl });

const askTools = (exec) => globalThis.THEBIRD_FX_TOOLS ?? (exec ? createPageHostTools({ bash: exec }) : PAGE_HOST_TOOLS);

const journal = (type, detail = {}) => {
  try {
    globalThis.postMessage({ journal: { type, at: Math.round(performance.now()), ...detail } });
  } catch {}
};

const ask = async (argv, signal, exec) => {
  const prompt = argv.join(' ').trim();
  if (!prompt) throw new Error(USAGE);
  journal('ask.start', { promptChars: prompt.length });
  if (!supportsJspi()) throw new Error('fx needs WebAssembly JSPI: open thebird in Chrome or Edge 137+');
  const options = config();
  console.error('[fx stage] ask-start ' + Math.round(performance.now()) + ' epoch=' + Date.now());
  globalThis.__askStart = Math.round(performance.now());
  const provider = providerOf(options);
  const transport = recordingFetch(rateLimitedFetch(provider ? providerFetch(provider, options.apiKey) : globalThis.fetch.bind(globalThis), { fallbackModels: options.fallbackModels ?? [] }), options.apiKey);
  const journaledFetch = async (input, init) => {
    journal('model.request', { method: init?.method ?? 'GET' });
    const repaired = typeof init?.body === 'string' && /completions|responses/.test(String(input?.url ?? input)) ? { ...init, body: ensureMaxTokens(repairHistoryBody(init.body, (name, id) => journal('provider.history_drop', { name, id }))) } : init;
    const response = await transport.fetch(input, repaired);
    journal('model.response', { status: response.status });
    if (response.body && /completions|responses/.test(String(input?.url ?? input))) return cleanedResponse(response, (from, to) => journal('provider.tool_name', { from: from.slice(0, 120), to }));
    return response;
  };
  const engine = await createFxEngine({
    wasm: WASM_URL,
    edge: treeSyncedBridge(edgeBridge),
    fetch: journaledFetch,
    ...(provider ? customEngine({ ...options, provider }) : gatewayEngine(options)),
    model: options.model ?? DEFAULT_MODEL,
    tools: askTools(exec),
    workspace: globalThis.THEBIRD_FX_WORKSPACE,
  }, (runtimeOptions) => wasmRuntimeFactory()({ ...runtimeOptions, fetch: journaledFetch }));
  if (signal.aborted) {
    await engine.close().catch(() => {});
    throw new Error('cancelled');
  }
  const onAbort = () => engine.close().catch(() => {});
  signal.addEventListener('abort', onAbort, { once: true });
  try {
    return await Promise.race([
      textOf(engine.prompt(fxPromptFor(prompt))).then((text) => { console.error('[fx stage] prompt-done ' + Math.round(performance.now()) + ' ' + text.length); journal('ask.done', { textChars: text.length }); return text; }).catch((error) => { console.error('[fx stage] prompt-failed ' + Math.round(performance.now()) + ' ' + String(error?.message ?? error)); throw withGatewayFailure(error, transport.failures); }),
      new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('cancelled')), { once: true })),
    ]);
  } catch (error) {
    if (signal.aborted || error?.message === 'cancelled') throw new Error('cancelled');
    journal('ask.error', { message: String(error?.message ?? error).slice(0, 200) });
    throw error;
  } finally {
    signal.removeEventListener('abort', onAbort);
    await Promise.race([engine.close().catch(() => {}), new Promise((done) => setTimeout(done, 2000))]);
  }
};

export async function fxBuiltin(argv, { signal, exec } = {}) {
  const [command, ...rest] = argv;
  if (argv.length === 0) {
    const code = await requestTakeover('fx', { fx: globalThis.THEBIRD_FX ?? {} });
    if (code !== 0) throw new Error(`fx exited with status ${code}`);
    return '';
  }
  if (command === '--version' || command === '-V' || command === 'version') {
    const info = await loadManifest();
    return `fx-core.wasm ${info.wasm.sha256.slice(0, 12)} libfx SDK ${info.sdkApiVersion}`;
  }
  if (command === '--help' || command === '-h' || command === 'help') return HELP;
  if (command === 'check') {
    await loadManifest();
    const wasm = await fetch(WASM_URL, { method: 'HEAD' }).catch(() => null);
    if (!wasm?.ok) throw new Error('fx-core.wasm is missing: run node scripts/vendor-fx.mjs');
    return `fx ready: JSPI ${supportsJspi() ? 'available' : 'missing'}; core ${wasm.headers.get('content-type') ?? 'unknown type'}`;
  }
  if (command === 'ask') return ask(rest, signal ?? new AbortController().signal, exec);
  throw new Error(`fx: unknown command '${command}'\n${USAGE}`);
}

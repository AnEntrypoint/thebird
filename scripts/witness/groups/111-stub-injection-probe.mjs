import { check, getRelay, group, runAt } from '../shared.mjs';
import { stubPageScript } from '../../fx-stub-page.mjs';

const providerInit = () => 'window.THEBIRD_FX = ' + JSON.stringify({ model: 'stub/model', provider: { name: 'stubo', protocol: 'openai-chat-completions', baseUrl: 'https://stub.invalid/v1', models: { 'stub/model': { contextWindow: 200000, maxOutputTokens: 8192 } } }, apiKey: 'stub-key' });

group('stub-injection-probe', async () => {
  const stubScript = await stubPageScript();
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'stub-injection-probe',
    timeoutMs: 300000,
    initScript: stubScript + '\n' + providerInit(),
    interact: async ({ evaluate, settle }) => {
      seen.shell = await settle("globalThis.thebird && globalThis.thebird.text().includes('/workspace>')", 240000).then(() => true, () => false);
      seen.text = (await evaluate("(globalThis.thebird ? globalThis.thebird.text() : 'no thebird').slice(-300)"));
      seen.installed = await evaluate('window.__stubInstalled === true');
    },
  });
  check('the stub injection leaves the shell running on the relay', seen.shell === true, JSON.stringify(seen));
});

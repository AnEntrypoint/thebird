import { check, getRelay, group, runAt } from '../shared.mjs';

const MASK_MARK = '\u2022';

group('settings-panel', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'settings-panel',
    timeoutMs: 300000,
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 240000).catch(() => {});
      seen.startup = await evaluate("JSON.stringify({ panelHidden: document.getElementById('settings-panel').hidden, featuresCollapsed: document.getElementById('features').dataset.collapsed, alerts: document.querySelectorAll('[role=alert]').length })");
      seen.saved = await evaluate("(() => { globalThis.THEBIRD_SETTINGS.save({ apiKey: 'sk-witness-abcd1234', model: 'witness-model', gatewayChatUrl: 'https://gateway.example/v1/chat/completions' }); return JSON.stringify({ key: globalThis.THEBIRD_FX.apiKey, model: globalThis.THEBIRD_FX.model, masked: globalThis.THEBIRD_SETTINGS.get().apiKey, storedKey: localStorage.getItem('thebird.fx').includes('sk-witness-abcd1234'), inputType: document.querySelector('[data-setting=apiKey]').type }); })()");
      seen.cleared = await evaluate("(() => { globalThis.THEBIRD_SETTINGS.save({ apiKey: '' }); return JSON.stringify({ key: globalThis.THEBIRD_FX.apiKey ?? null, model: globalThis.THEBIRD_FX.model }); })()");
    },
  });
  const startup = JSON.parse(seen.startup ?? 'null');
  const saved = JSON.parse(seen.saved ?? 'null');
  const cleared = JSON.parse(seen.cleared ?? 'null');
  check('startup shows no alerts and leaves the settings panel closed and the feature cards collapsed', startup?.panelHidden === true && startup?.featuresCollapsed === '1' && startup?.alerts === 0, JSON.stringify(startup));
  check('saving applies the key and model to the next fx call without a reload', saved?.key === 'sk-witness-abcd1234' && saved?.model === 'witness-model', JSON.stringify(saved));
  check('the key is masked in the panel and stored locally', saved?.masked?.endsWith('1234') === true && !saved?.masked?.includes('sk-') && saved?.masked?.startsWith(MASK_MARK) === true && saved?.storedKey === true && saved?.inputType === 'password', JSON.stringify(saved));
  check('clearing the key keeps the model', cleared?.key === null && cleared?.model === 'witness-model', JSON.stringify(cleared));
});

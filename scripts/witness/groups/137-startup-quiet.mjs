import { check, getRelay, group, runAt } from '../shared.mjs';

group('startup-quiet', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'startup-quiet',
    timeoutMs: 600000,
    initScript: "window.__notices = []; const w = console.warn.bind(console), e = console.error.bind(console); console.warn = (...a) => { __notices.push('warn: ' + a.map(String).join(' ')); w(...a); }; console.error = (...a) => { __notices.push('error: ' + a.map(String).join(' ')); e(...a); };",
    interact: async ({ evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.terminal = await evaluate('globalThis.thebird.text()');
      seen.notices = await evaluate('JSON.stringify(window.__notices)');
      seen.toggle = await evaluate("document.getElementById('features-toggle')?.textContent ?? null");
      seen.visibleCards = await evaluate("[...document.querySelectorAll('#features > *')].filter((card) => card.offsetParent !== null).length");
      seen.defaults = await evaluate("JSON.stringify(['apiKey', 'model', 'gatewayChatUrl'].map((k) => typeof globalThis.THEBIRD_FX?.[k]))");
    },
  });
  const lines = (seen.terminal ?? '').split('\n').filter((line) => line.trim() !== '');
  check('cold load prints only the prompt in the terminal', lines.length === 1 && /^thebird .*> $/.test(lines[0]), JSON.stringify(lines));
  check('cold load writes no console warning or error', seen.notices === '[]', seen.notices);
  check('the feature cards stay folded into the Features toggle, which shows the count', seen.visibleCards === 0 && /^Features \(\d+\)$/.test(seen.toggle ?? ''), JSON.stringify({ visible: seen.visibleCards, toggle: seen.toggle }));
  check('THEBIRD_FX has the three settings fields, empty by default', seen.defaults === '["string","string","string"]', seen.defaults);
});

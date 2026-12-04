import { check, group, runAt } from '../shared.mjs';

const LIVE = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/?edge=1';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const PROMPT = 'use your tooling to make a gui that shows us how your work is progresing';

const INIT = `(() => {
  window.__statusErrors = [];
  const fetched = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const response = await fetched(input, init);
    const url = String(typeof input === 'string' ? input : input.url);
    if (url.includes('/__thebird/') && response.status >= 400) window.__statusErrors.push(response.status + ' ' + url.replace(/^https?:\\/\\/[^/]+/, ''));
    return response;
  };
})();`;

group('owner-prompt', async () => {
  const seen = {};
  await runAt(LIVE, {
    label: 'owner-prompt',
    timeoutMs: 900000,
    initScript: INIT,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await type('fx ask "' + PROMPT + '"');
      await press('Enter');
      for (let i = 0; i < 300; i++) {
        await sleep(2000);
        const text = await evaluate('globalThis.thebird.text()');
        const tail = text.split(PROMPT + '"').slice(1).join('');
        if (tail.includes('thebird /workspace> ') && tail.trim().length > 40) break;
      }
      seen.screen = await evaluate("globalThis.thebird.text().split('" + PROMPT + "\"').slice(1).join('').slice(-1500)");
      seen.statusErrors = await evaluate('JSON.stringify(window.__statusErrors)');
      seen.toolErrors = await evaluate("(globalThis.thebird.text().match(/\\berror\\b|failed|TypeError|ReferenceError/gi) ?? []).length");
    },
  });
  const statusErrors = JSON.parse(seen.statusErrors ?? '[]');
  check('the owner prompt turn completes and the terminal returns to a prompt', (seen.screen ?? '').includes('thebird /workspace>') && (seen.screen ?? '').trim().length > 40, JSON.stringify({ screenEnd: (seen.screen ?? '').slice(-400) }));
  check('no /__thebird/* request answers 4xx or 5xx during the owner prompt turn', statusErrors.length === 0, JSON.stringify({ statusErrors: statusErrors.slice(0, 10) }));
  check('the turn shows no failed tool call text', Number(seen.toolErrors ?? 0) === 0, JSON.stringify({ errorWords: seen.toolErrors, screenEnd: (seen.screen ?? '').slice(-400) }));
});

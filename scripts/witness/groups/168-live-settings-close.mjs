import { check, getRelay, group, runAt } from '../shared.mjs';

const LIVE = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const PANEL_HIDDEN = "(() => { const p = document.getElementById('settings-panel'); return p ? (p.hidden && getComputedStyle(p).display === 'none') : null; })()";
const PANEL_OPEN = "(() => { const p = document.getElementById('settings-panel'); return p ? (!p.hidden && getComputedStyle(p).display !== 'none') : null; })()";
const TERMINAL_FOCUSED = "document.activeElement !== null && document.activeElement.classList.contains('xterm-helper-textarea')";

group('live-settings-close', async () => {
  const seen = {};
  const relay = await getRelay();
  const url = process.env.FX_LIVE_URL ?? (process.env.THEBIRD_OWNER_LOCAL === '1' ? relay.url : LIVE);
  await runAt(url, {
    label: 'live-settings-close',
    timeoutMs: 600000,
    interact: async ({ press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await evaluate("document.getElementById('settings-toggle').click()");
      await sleep(400);
      seen.openedByToggle = await evaluate(PANEL_OPEN);
      await evaluate("document.querySelector('#settings-panel button[type=button]:not(#settings-toggle)') && [...document.querySelectorAll('#settings-panel button')].find((b) => b.textContent === 'Close').click()");
      await sleep(400);
      seen.closedByButton = await evaluate(PANEL_HIDDEN);
      seen.focusAfterButton = await evaluate(TERMINAL_FOCUSED);

      await evaluate("document.getElementById('settings-toggle').click()");
      await sleep(400);
      seen.reopened = await evaluate(PANEL_OPEN);
      await press('Escape');
      await sleep(400);
      seen.closedByEscape = await evaluate(PANEL_HIDDEN);
      seen.focusAfterEscape = await evaluate(TERMINAL_FOCUSED);

      await evaluate("document.getElementById('settings-toggle').click()");
      await sleep(400);
      seen.reopenedAgain = await evaluate(PANEL_OPEN);
      await evaluate("document.getElementById('terminal').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 200, clientY: 200 }))");
      await sleep(400);
      seen.closedByOutside = await evaluate(PANEL_HIDDEN);
      seen.focusAfterOutside = await evaluate(TERMINAL_FOCUSED);

      await evaluate("document.getElementById('settings-toggle').click()");
      await sleep(400);
      await evaluate("[...document.querySelectorAll('#settings-panel button')].find((b) => b.textContent === 'Save').click()");
      await sleep(1500);
      seen.closedAfterSave = await evaluate(PANEL_HIDDEN);
      seen.focusAfterSave = await evaluate(TERMINAL_FOCUSED);
    },
  });
  check('the settings panel opens from its toggle', seen.openedByToggle === true, JSON.stringify({ openedByToggle: seen.openedByToggle }));
  check('the Close button hides the panel and gives the terminal focus back', seen.closedByButton === true && seen.focusAfterButton === true, JSON.stringify({ closedByButton: seen.closedByButton, focusAfterButton: seen.focusAfterButton }));
  check('Escape hides the panel and gives the terminal focus back', seen.reopened === true && seen.closedByEscape === true && seen.focusAfterEscape === true, JSON.stringify({ reopened: seen.reopened, closedByEscape: seen.closedByEscape, focusAfterEscape: seen.focusAfterEscape }));
  check('a click outside the panel hides it and gives the terminal focus back', seen.reopenedAgain === true && seen.closedByOutside === true && seen.focusAfterOutside === true, JSON.stringify({ reopenedAgain: seen.reopenedAgain, closedByOutside: seen.closedByOutside, focusAfterOutside: seen.focusAfterOutside }));
  check('the panel stays closed after Save and the terminal has focus', seen.closedAfterSave === true && seen.focusAfterSave === true, JSON.stringify({ closedAfterSave: seen.closedAfterSave, focusAfterSave: seen.focusAfterSave }));
});

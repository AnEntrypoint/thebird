import { check, getRelay, group, runAt } from '../shared.mjs';

const LIVE = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const MARKS = ['tab-one-output', 'tab-two-output', 'tab-three-output'];

group('live-tabs', async () => {
  const relay = await getRelay();
  const url = process.env.FX_LIVE_URL ?? (process.env.THEBIRD_OWNER_LOCAL === '1' ? relay.url : LIVE);
  const seen = {};
  await runAt(url, {
    label: 'live-tabs',
    timeoutMs: 1500000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      seen.initialCount = await evaluate('globalThis.thebirdTabs ? globalThis.thebirdTabs.count() : -1');
      await type('echo ' + MARKS[0]);
      await press('Enter');
      await settle("globalThis.thebirdTabs.text(0).includes('" + MARKS[0] + "')", 120000).catch(() => {});
      for (let index = 1; index < MARKS.length; index++) {
        await evaluate('globalThis.thebirdTabs.open()');
        const started = Date.now();
        while (Date.now() - started < 540000) {
          await sleep(3000);
          if ((await evaluate("(globalThis.thebirdTabs.text(" + index + ") ?? '').includes('/workspace>')")) === true) break;
        }
        await type('echo ' + MARKS[index]);
        await press('Enter');
        await settle("globalThis.thebirdTabs.text(" + index + ").includes('" + MARKS[index] + "')", 120000).catch(() => {});
      }
      seen.count = await evaluate('globalThis.thebirdTabs.count()');
      seen.hiddenCheck = await evaluate("(() => { document.querySelector('#tabs [data-tab=\"0\"]').click(); return ['terminal', 'terminal-2', 'terminal-3'].map((id) => { const el = document.getElementById(id); return el ? el.hidden : null; }); })()");
      seen.texts = [];
      for (let index = 0; index < MARKS.length; index++) {
        await evaluate("document.querySelector('#tabs [data-tab=\"" + index + "\"]').click()");
        await sleep(800);
        seen.texts.push({
          index,
          active: await evaluate('globalThis.thebirdTabs.active()'),
          visible: await evaluate("!document.getElementById(" + JSON.stringify(index === 0 ? 'terminal' : 'terminal-' + (index + 1)) + ").hidden"),
          text: await evaluate('globalThis.thebirdTabs.text(' + index + ')'),
        });
      }
    },
  });
  const texts = seen.texts ?? [];
  const ownOnly = (entry) => {
    const own = MARKS[entry.index];
    const others = MARKS.filter((mark) => mark !== own);
    return (entry.text ?? '').includes(own) && others.every((mark) => !(entry.text ?? '').includes(mark));
  };
  check('three terminals are open, each with its own shell client, xterm and pty adapter', seen.count === 3, JSON.stringify({ initialCount: seen.initialCount, count: seen.count }));
  check('each terminal shows the command typed in it, and no other tab\'s output', texts.length === 3 && texts.every(ownOnly), JSON.stringify(texts.map((entry) => ({ index: entry.index, own: ownOnly(entry), tail: (entry.text ?? '').slice(-120) }))));
  const hidden = seen.hiddenCheck ?? [];
  check('switching tabs shows the chosen terminal and hides the others', texts.length === 3 && texts.every((entry) => entry.visible === true && entry.active === entry.index) && hidden.length === 3 && hidden[0] === false && hidden[1] === true && hidden[2] === true, JSON.stringify({ switched: texts.map((entry) => ({ index: entry.index, visible: entry.visible, active: entry.active })), hiddenWhenTabZeroActive: hidden }));
});

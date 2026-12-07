import { check, group, terminal } from '../shared.mjs';

group('npm-ctrl-c', async () => {
  const seen = {};
  await terminal([], {
    timeoutMs: 900000,
    interact: async ({ type, press, evaluate, settle }) => {
      const idle = "!document.body.dataset.busy && globalThis.thebird.text().includes('/workspace')";
      await settle("globalThis.thebird && globalThis.thebird.text().includes('/workspace>')", 240000);
      await type("printf '%s' '{\"scripts\":{\"w\":\"node -e \\\"setTimeout(()=>{},600000)\\\"\"}}' > package.json");
      await press('Enter');
      await settle(idle, 600000);
      await type('npm run w');
      await press('Enter');
      seen.running = await settle('(globalThis.THEBIRD_EDGE_INFLIGHT?.size ?? 0) >= 1', 900000);
      seen.beforePress = await evaluate("JSON.stringify({ busy: document.body.dataset.busy ?? null, focus: document.activeElement?.className ?? null, pty: globalThis.thebird.pty.state() })");
      await press('c', { ctrl: true });
      await new Promise((ok) => setTimeout(ok, 1500));
      seen.afterPress = await evaluate("JSON.stringify({ busy: document.body.dataset.busy ?? null, pty: globalThis.thebird.pty.state(), tail: globalThis.thebird.text().slice(-160) })");
      seen.idleAfterCtrlC = await settle(idle, 90000);
      seen.inflightAfterCtrlC = await evaluate('globalThis.THEBIRD_EDGE_INFLIGHT?.size ?? 0');
      seen.cancelledText = await evaluate("globalThis.thebird.text().includes('cancelled')");
      await type('echo after-cancel');
      await press('Enter');
      seen.nextCommand = await settle("globalThis.thebird.text().split('\\n').some((line) => line === 'after-cancel')", 120000);
      seen.tail = await evaluate('globalThis.thebird.text().slice(-500)');
    },
  });
  check('Ctrl-C ends the running npm run with cancelled, and the shell returns to a prompt', seen.running === true && seen.idleAfterCtrlC === true && seen.cancelledText === true, JSON.stringify({ running: seen.running, idle: seen.idleAfterCtrlC, cancelledText: seen.cancelledText, beforePress: seen.beforePress, afterPress: seen.afterPress, tail: seen.tail }));
  check('no sandbox run is left in flight after Ctrl-C (the npm process is killed)', seen.running === true && seen.inflightAfterCtrlC === 0, JSON.stringify({ inflight: seen.inflightAfterCtrlC }));
  check('the next command runs after the cancelled npm run', seen.nextCommand === true, JSON.stringify({ nextCommand: seen.nextCommand }));
});

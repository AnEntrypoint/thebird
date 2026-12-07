import { check, group, terminal } from '../shared.mjs';

group('npm-delta-sync', async () => {
  const seen = {};
  await terminal([], {
    timeoutMs: 900000,
    interact: async ({ type, press, evaluate, settle }) => {
      const idle = "!document.body.dataset.busy && globalThis.thebird.text().includes('/workspace')";
      await settle("globalThis.thebird && globalThis.thebird.text().includes('/workspace>')", 240000);
      await type('npm -v');
      await press('Enter');
      seen.first = await settle('(globalThis.THEBIRD_EDGE_SYNC ?? []).filter((entry) => entry.name === "npm").length >= 1', 600000);
      await settle(idle, 600000);
      await type('echo two > d2.txt');
      await press('Enter');
      await settle(idle, 600000);
      await type('npm -v');
      await press('Enter');
      seen.second = await settle('(globalThis.THEBIRD_EDGE_SYNC ?? []).filter((entry) => entry.name === "npm").length >= 2', 600000);
      await settle(idle, 600000);
      seen.syncs = JSON.parse(await evaluate('JSON.stringify(globalThis.THEBIRD_EDGE_SYNC ?? [])'));
      seen.screen = await evaluate('globalThis.thebird.text().slice(-700)');
    },
  });
  const [first, second] = (seen.syncs ?? []).filter((entry) => entry.name === 'npm');
  check('the first npm run sends the whole workspace (known is null)', seen.first === true && first?.known === null && first.sent >= 1, JSON.stringify({ first, syncs: seen.syncs }));
  check('a second npm run after one new file sends only that file', seen.second === true && second?.known !== null && second.sent === 1, JSON.stringify({ second, syncs: seen.syncs, screen: seen.screen }));
});

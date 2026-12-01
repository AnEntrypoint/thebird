import { check, getRelay, group, runAt } from '../shared.mjs';

const LIVE = 'https://anentrypoint.github.io/thebird/?edge=1';
const INSTALL = "mkdir -p /workspace/shellproj && cd /workspace/shellproj && echo '{\"name\":\"shellproj\",\"version\":\"1.0.0\"}' > package.json && npm install express; echo MARK-I-$?";
const REQUIRE = "cd /workspace/shellproj && ls node_modules/express/package.json && echo MARK-L-$?";

group('npm-shell-edge', async () => {
  const url = process.env.SPIKE_LIVE ? LIVE : (await getRelay()).url + '?edge=1';
  const seen = {};
  await runAt(url, {
    label: 'npm-shell-edge',
    timeoutMs: 1500000,
    interact: async ({ type, press, evaluate, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000);
      seen.edge = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 1200000);
      seen.edgeState = await evaluate('THEBIRD_EDGE.state');
      await type(INSTALL);
      await press('Enter');
      seen.install = await settle("globalThis.thebird.text().split('\\n').some((line) => line.startsWith('MARK-I-'))", 900000);
      seen.installText = await evaluate('globalThis.thebird.text()');
      await type(REQUIRE);
      await press('Enter');
      seen.require = await settle("globalThis.thebird.text().split('\\n').some((line) => line.startsWith('MARK-L-'))", 120000);
      seen.requireText = await evaluate('globalThis.thebird.text()');
    },
  });
  const lines = (text) => (text ?? '').split('\n');
  const installed = lines(seen.installText).some((line) => line.startsWith('MARK-I-0'));
  const required = lines(seen.requireText).some((line) => line.startsWith('MARK-L-0'));
  check('edge: npm install express runs through the shell on the real CLI and exits 0', seen.edgeState === 'ready' && installed, JSON.stringify({ edge: seen.edgeState, install: seen.install ?? null, tail: lines(seen.installText).slice(-12) }));
  check('edge: the shell sees express in node_modules after the install', required, JSON.stringify({ require: seen.require ?? null, tail: lines(seen.requireText).slice(-6) }));
});

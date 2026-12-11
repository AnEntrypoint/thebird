import { check, group, runAt } from '../shared.mjs';

const LIVE = 'https://anentrypoint.github.io/thebird/';
const CODE = 'const os = require("os"); console.log(Object.keys(os).join(" ")); console.log(typeof os.platform, typeof os.arch, typeof process.platform, process.platform, process.arch);';

group('live-edge-os-probe', async () => {
  const seen = {};
  await runAt(LIVE, {
    label: 'live-edge-os-probe',
    timeoutMs: 900000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await type('node -e "' + CODE.replace(/"/g, '\\"') + '"');
      await press('Enter');
      await settle("globalThis.thebird.text().split('\n').some((line) => line.includes('thebird /workspace>') && globalThis.thebird.text().length > 0 && globalThis.thebird.text().includes('undefined') || /linux/.test(globalThis.thebird.text().split('node -e').slice(1).join('')))", 300000).catch(() => {});
      seen.tail = await evaluate("globalThis.thebird.text().split('node -e').slice(1).join('node -e').slice(-1800)");
    },
  });
  check('the edge node reports os and process platform fields', /linux/.test(seen.tail ?? ''), JSON.stringify({ tail: seen.tail }));
});

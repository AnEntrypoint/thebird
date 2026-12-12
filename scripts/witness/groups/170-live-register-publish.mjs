import { check, group, runAt } from '../shared.mjs';

const LIVE = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

group('live-register-publish', async () => {
  const seen = {};
  await runAt(LIVE, {
    label: 'live-register-publish',
    timeoutMs: 600000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle("document.body.dataset.boot === 'ready'", 480000);
      await type('mkdir -p /workspace/portfolio-check && echo "<h1 id=p>portfolio check</h1>" > /workspace/portfolio-check/index.html');
      await press('Enter');
      await sleep(5000);
      seen.result = await evaluate("(async () => { const tool = (globalThis.THEBIRD_FX_TOOLS ?? []).find((t) => t.name === 'thebird_register'); if (!tool) return 'NO_TOOL'; const out = await tool.execute({ id: 'portfolio-check', title: 'Portfolio check', description: 'witness', dir: '/workspace/portfolio-check' }); return JSON.stringify(out).slice(0, 400); })()");
      seen.page = await evaluate("(async () => { const r = await fetch('sites/portfolio-check/'); return r.status + ' ' + (await r.text()).slice(0, 200); })()");
    },
  });
  const result = seen.result ?? '';
  check('the register tool publishes a folder on the static page (no Node-host error)', /sites\/portfolio-check\//.test(result) && !/unavailable on this static page/.test(result), JSON.stringify({ result }));
  check('the published site answers at sites/portfolio-check/ with the folder content', /^200 /.test(seen.page ?? '') && /portfolio check/.test(seen.page ?? ''), JSON.stringify({ page: seen.page }));
});

import { check, group, runAt, TUI_SCREEN } from '../shared.mjs';
import { PLANS } from '../../fx-corpus-plans.mjs';
import { stubPageScript } from '../../fx-stub-page.mjs';

const LIVE = 'https://anentrypoint.github.io/thebird/';
const plansToRun = () => Object.entries(PLANS).filter(([id]) => !process.env.CORPUS_ONLY || process.env.CORPUS_ONLY.split(',').includes(id));
const providerInit = () => 'window.THEBIRD_FX = ' + JSON.stringify({ model: 'stub/model', provider: { name: 'stubo', protocol: 'openai-chat-completions', baseUrl: 'https://stub.invalid/v1', models: { 'stub/model': { contextWindow: 200000, maxOutputTokens: 8192, supportsToolUse: true } } } }) + ';';

group('fx-corpus-deployed', async () => {
  const stubScript = await stubPageScript();
  const results = {};
  for (const [id, plan] of plansToRun()) {
    const seen = { welcome: false, screen: '' };
    const banner = "['Welcome to fx', 'Run /help for commands'].some((banner) => globalThis.thebird.text().includes(banner))";
    const run = await runAt(LIVE, {
      label: 'deployed-' + id,
      timeoutMs: 900000,
      initScript: stubScript + '\n' + providerInit(),
      interact: async ({ type, press, evaluate, settle }) => {
        const started = Date.now();
        seen.shell = await settle("globalThis.thebird && globalThis.thebird.text().includes('/workspace>')", 240000);
        await settle("['ready','failed'].includes(document.body.dataset.edge)", 600000).catch(() => {});
        seen.shellMs = Date.now() - started;
        await type('fx');
        await press('Enter');
        await settle(banner + " || globalThis.thebird.text().includes('fx exited with status')", 90000);
        seen.welcome = await evaluate(banner);
        seen.welcomeMs = Date.now() - started;
        if (!seen.welcome) {
          seen.screen = await evaluate(TUI_SCREEN);
          return;
        }
        await type('[plan:' + id + '] run the plan');
        const asked = Date.now();
        await press('Enter');
        await settle("globalThis.thebird.text().includes('" + plan.answer + "') || globalThis.thebird.text().includes('fx exited with status')", 600000);
        seen.answerMs = Date.now() - asked;
        seen.edgeState = await evaluate("JSON.stringify({ state: window.THEBIRD_EDGE?.state ?? null, error: window.THEBIRD_EDGE?.error ?? null, stack: window.THEBIRD_EDGE?.errorStack ?? null, fetchSource: String(window.fetch).slice(0, 500), fetchName: window.fetch?.name ?? null, bashCalls: (window.THEBIRD_FX_JOURNAL ?? []).filter((e) => e.type === 'bash.call' || e.type === 'bash.stage' || e.type === 'bash.edge' || e.type === 'edge.hop' || e.type === 'edge.reset').slice(0, 60) })");
        seen.screen = await evaluate(TUI_SCREEN);
        seen.records = await evaluate('JSON.stringify(window.__stubRecords ?? [])');
        if (plan.checkPage) {
          await evaluate('globalThis.__pageCheck = null; ' + plan.checkPage + '; 0');
          await settle('globalThis.__pageCheck !== null', 60000);
          seen.page = await evaluate('globalThis.__pageCheck');
        }
        seen.stub = await evaluate("JSON.stringify({ installed: window.__stubInstalled === true, fetchLog: window.__fetchLog ?? [], fetch: String(window.fetch).slice(0, 80) })");
        console.log('FX-STUB ' + seen.stub);
      },
    });
    const records = JSON.parse(seen.records ?? '[]');
    seen.bad = (run.logs ?? []).filter((line) => / net-response /.test(line) && line.includes('__thebird') && Number(line.split(' ')[4]) >= 400).map((line) => line.slice(0, 200));
    const last = records.at(-1);
    results[id] = { ...seen, tools: last?.toolMessages ?? [], requests: records.length };
  }
  for (const [id, plan] of plansToRun()) {
    const result = results[id];
    const missing = plan.steps.map((step, index) => ({ index, missing: step.expect.filter((text) => !(result.tools[index] ?? '').includes(text)) })).filter((entry) => entry.missing.length > 0);
    const answered = result.screen.includes(plan.answer);
    check('deployed site: fx runs the ' + id + ' plan: every step shows its expected output, and the answer prints', result.welcome && answered && missing.length === 0 && result.tools.length === plan.steps.length, JSON.stringify({ shell: result.shell, welcome: result.welcome, answered, requests: result.requests, missing, tools: result.tools.map((text) => text.slice(0, 200)), tail: result.screen.split('\\n').filter((line) => line.trim()).slice(-6) }));
    check('deployed site: no __thebird request answers 4xx during the ' + id + ' plan', (results[id].bad ?? []).length === 0, JSON.stringify(results[id].bad ?? []));
    check('deployed site: timing for the ' + id + ' plan', true, JSON.stringify({ shellMs: result.shellMs, welcomeMs: result.welcomeMs, answerMs: result.answerMs, edgeState: result.edgeState ?? null }));
    if (plan.checkPage) {
      const page = JSON.parse(result.page ?? 'null') ?? {};
      check('deployed site: the ' + id + ' page is served at sites/showcase/ and shown in the web servers panel', page.served === true && page.shell === true, JSON.stringify(page));
    }
  }
});

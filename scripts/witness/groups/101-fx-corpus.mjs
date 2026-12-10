import { check, getRelay, group, terminal, TUI_SCREEN } from '../shared.mjs';
import { startFxStubOpenAi } from '../../fx-stub-openai.mjs';
import { PLANS } from '../../fx-corpus-plans.mjs';

const providerInit = (baseUrl) => 'window.THEBIRD_FX = ' + JSON.stringify({ model: 'stub/model', provider: { name: 'stubo', protocol: 'openai-chat-completions', baseUrl, models: { 'stub/model': { contextWindow: 200000, maxOutputTokens: 8192, supportsToolUse: true } } } }) + ';';

group('fx-corpus', async () => {
  const stub = await startFxStubOpenAi();
  const relay = await getRelay();
  const baseUrl = relay.url + '__thebird/port/' + stub.port + '/v1';
  const results = {};
  for (const [id, plan] of Object.entries(PLANS)) {
    const before = stub.streams.length;
    const seen = { welcome: false, screen: '' };
    const banner = "['Welcome to fx', 'Run /help for commands'].some((banner) => globalThis.thebird.text().includes(banner))";
    await terminal([], {
      initScript: providerInit(baseUrl),
      interact: async ({ type, press, evaluate, settle }) => {
        await type('fx');
        await press('Enter');
        await settle(banner + " || globalThis.thebird.text().includes('fx exited with status')", 60000);
        seen.welcome = await evaluate(banner);
        if (!seen.welcome) {
          seen.screen = await evaluate(TUI_SCREEN);
          return;
        }
        await type('[plan:' + id + '] run the plan');
        await press('Enter');
        await settle("globalThis.thebird.text().includes('" + plan.answer + "') || globalThis.thebird.text().includes('fx exited with status')", 600000);
        seen.screen = await evaluate(TUI_SCREEN);
        seen.journal = await evaluate("JSON.stringify((globalThis.THEBIRD_FX_JOURNAL ?? []).filter((e) => /^bash/.test(e.type)).slice(-40).map((e) => ({ t: e.type, at: e.at, ms: e.ms ?? null, stage: e.stage ?? null, hop: e.hop ?? null, outcome: e.outcome ?? null, command: (e.command ?? '').slice(0, 60) })))");
        console.log('PLAN_JOURNAL ' + id + ' ' + seen.journal);
        console.log('PLAN_SCREEN ' + id + ' ' + JSON.stringify(seen.screen.split('\n').filter((line) => line.trim()).slice(-12)));
        if (plan.checkPage) {
          await evaluate('globalThis.__pageCheck = null; ' + plan.checkPage + '; 0');
          await settle('globalThis.__pageCheck !== null', 60000);
          seen.page = await evaluate('globalThis.__pageCheck');
        }
      },
    });
    const streams = stub.streams.slice(before);
    const last = streams.at(-1);
    results[id] = { ...seen, requests: streams.length, tools: last?.toolMessages ?? [] };
  }
  await stub.close();
  for (const [id, plan] of Object.entries(PLANS)) {
    const result = results[id];
    const missing = plan.steps.map((step, index) => ({ index, missing: step.expect.filter((text) => !(result.tools[index] ?? '').includes(text)) })).filter((entry) => entry.missing.length > 0);
    const answered = result.screen.includes(plan.answer);
    check('fx runs the ' + id + ' plan in the page: every step shows its expected output, and the answer prints', result.welcome && answered && missing.length === 0 && result.tools.length === plan.steps.length, JSON.stringify({ welcome: result.welcome, answered, requests: result.requests, missing, tools: result.tools.map((text) => text.slice(0, 240)), tail: result.screen.split('\n').filter((line) => line.trim()).slice(-6), journal: result.journal ?? null }));
    if (plan.checkPage) {
      const page = JSON.parse(result.page ?? 'null') ?? {};
      check('the ' + id + ' page is served at sites/showcase/ and shown in the web servers panel', page.served === true && page.shell === true, JSON.stringify(page));
    }
  }
});

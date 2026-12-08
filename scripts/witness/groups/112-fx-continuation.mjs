import { check, getRelay, group, runAt, TUI_SCREEN } from '../shared.mjs';
import { stubPageScript } from '../../fx-stub-page.mjs';

const LIVE = 'https://anentrypoint.github.io/thebird/';
const OK_FLOW = process.env.CONT_OK === '1';
const FIRST = OK_FLOW ? '[cut:none] build it' : '[cut:mid-call] build it';
const RESEND = '[cut:none] build it again';
const ANSWER = 'tool-result=seen';
const FAILED = ['incomplete stream', 'Connection interrupted', 'next try in', 'request failed'];
const providerInit = () => 'window.THEBIRD_FX = ' + JSON.stringify({ model: 'stub/model', provider: { name: 'stubo', protocol: 'openai-chat-completions', baseUrl: 'https://stub.invalid/v1', models: { 'stub/model': { contextWindow: 200000, maxOutputTokens: 8192 } } }, apiKey: 'stub-key' });

group('fx-continuation', async () => {
  const stubScript = await stubPageScript();
  const url = process.env.SPIKE_LIVE ? LIVE : (await getRelay()).url;
  const seen = {};
  const banner = "['Welcome to fx', 'Run /help for commands'].some((banner) => globalThis.thebird.text().includes(banner))";
  await runAt(url, {
    label: 'fx-continuation',
    timeoutMs: 1500000,
    initScript: stubScript + '\n' + providerInit(),
    interact: async ({ type, press, evaluate, settle }) => {
      seen.shell = await settle("globalThis.thebird && globalThis.thebird.text().includes('/workspace>')", 240000);
      await type('fx');
      await press('Enter');
      await settle(banner, 300000).catch(async () => {
        seen.bannerTimeout = await evaluate('globalThis.thebird.text().slice(-1200)');
      });
      seen.welcome = await evaluate(banner);
      if (!seen.welcome) return;
      await type(FIRST);
      await press('Enter');
      if (OK_FLOW) {
        await settle("(" + TUI_SCREEN + ").includes('" + ANSWER + "')", 300000);
      } else {
        await settle("['" + FAILED.join("', '") + "'].some((text) => globalThis.thebird.text().includes(text))", 300000);
        await press('c', { ctrl: true });
        await settle("globalThis.thebird.text().trimEnd().endsWith('thebird /workspace>')", 120000);
        await type('fx');
        await press('Enter');
        await settle('(' + banner + ') || (' + TUI_SCREEN + ').includes(\'┃\')', 300000);
      }
      await type('[cut:none] build it again');
      await press('Enter');
      seen.resendAnswered = await settle("(" + TUI_SCREEN + ").split('" + ANSWER + "').length > " + (OK_FLOW ? 2 : 1), 300000);
      seen.screen = await evaluate(TUI_SCREEN);
      seen.journal = await evaluate("JSON.stringify((globalThis.THEBIRD_FX_JOURNAL ?? []).filter((e) => /^(bash|edge|provider|ask|model|session|tui)/.test(e.type)).map((e) => ({ t: e.type, at: e.at, ms: e.ms, hop: e.hop ?? e.stage ?? null, outcome: e.outcome ?? null, command: (e.command ?? '').slice(0, 70), id: e.id, revision: e.revision, found: e.found, args: e.args, stored: e.stored, count: e.count })).slice(-40))");
      seen.records = await evaluate('JSON.stringify(window.__stubRecords ?? [])');
    },
  });
  const records = JSON.parse(seen.records ?? '[]');
  const last = records.at(-1) ?? { messages: [] };
  const messages = last.messages ?? [];
  const firstIndex = messages.findIndex((message) => message.role === 'user' && message.text.includes(FIRST));
  const resendIndex = messages.findIndex((message) => message.role === 'user' && message.text.includes(RESEND));
  const partial = firstIndex >= 0 ? messages.slice(firstIndex + 1, resendIndex < 0 ? undefined : resendIndex).filter((message) => message.role !== 'user') : [];
  const rawCalls = messages.filter((message) => message.role === 'assistant' || message.role === 'tool').map((message) => JSON.stringify(message).slice(0, 700));
  const summary = JSON.stringify({ rawCalls,  shell: seen.shell, welcome: seen.welcome ?? null, resendAnswered: seen.resendAnswered ?? null, requests: records.length, roles: messages.map((message) => message.role + (message.toolCalls ? '+tools' : '') + ':' + message.text.slice(0, 40)) });
  check('the resent request includes the first prompt: the model sees the earlier turn', seen.welcome === true && firstIndex >= 0 && resendIndex > firstIndex, summary);
  check('the resent request includes the cancelled turn\'s partial: the assistant output from the cut turn', partial.length > 0, JSON.stringify({ partial, summary }));
  check('the resend is answered after the Ctrl-C', seen.resendAnswered === true, JSON.stringify({ tail: (seen.screen ?? '').split('\n').filter((line) => line.trim()).slice(-6), journal: seen.journal ?? null }));
});

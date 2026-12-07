import { check, getRelay, group, terminal, TUI_SCREEN } from '../shared.mjs';
import { startFxStubOpenAi } from '../../fx-stub-openai.mjs';

const providerInit = (baseUrl) => 'window.THEBIRD_FX = ' + JSON.stringify({ model: 'stub/model', provider: { name: 'stubo', protocol: 'openai-chat-completions', baseUrl, models: { 'stub/model': { contextWindow: 200000, maxOutputTokens: 8192 } } }, apiKey: 'stub-key' });

const ANSWER = 'tool-result=seen';
const FAILED = ['incomplete stream', 'Connection interrupted', 'next try in', 'request failed'];
const CANCELLED = 'request failed: cancelled';

group('fx-resend-after-failure', async () => {
  const stub = await startFxStubOpenAi();
  const relay = await getRelay();
  const baseUrl = relay.url + '__thebird/port/' + stub.port + '/v1';
  const seen = {};
  const banner = "['Welcome to fx', 'Run /help for commands'].some((banner) => globalThis.thebird.text().includes(banner))";
  await terminal([], {
    initScript: providerInit(baseUrl),
    interact: async ({ type, press, evaluate, settle }) => {
      await type('fx');
      await press('Enter');
      await settle(banner, 120000).catch(async () => {
        seen.bannerTimeout = await evaluate('globalThis.thebird.text().slice(-1200)');
      });
      seen.welcome = await evaluate(banner);
      check('fx prints its welcome banner in the terminal after fx is typed', seen.welcome === true, JSON.stringify({ terminalTail: seen.bannerTimeout ?? null }));
      if (!seen.welcome) return;
      await type('[cut:mid-call] build it');
      await press('Enter');
      await settle("['" + FAILED.join("', '") + "'].some((text) => globalThis.thebird.text().includes(text))", 240000);
      seen.failedScreen = await evaluate(TUI_SCREEN);
      await settle("globalThis.thebird.text().includes('" + ANSWER + "') || globalThis.thebird.text().includes('" + CANCELLED + "')", 120000).catch(() => {});
      await press('c', { ctrl: true });
      await new Promise((resolve) => setTimeout(resolve, 5000));
      seen.afterCancel = await evaluate(TUI_SCREEN);
      await type('[cut:none] build it again');
      await press('Enter');
      seen.resendAnswered = await settle("globalThis.thebird.text().split('" + ANSWER + "').length > 1", 240000).then(() => true, () => false);
      seen.resendScreen = await evaluate(TUI_SCREEN);
    },
  });
  await stub.close();
  const screenOf = (name) => seen[name] ?? '';
  check('after Ctrl-C the TUI shows no request failed: cancelled, and a resent prompt is answered', seen.welcome === true && seen.resendAnswered === true && !screenOf('afterCancel').includes(CANCELLED) && !screenOf('resendScreen').includes(CANCELLED), JSON.stringify({ welcome: seen.welcome ?? null, resendAnswered: seen.resendAnswered ?? null, cancelledAfterCtrlC: screenOf('afterCancel').includes(CANCELLED), cancelledAfterResend: screenOf('resendScreen').includes(CANCELLED), tail: screenOf('resendScreen').split('\n').filter((line) => line.trim()).slice(-8) }));
});

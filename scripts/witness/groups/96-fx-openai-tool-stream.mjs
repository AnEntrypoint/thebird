import { check, getRelay, group, terminal, TUI_SCREEN } from '../shared.mjs';
import { startFxStubOpenAi } from '../../fx-stub-openai.mjs';

const providerInit = (baseUrl) => 'window.THEBIRD_FX = ' + JSON.stringify({ model: 'stub/model', provider: { name: 'stubo', protocol: 'openai-chat-completions', baseUrl, models: { 'stub/model': { contextWindow: 200000, maxOutputTokens: 8192, supportsToolUse: true } } } }) + ';';

const INCOMPLETE = 'incomplete stream';
const INTERRUPTED = 'Connection interrupted';
const ANSWER = 'tool-result=seen';

group('fx-openai-tool-stream', async () => {
  const stub = await startFxStubOpenAi();
  const relay = await getRelay();
  const baseUrl = relay.url + '__thebird/port/' + stub.port + '/v1';
  const cases = {};
  const runCase = async (mode, waitMs) => {
    const before = stub.streams.length;
    const result = { welcome: false, screen: '' };
    const banner = "['Welcome to fx', 'Run /help for commands'].some((banner) => globalThis.thebird.text().includes(banner))";
    await terminal([], {
      initScript: providerInit(baseUrl),
      interact: async ({ type, press, evaluate, settle }) => {
        await type('fx');
        await press('Enter');
        await settle(banner + " || globalThis.thebird.text().includes('fx exited with status')", 60000);
        result.welcome = await evaluate(banner);
        if (!result.welcome) {
          result.screen = await evaluate(TUI_SCREEN);
          return;
        }
        await type('[cut:' + mode + '] build it');
        await press('Enter');
        await settle("['" + ANSWER + "', '" + INCOMPLETE + "', '" + INTERRUPTED + "'].some((text) => globalThis.thebird.text().includes(text))", waitMs);
        result.screen = await evaluate(TUI_SCREEN);
      },
    });
    result.stream = stub.streams.slice(before);
    cases[mode] = result;
  };
  await runCase('none', 240000);
  await runCase('after-finish', 240000);
  await runCase('mid-call', 240000);
  await stub.close();

  const has = (mode, text) => cases[mode].screen.includes(text);
  const summary = (mode) => JSON.stringify({ welcome: cases[mode].welcome, stream: cases[mode].stream, tail: cases[mode].screen.split('\n').filter((line) => line.trim()).slice(-6) });
  check('fx completes a tool-call turn against an OpenAI-compatible stream: the tool result reaches the model and the answer prints, with no incomplete stream and no interrupted tool call', cases.none.welcome && has('none', ANSWER) && !has('none', INCOMPLETE) && !has('none', INTERRUPTED), summary('none'));
  check('a stream that ends after its finish_reason, without [DONE], completes the turn', cases['after-finish'].welcome && has('after-finish', ANSWER) && !has('after-finish', INCOMPLETE), summary('after-finish'));
  check('a stream cut inside a tool call is reported as an error and does not stop the shell', cases['mid-call'].welcome && (has('mid-call', INCOMPLETE) || has('mid-call', INTERRUPTED)) && !has('mid-call', ANSWER), summary('mid-call'));
});

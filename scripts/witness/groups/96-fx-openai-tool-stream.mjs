import { check, getRelay, group, terminal, TUI_SCREEN } from '../shared.mjs';
import { startFxStubOpenAi } from '../../fx-stub-openai.mjs';

const providerInit = (baseUrl) => 'window.THEBIRD_FX = ' + JSON.stringify({ model: 'stub/model', provider: { name: 'stubo', protocol: 'openai-chat-completions', baseUrl, models: { 'stub/model': { contextWindow: 200000, maxOutputTokens: 8192, supportsToolUse: true } } } }) + ';';

const INCOMPLETE = 'incomplete stream';
const INTERRUPTED = 'Connection interrupted';
const ANSWER = 'tool-result=seen';
const GATEWAY_RETRY = 'next try in';
const QUIET_MS = 30000;

group('fx-openai-tool-stream', async () => {
  const stub = await startFxStubOpenAi();
  const relay = await getRelay();
  const baseUrl = relay.url + '__thebird/port/' + stub.port + '/v1';
  const cases = {};
  const runCase = async (mode, waitMs) => {
    const before = stub.streams.length;
    const result = { welcome: false, screen: '' };
    const banner = "['Welcome to fx', 'Run /help for commands'].some((banner) => globalThis.thebird.text().includes(banner))";
    const run = await terminal([], {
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
        await settle("['" + ANSWER + "', '" + INCOMPLETE + "', '" + INTERRUPTED + "', '" + GATEWAY_RETRY + "'].some((text) => globalThis.thebird.text().includes(text))", waitMs);
        result.screen = await evaluate(TUI_SCREEN);
        result.card = await evaluate("(document.getElementById('features')?.textContent ?? '')");
        if (mode === 'mid-call') {
          await press('c', { ctrl: true });
          const atCtrlC = stub.streams.length;
          await new Promise((resolve) => setTimeout(resolve, QUIET_MS));
          result.retriesAfterCtrlC = stub.streams.length - atCtrlC;
          result.screenAfterCtrlC = await evaluate(TUI_SCREEN);
        }
      },
    });
    result.invalidOsc = run.logs.filter((line) => line.includes('invalid OSC')).length;
    if (!result.welcome) {
      console.log('FX-LAUNCH-BEGIN ' + mode);
      for (const line of run.logs) console.log('FX-LAUNCH ' + line.slice(0, 600));
      console.log('FX-LAUNCH-SCREEN ' + JSON.stringify(result.screen));
      console.log('FX-LAUNCH-END');
    }
    result.stream = stub.streams.slice(before);
    cases[mode] = result;
  };
  await runCase('none', 240000);
  await runCase('after-finish', 240000);
  await runCase('mid-call', 240000);
  await stub.close();

  const has = (mode, text) => cases[mode].screen.includes(text);
  const summary = (mode) => JSON.stringify({ welcome: cases[mode].welcome, stream: cases[mode].stream, retriesAfterCtrlC: cases[mode].retriesAfterCtrlC, tail: (cases[mode].screen ?? '').split('\n').filter((line) => line.trim()).slice(-6) });
  check('fx completes a tool-call turn against an OpenAI-compatible stream: the tool result reaches the model and the answer prints, with no incomplete stream and no interrupted tool call', cases.none.welcome && has('none', ANSWER) && !has('none', INCOMPLETE) && !has('none', INTERRUPTED), summary('none'));
  check('a stream that ends after its finish_reason, without [DONE], completes the turn', cases['after-finish'].welcome && has('after-finish', ANSWER) && !has('after-finish', INCOMPLETE), summary('after-finish'));
  check('a stream cut inside a tool call is reported as an error, not a silent stop', cases['mid-call'].welcome && (has('mid-call', INCOMPLETE) || has('mid-call', INTERRUPTED) || has('mid-call', GATEWAY_RETRY)), summary('mid-call'));
  check('Ctrl-C ends the mid-call retry loop: no further request to the stub in 30 s after it', cases['mid-call'].welcome && cases['mid-call'].retriesAfterCtrlC === 0, summary('mid-call'));
  check('the OSC 7501 program status reaches the page: the fx-program card shows an fx state and no invalid OSC warning is logged', ['none', 'after-finish', 'mid-call'].every((mode) => cases[mode].invalidOsc === 0) && /fx: (idle|working|done|error|blocked)/.test(cases.none.card), JSON.stringify({ card: cases.none.card.slice(0, 200), invalidOsc: ['none', 'after-finish', 'mid-call'].map((mode) => cases[mode].invalidOsc) }));
});

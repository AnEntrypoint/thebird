import { PLANS } from './fx-corpus-plans.mjs';

export const CORS_HEADERS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };

export const contentText = (content) => (typeof content === 'string' ? content : Array.isArray(content) ? content.map((part) => part?.text ?? '').join(' ') : '');

const lastUserIndex = (messages) => messages.map((message) => message?.role).lastIndexOf('user');

export const lastUserText = (messages) => contentText(messages[lastUserIndex(messages)]?.content);

export const answered = (messages) => messages.slice(lastUserIndex(messages) + 1).some((message) => message?.role === 'tool');

export const cutMode = (text) => text.match(/\[cut:([\w-]+)\]/)?.[1] ?? 'none';

const chunk = (delta, finishReason = null) => ({ id: 'chatcmpl-stub', object: 'chat.completion.chunk', created: 0, model: 'stub/model', choices: [{ index: 0, delta, finish_reason: finishReason }] });

export const frame = (value) => `data: ${JSON.stringify(value)}\n\n`;

export function plan({ messages, tools }) {
  const planId = lastUserText(messages).match(/\[plan:([\w-]+)\]/)?.[1];
  if (planId && PLANS[planId]) {
    const { steps, answer } = PLANS[planId];
    const done = messages.slice(lastUserIndex(messages) + 1).filter((message) => message?.role === 'tool').length;
    if (done < steps.length) {
      const step = steps[done];
      const toolName = step.tool ?? 'bash';
      const name = tools.find((tool) => (tool.function?.name ?? tool.name) === toolName)?.function?.name ?? toolName;
      const args = step.args ?? { command: step.command };
      return { frames: [chunk({ role: 'assistant', tool_calls: [{ index: 0, id: 'call_plan_' + done, type: 'function', function: { name, arguments: JSON.stringify(args) } }] }), chunk({}, 'tool_calls')], mode: 'plan' };
    }
    return { frames: [chunk({ role: 'assistant', content: answer }), chunk({}, 'stop')], mode: 'answer' };
  }
  if (answered(messages)) {
    return { frames: [chunk({ role: 'assistant', content: 'tool-result=seen' }), chunk({}, 'stop')], mode: 'answer' };
  }
  const name = tools[0]?.function?.name ?? tools[0]?.name ?? 'thebird_ports';
  const argumentFragments = name === 'run_code' ? ['{"body"', ':"return 3;"}'] : ['{"lines"', ':3}'];
  return {
    frames: [
      chunk({ role: 'assistant', tool_calls: [{ index: 0, id: 'call_stub_1', type: 'function', function: { name, arguments: '' } }] }),
      chunk({ tool_calls: [{ index: 0, function: { arguments: argumentFragments[0] } }] }),
      chunk({ tool_calls: [{ index: 0, function: { arguments: argumentFragments[1] } }] }),
      chunk({}, 'tool_calls'),
    ],
    mode: cutMode(lastUserText(messages)),
  };
}


export function streamFor({ messages, tools }) {
  const { frames, mode } = plan({ messages, tools });
  const cutMidCall = mode === 'mid-call' && frames.length > 2;
  if (cutMidCall) return { frames: frames.slice(0, 2), mode, done: false, cut: true };
  const done = mode !== 'after-finish' && mode !== 'answer';
  return { frames, mode, done, cut: false };
}

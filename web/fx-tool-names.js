const MAX_NAME_BYTES = 128;
const VALID_NAME = /^[A-Za-z0-9_.-]+$/;

export const cleanToolName = (name) => {
  if (name.length === 0 || (VALID_NAME.test(name) && name.length <= MAX_NAME_BYTES)) return name;
  const cleaned = name.replace(/[^A-Za-z0-9_.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, MAX_NAME_BYTES);
  return cleaned || 'unknown_tool';
};

export const cleanSseLine = (line, onRewrite = () => {}) => {
  if (!line.startsWith('data:')) return line;
  const body = line.slice(5).trim();
  if (!body.startsWith('{')) return line;
  let event;
  try { event = JSON.parse(body); } catch { return line; }
  let changed = false;
  for (const choice of event.choices ?? []) {
    for (const call of choice?.delta?.tool_calls ?? []) {
      const name = call?.function?.name;
      if (typeof name !== 'string') continue;
      const cleaned = cleanToolName(name);
      if (cleaned !== name) {
        onRewrite(name, cleaned);
        call.function.name = cleaned;
        changed = true;
      }
    }
  }
  if (!changed) return line;
  const ending = line.endsWith('\r\n') ? '\r\n' : line.endsWith('\n') ? '\n' : '';
  return 'data: ' + JSON.stringify(event) + ending;
};

export const cleanedResponse = (response, onRewrite = () => {}) => {
  if (!response.body) return response;
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let pending = '';
  const transform = new TransformStream({
    transform(chunk, controller) {
      pending += decoder.decode(chunk, { stream: true });
      let cut = pending.indexOf('\n');
      while (cut >= 0) {
        controller.enqueue(encoder.encode(cleanSseLine(pending.slice(0, cut + 1), onRewrite)));
        pending = pending.slice(cut + 1);
        cut = pending.indexOf('\n');
      }
    },
    flush(controller) {
      pending += decoder.decode();
      if (pending.length > 0) controller.enqueue(encoder.encode(cleanSseLine(pending, onRewrite)));
      pending = '';
    },
  });
  return new Response(response.body.pipeThrough(transform), { status: response.status, statusText: response.statusText, headers: response.headers });
};

export const repairHistoryBody = (text, onDrop = () => {}) => {
  let body;
  try { body = JSON.parse(text); } catch { return text; }
  if (!body || !Array.isArray(body.messages)) return text;
  const dropped = new Set();
  const kept = [];
  for (const message of body.messages) {
    if (message?.role === 'tool' && dropped.has(message.tool_call_id)) continue;
    if (message?.role === 'assistant' && Array.isArray(message.tool_calls)) {
      const broken = message.tool_calls.filter((call) => { try { JSON.parse(call?.function?.arguments ?? '{}'); return false; } catch { return true; } });
      if (broken.length > 0) {
        for (const call of broken) { dropped.add(call.id); onDrop(call.function?.name ?? '', call.id); }
        const rest = message.tool_calls.filter((call) => !broken.includes(call));
        if (rest.length === 0 && !message.content) continue;
        kept.push({ ...message, tool_calls: rest.length ? rest : undefined });
        continue;
      }
    }
    kept.push(message);
  }
  body.messages = kept;
  return JSON.stringify(body);
};

export const ensureMaxTokens = (text, minimum = 524288) => {
  let body;
  try { body = JSON.parse(text); } catch { return text; }
  if (!body || typeof body !== 'object' || !Array.isArray(body.messages)) return text;
  const current = Number(body.max_tokens ?? body.max_completion_tokens ?? 0);
  if (current >= minimum) return text;
  body.max_tokens = minimum;
  if ('max_completion_tokens' in body) body.max_completion_tokens = Math.max(minimum, Number(body.max_completion_tokens) || 0);
  return JSON.stringify(body);
};

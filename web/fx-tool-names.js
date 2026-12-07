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

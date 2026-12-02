export const PROGRAM_OK = 0;
export const PROGRAM_CANCELLED = 130;
export const PROGRAM_TIMED_OUT = 124;

export async function runProgram(source, cwd, { signal, timeoutMs, builtin } = {}) {
  const lines = [];
  const realLog = console.log;
  const realError = console.error;
  const emit = (...parts) => lines.push(parts.map((part) => (typeof part === 'string' ? part : JSON.stringify(part))).join(' ') + '\n');
  console.log = emit;
  console.error = emit;
  const bridge = {
    send(message) {
      const request = JSON.parse(message);
      Promise.resolve(builtin ? builtin(request.name, request.argv ?? [], { cwd }) : '').then(
        (out) => bridge.onResult?.({ id: request.id, out: typeof out === 'string' ? out : JSON.stringify(out) }),
        (error) => bridge.onResult?.({ id: request.id, out: JSON.stringify({ error: String(error?.message ?? error) }) }),
      );
    },
    onResult: null,
  };
  const clock = timeoutMs ? setTimeout(() => signal?.dispatchEvent?.(new Event('abort')), timeoutMs) : null;
  let status = PROGRAM_OK;
  let cancelled = signal?.aborted === true;
  const onAbort = () => { cancelled = true; };
  signal?.addEventListener?.('abort', onAbort, { once: true });
  try {
    if (cancelled) status = PROGRAM_CANCELLED;
    else {
      const run = new Function('__thebirdBridge', 'cwd', `return (async () => {\n${source}\n})();`);
      await run(bridge, cwd);
    }
  } catch (error) {
    lines.push(String(error?.message ?? error) + '\n');
    status = 1;
  } finally {
    clearTimeout(clock);
    signal?.removeEventListener?.('abort', onAbort);
    console.log = realLog;
    console.error = realError;
  }
  if (cancelled) status = PROGRAM_CANCELLED;
  return { output: lines.join(''), status };
}

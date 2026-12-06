import { check, group, terminal } from '../shared.mjs';

group('command-latency', async () => {
  const seen = {};
  await terminal([], {
    timeoutMs: 900000,
    interact: async ({ type, press, evaluate, settle, waitFor }) => {
      const submit = async (line) => {
        await type(line);
        await press('Enter');
      };
      const completed = (line) => `globalThis.thebird.pty.timings().some((entry) => entry.command === ${JSON.stringify(line)})`;
      const timingFor = async (line) => JSON.parse(await evaluate(`JSON.stringify(globalThis.thebird.pty.timings().filter((entry) => entry.command === ${JSON.stringify(line)}).at(-1) ?? null)`));
      seen.shell = await settle('!!document.body.dataset.shellMs', 600000);
      seen.shellMs = Number(await evaluate('document.body.dataset.shellMs'));
      seen.edgeStartMs = Number(await evaluate('window.THEBIRD_EDGE?.marks?.start ?? -1'));
      await submit('cd /workspace');
      seen.cdDone = await waitFor(completed('cd /workspace'), 30000).then(() => true, () => false);
      seen.edgeAtCd = await evaluate('window.THEBIRD_EDGE?.state ?? null');
      seen.cdTiming = await timingFor('cd /workspace');
      seen.promptAfterCd = await evaluate('globalThis.thebird.pty.state().prompt');
      seen.edgeReady = await settle("['ready', 'failed'].includes(window.THEBIRD_EDGE?.state)", 180000).then(() => true, () => false);
      seen.edgeState = await evaluate('window.THEBIRD_EDGE?.state ?? null');
      await submit('pwd');
      seen.pwdDone = await waitFor(completed('pwd'), 60000).then(() => true, () => false);
      seen.pwdTiming = await timingFor('pwd');
      seen.marks = JSON.parse(await evaluate('JSON.stringify(window.THEBIRD_EDGE?.marks ?? null)'));
      seen.prewarm = JSON.parse(await evaluate('JSON.stringify(window.THEBIRD_EDGE?.prewarm ?? null)'));
      seen.prewarmMs = await evaluate('document.body.dataset.edgePrewarmMs ?? null');
      seen.firstCommandMs = await evaluate('document.body.dataset.firstCommandMs ?? null');
      seen.tail = await evaluate('globalThis.thebird.text().slice(-300)');
    },
  });
  check('the first cd answers in the shell without waiting for the edge engine', seen.cdDone === true && seen.promptAfterCd === 'thebird /workspace> ' && (seen.cdTiming?.ms ?? Infinity) < 1000, JSON.stringify({ cd: seen.cdTiming, edgeAtCd: seen.edgeAtCd, shellMs: seen.shellMs, edgeStartMs: seen.edgeStartMs }));
  check('the edge engine is prewarmed from the terminal start and reaches ready', seen.edgeReady === true && seen.edgeState === 'ready' && seen.marks?.start >= 0 && seen.marks.start <= seen.shellMs + 1500 && seen.prewarmMs !== null, JSON.stringify({ shellMs: seen.shellMs, edgeStartMs: seen.edgeStartMs, marks: seen.marks, prewarm: seen.prewarm, prewarmMs: seen.prewarmMs }));
  check('the first sandbox command after the prewarm answers quickly', seen.pwdDone === true && (seen.pwdTiming?.ms ?? Infinity) < 5000, JSON.stringify({ pwd: seen.pwdTiming, firstCommandMs: seen.firstCommandMs, tail: seen.tail }));
});

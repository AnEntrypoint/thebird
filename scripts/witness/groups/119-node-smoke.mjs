import { check, group, terminal, TUI_SCREEN } from '../shared.mjs';

group('node-smoke', async () => {
  const seen = {};
  const PROMPT_COUNT = "(() => { const b = globalThis.thebird.term.buffer.active; let n = 0; for (let i = 0; i < b.length; i++) if (b.getLine(i).translateToString(true).startsWith('thebird /workspace>')) n++; return n; })()";
  await terminal([], {
    interact: async ({ type, press, evaluate, waitFor, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000).then(() => true, () => false);
      for (const command of ['node -v', 'node -e "console.log(1+1)"']) {
        const before = await evaluate(PROMPT_COUNT);
        await type(command);
        await press('Enter');
        seen[command] = await waitFor(PROMPT_COUNT + ' > ' + before, 240000).then(() => 'answered', () => 'timeout');
        seen[command + ' screen'] = (await evaluate('globalThis.thebird.text()')).split('\n').filter((line) => line.trim()).slice(-6);
      }
    },
  });
  check('node -v and node -e answer at the prompt', seen['node -v'] === 'answered' && seen['node -e "console.log(1+1)"'] === 'answered', JSON.stringify(seen));
});

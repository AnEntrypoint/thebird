import { check, group, terminal } from '../shared.mjs';

group('heredoc-and', async () => {
  const seen = {};
  await terminal([], {
    timeoutMs: 600000,
    interact: async ({ type, press, evaluate, settle }) => {
      const idle = "!document.body.dataset.busy && globalThis.thebird.text().includes('/workspace')";
      await settle("globalThis.thebird && globalThis.thebird.text().includes('/workspace>')", 240000);
      await type("mkdir -p /workspace/hdand && cat > /workspace/hdand/index.html << 'EOF'");
      await press('Enter');
      await type('<h1>Showcase page</h1>');
      await press('Enter');
      await type('EOF');
      await press('Enter');
      await settle(idle, 120000);
      await type('ls /workspace/hdand && cat /workspace/hdand/index.html');
      await press('Enter');
      await settle(idle, 120000);
      seen.screen = await evaluate('globalThis.thebird.text().slice(-500)');
      seen.written = await evaluate("globalThis.thebird.text().includes('Showcase page')");
    },
  });
  check('a mkdir && cat heredoc line writes the file (the corpus showcase plan shape)', seen.written === true, JSON.stringify({ screen: seen.screen }));
});

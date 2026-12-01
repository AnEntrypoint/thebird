import { check, getRelay, group, runAt } from '../shared.mjs';

const CASES = [
  { name: 'unquoted-plain', lines: ['cat > /workspace/hd1.txt << EOF', 'hello plain', 'EOF', "sed 's/^/OUT:/' /workspace/hd1.txt"], expect: 'OUT:hello plain' },
  { name: 'unquoted-arith', lines: ['cat > /workspace/hd2.txt << EOF', 'hello $((1+2))', 'EOF', "sed 's/^/OUT:/' /workspace/hd2.txt"], expect: 'OUT:hello 3' },
  { name: 'quoted-arith', lines: ["cat > /workspace/hd3.txt << 'EOF'", 'hello $((1+2))', 'EOF', "sed 's/^/OUT:/' /workspace/hd3.txt"], expect: 'OUT:hello $((1+2))' },
];

group('heredoc-forms', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url, {
    label: 'heredoc-forms',
    timeoutMs: 300000,
    interact: async ({ type, press, evaluate, settle }) => {
      await settle('!!document.body.dataset.shellMs', 240000).catch(() => {});
      for (const item of CASES) {
        for (const line of item.lines) {
          await type(line);
          await press('Enter');
        }
        await type('echo MARK-' + item.name + '-$?');
        await press('Enter');
        await settle("globalThis.thebird.text().split('\\n').some((line) => line.startsWith('MARK-" + item.name + "-'))", 120000).catch(() => {});
      }
      seen.text = await evaluate('globalThis.thebird.text()');
    },
  });
  const lines = (seen.text ?? '').split('\n');
  let previous = -1;
  for (const item of CASES) {
    const at = lines.findIndex((line) => line.startsWith('MARK-' + item.name + '-'));
    const body = lines.slice(previous + 1, at >= 0 ? at : undefined).join('\n');
    check('heredoc ' + item.name + ' writes its body and prints ' + item.expect, at >= 0 && body.includes(item.expect), JSON.stringify({ body: body.slice(-300) }));
    if (at >= 0) previous = at;
  }
});

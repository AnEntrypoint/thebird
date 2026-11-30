import { check, group, terminal } from '../shared.mjs';

const LINES = ["cd . && mkdir -p dashboards/progress-viewer && cd dashboards/progress-viewer && cat > server.js << 'EOF'", "console.log('progress')", 'EOF'];

group('shell-live-forms', async () => {
  const seen = {};
  const marker = (name) => 'MARK-' + name;
  await terminal([], {
    interact: async ({ type, press, evaluate, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000);
      for (const line of LINES) {
        await type(line);
        await press('Enter');
      }
      await type('echo ' + marker('A') + ' && cat dashboards/progress-viewer/server.js; echo ' + marker('A-done'));
      await press('Enter');
      seen.heredoc = await settle("globalThis.thebird.text().includes('" + marker('A-done') + "')", 120000);
      seen.heredocText = await evaluate('globalThis.thebird.text()');
      await type('npm init -y; echo ' + marker('C') + '-$?; ls package.json');
      await press('Enter');
      seen.npmInit = await settle("globalThis.thebird.text().split('\\n').some((line) => line.startsWith('" + marker('C') + "-'))", 120000);
      seen.npmText = await evaluate('globalThis.thebird.text()');
    },
  });
  const heredocOk = (seen.heredocText ?? '').includes("console.log('progress')");
  const npmOk = (seen.npmText ?? '').split('\n').some((line) => line.trim() === 'package.json' || line.includes(marker('C') + '-0'));
  check('the heredoc after a cd and && chain writes the file', seen.shell === true && heredocOk, JSON.stringify({ heredoc: seen.heredoc, tail: (seen.heredocText ?? '').split('\n').slice(-8) }));
  check('npm init -y creates package.json and exits 0', seen.npmInit === true && npmOk, JSON.stringify({ npmInit: seen.npmInit, tail: (seen.npmText ?? '').split('\n').slice(-6) }));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHeredocCollector, heredocDelimiter } from '../web/shell-heredoc.js';

const feedAll = (lines) => {
  const c = createHeredocCollector();
  return lines.map((line) => c.feed(line));
};

test('a heredoc with HTML and a delimiter line closes at the delimiter and yields the whole text', () => {
  const steps = feedAll(["cat > /workspace/_dashboard/index.html << 'EOF'", '<!doctype html>', '<title>Work Progress Dashboard</title>', 'EOF']);
  assert.deepEqual(steps.map((s) => s.status), ['open', 'open', 'open', 'complete']);
  assert.equal(steps[3].text, "cat > /workspace/_dashboard/index.html << 'EOF'\n<!doctype html>\n<title>Work Progress Dashboard</title>\nEOF\n");
});

test('a second heredoc after the first starts cleanly and its body lines are collected, not run', () => {
  const steps = feedAll(["cat > a.js << 'EOF'", "fetch('data.json').then((r) => r.json()).then((d) => {", "  const list = document.getElementById('task-list');", '});', 'EOF', "cat > b.js << 'EOF'", 'x = 1;', 'EOF']);
  assert.deepEqual(steps.map((s) => s.status), ['open', 'open', 'open', 'open', 'complete', 'open', 'open', 'complete']);
});

test('a body line that only contains the delimiter as text does not close the heredoc', () => {
  const steps = feedAll(["cat > notes.txt << 'EOF'", 'the EOF marker is here', 'EOF']);
  assert.deepEqual(steps.map((s) => s.status), ['open', 'open', 'complete']);
});

test('<<- strips leading tabs before comparing the delimiter', () => {
  const steps = feedAll(['cat <<-END', '\tindented', '\tEND']);
  assert.deepEqual(steps.map((s) => s.status), ['open', 'open', 'complete']);
});

test('a line without a heredoc is not collected', () => {
  assert.deepEqual(feedAll(['echo hi']).map((s) => s.status), ['none']);
  assert.equal(heredocDelimiter('cat <<< hello'), null);
});

import { splitSegments, splitPipes } from '../web/shell-split.js';

test('a heredoc body with semicolons and parentheses is one segment, not split into commands', () => {
  const text = "cat > app.js << 'EOF'\nfetch('a').then((r) => r.json());\n  const x = 1;\n})\nEOF";
  const segments = splitSegments(text);
  assert.equal(segments.length, 1);
  assert.equal(segments[0].text, text);
  assert.equal(splitPipes(text).length, 1);
});

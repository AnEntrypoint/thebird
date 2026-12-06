import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dashboardIds } from '../scripts/witness/dashboard-ids.mjs';

const index = '<!doctype html><html><body><ul id="tasks"></ul><script src="app.js"></script></body></html>';
const broken = "const list = document.getElementById('task-list');\nlist.textContent = '';\n";
const fixed = "const list = document.getElementById('tasks');\nlist.textContent = '';\n";

test('the seeded dashboard looks up task-list, which index.html does not define', () => {
  const result = dashboardIds(index, broken);
  assert.equal(result.ok, false);
  assert.deepEqual(result.missing, ['task-list']);
});

test('the fixed dashboard looks up only ids index.html defines', () => {
  const result = dashboardIds(index, fixed);
  assert.equal(result.ok, true);
  assert.deepEqual(result.lookedUp, ['tasks']);
});

test('an app.js with no lookups is not a passing dashboard', () => {
  assert.equal(dashboardIds(index, 'console.log(1);').ok, false);
});

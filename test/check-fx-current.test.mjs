import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFxCurrent } from '../scripts/check-fx-current.mjs';

const HEAD = '198326104b64' + 'a'.repeat(28);

test('a vendor built from fx main is current', () => {
  assert.equal(checkFxCurrent({ vendored: '198326104', head: HEAD }).current, true);
});

test('a stale vendor is reported with both commits', () => {
  const result = checkFxCurrent({ vendored: 'cf6a75379', head: HEAD });
  assert.equal(result.current, false);
  assert.equal(result.vendored, 'cf6a75379');
  assert.equal(result.head, HEAD);
});

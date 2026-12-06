import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tokenize, parseScript, parseScriptPartial, syntaxText } from '../web/shell-parse.js';

const golden = JSON.parse(readFileSync(new URL('./fixtures/shell-parse-golden.json', import.meta.url), 'utf8'));
const normal = (value) => JSON.parse(JSON.stringify(value));

for (const entry of golden) {
  test(`the parser's output for ${JSON.stringify(entry.input)} is unchanged`, () => {
    if (entry.tokensError !== undefined) {
      assert.throws(() => tokenize(entry.input), (error) => String(error.message) === entry.tokensError);
    } else {
      assert.deepEqual(normal(tokenize(entry.input)), normal(entry.tokens));
    }
    if (entry.parseError !== undefined) {
      assert.throws(() => parseScript(entry.input, 1), (error) => String(error.message) === entry.parseError);
    } else {
      assert.deepEqual(normal(parseScript(entry.input, 1)), normal(entry.parse));
    }
    assert.equal(syntaxText(entry.input), entry.syntax);
    const partial = (() => { try { return JSON.stringify(parseScriptPartial(entry.input)).slice(0, 4000); } catch (error) { return 'threw ' + error.message; } })();
    assert.equal(partial, entry.partial);
  });
}

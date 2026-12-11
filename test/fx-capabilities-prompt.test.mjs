import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEBIRD_FX_SYSTEM_PROMPT } from '../web/fx-capabilities.js';

test('the system prompt tells the agent to finish without asking', () => {
  assert.match(THEBIRD_FX_SYSTEM_PROMPT, /Finish the task in this turn\. Do not ask the user for confirmation/);
});

test('the system prompt limits the agent to real tool results', () => {
  assert.match(THEBIRD_FX_SYSTEM_PROMPT, /Report only what your tool results show/);
});

test('the system prompt names the panel folder the page mounts', () => {
  assert.match(THEBIRD_FX_SYSTEM_PROMPT, /\/workspace\/panels\/<name>\/index\.html/);
});

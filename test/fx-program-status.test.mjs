import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseProgramStatus, statusText } from '../web/fx-program-status.js';

test('the fx idle, working and error reports parse to their state', () => {
  assert.deepEqual(parseProgramStatus('state=idle:app=fx'), { state: 'idle', kind: null, message: '' });
  assert.deepEqual(parseProgramStatus('state=working:app=fx'), { state: 'working', kind: null, message: '' });
  assert.deepEqual(parseProgramStatus('state=error:app=fx'), { state: 'error', kind: null, message: '' });
  assert.deepEqual(parseProgramStatus('state=done:app=fx'), { state: 'done', kind: null, message: '' });
});

test('a blocked report carries its kind and its base64 message', () => {
  const report = parseProgramStatus('state=blocked:kind=permission:app=fx:msg=' + Buffer.from('shell.run git push').toString('base64'));
  assert.deepEqual(report, { state: 'blocked', kind: 'permission', message: 'shell.run git push' });
  assert.equal(statusText(report), 'fx: waiting for permission: shell.run git push');
});

test('another app, the clear sequence and a bad message are not fx status', () => {
  assert.equal(parseProgramStatus('state=idle:app=other'), null);
  assert.equal(parseProgramStatus('state=clear'), null);
  assert.equal(parseProgramStatus('state=blocked:kind=question:app=fx:msg=%%%').message, '');
});

test('the status text names the state', () => {
  assert.equal(statusText({ state: 'working', kind: null, message: '' }), 'fx: working');
  assert.equal(statusText({ state: 'idle', kind: null, message: '' }), 'fx: idle');
});

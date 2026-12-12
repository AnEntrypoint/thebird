import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { unzipAll, listZip } from '../web/craft-zip.js';

const ZIP = process.env.CRAFT_WEB_ZIP ?? '';

test('a zip made by zip(1) lists its entries and inflates them', async () => {
  const bytes = new Uint8Array(readFileSync(new URL('./fixtures/craft-sample.zip', import.meta.url)));
  assert.deepEqual(listZip(bytes).map((entry) => entry.name).filter((name) => !name.endsWith('/')).sort(), ['app/app.js', 'app/index.html']);
  const files = await unzipAll(bytes);
  assert.equal(new TextDecoder().decode(files.get('app/index.html')), '<h1>sample</h1>\n');
});

test('the real WordCraft 0.21.0 web build lists 29 entries and its index.html inflates', { skip: !ZIP || !existsSync(ZIP) }, async () => {
  const bytes = new Uint8Array(readFileSync(ZIP));
  assert.equal(listZip(bytes).length, 29);
  const files = await unzipAll(bytes, { keep: (name) => name === 'wordcraft-web-0.21.0/index.html' });
  assert.match(new TextDecoder().decode(files.get('wordcraft-web-0.21.0/index.html')), /<html/i);
});

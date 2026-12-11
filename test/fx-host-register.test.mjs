import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= globalThis;
globalThis.fetch = async () => { throw new TypeError('no node host in this test'); };

const { createPageHostTools } = await import('../web/fx-host-tools.js');

test('thebird_register with a dir publishes through the page when no Node host answers', async () => {
  const published = [];
  const tools = createPageHostTools({ publish: async (payload) => { published.push(payload); return { id: payload.id, url: 'sites/' + payload.id + '/' }; } });
  const tool = tools.find((item) => item.name === 'thebird_register');
  assert.ok(tool, 'thebird_register is in the tool list');
  const result = await tool.execute({ id: 'portfolio', title: 'Portfolio', description: 'd', dir: '/workspace/portfolio' });
  assert.deepEqual(published, [{ id: 'portfolio', title: 'Portfolio', description: 'd', dir: '/workspace/portfolio' }]);
  assert.match(JSON.stringify(result), /sites\/portfolio\//);
});

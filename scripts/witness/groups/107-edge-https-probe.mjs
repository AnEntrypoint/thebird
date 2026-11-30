import { check, getRelay, group, runAt } from '../shared.mjs';

const PROBE = [
  "const https = require('https');",
  "const out = [];",
  "const done = (name, value) => { out.push(name + ': ' + value); };",
  "const get = (name, options) => new Promise((resolve) => {",
  "  const request = typeof options === 'string' ? https.get(options, respond) : https.request(options, respond);",
  "  function respond(res) { let body = ''; res.on('data', (chunk) => { body += chunk; }); res.on('end', () => { done(name, 'status ' + res.statusCode + ' bytes ' + body.length); resolve(); }); }",
  "  request.on('error', (error) => { done(name, 'error ' + (error.code ?? '') + ' ' + error.message.slice(0, 160)); resolve(); });",
  "  request.end();",
  "});",
  "(async () => {",
  "  await get('get', 'https://registry.npmjs.org/express/latest');",
  "  await get('request-agent', { protocol: 'https:', hostname: 'registry.npmjs.org', path: '/express/latest', agent: new https.Agent({ keepAlive: false }) });",
  "  console.log(out.join('\\n'));",
  "})();",
].join('\n');

group('edge-https-probe', async () => {
  const relay = await getRelay();
  const seen = {};
  await runAt(relay.url + '?edge=1', {
    label: 'edge-https-probe',
    timeoutMs: 900000,
    interact: async ({ evaluate, settle }) => {
      seen.shell = await settle('!!document.body.dataset.shellMs', 240000);
      seen.ready = await settle("document.body.dataset.edge === 'ready' || document.body.dataset.edge === 'failed'", 300000);
      seen.state = await evaluate('THEBIRD_EDGE.state');
      if (seen.state !== 'ready') return;
      await evaluate("globalThis.__https = null; (async () => { await THEBIRD_EDGE.fs.writeText('/workspace/https-probe.js', " + JSON.stringify(PROBE) + "); const out = await THEBIRD_EDGE.run(['/workspace/https-probe.js'], { cwd: '/workspace' }); globalThis.__https = JSON.stringify(out); })().catch((error) => { globalThis.__https = JSON.stringify({ error: String(error) }); }); 0");
      seen.result = await settle('globalThis.__https !== null', 600000).then(() => evaluate('globalThis.__https'));
    },
  });
  const result = seen.result ? JSON.parse(seen.result) : {};
  console.log('HTTPS-PROBE ' + JSON.stringify(result).slice(0, 1500));
  check('edge: a plain https.get and an https.request with an agent both reach the registry', /status 200/.test(result.stdout ?? '') && (result.stdout ?? '').split('status 200').length === 3, JSON.stringify(result).slice(0, 1200));
});

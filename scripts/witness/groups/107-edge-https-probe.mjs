import { check, getRelay, group, runAt } from '../shared.mjs';

const PROBE = [
  "const https = require('https');",
  "const get = (options) => new Promise((resolve) => {",
  "  const request = https.request(options, (res) => {",
  "    let body = '';",
  "    res.on('data', (chunk) => { body += chunk; });",
  "    res.on('end', () => resolve('status ' + res.statusCode + ' name ' + (JSON.parse(body).name ?? 'none') + ' bytes ' + body.length));",
  "  });",
  "  request.on('error', (error) => resolve('error ' + (error.code ?? '') + ' ' + error.message.slice(0, 160)));",
  "  request.end();",
  "});",
  "(async () => {",
  "  console.log('plain-get ' + await new Promise((resolve) => https.get('https://registry.npmjs.org/express', (res) => { let body = ''; res.on('data', (chunk) => { body += chunk; }); res.on('end', () => resolve('status ' + res.statusCode + ' name ' + (JSON.parse(body).name ?? 'none'))); }).on('error', (error) => resolve('error ' + error.message))));",
  "  console.log('agent-request ' + await get({ protocol: 'https:', hostname: 'registry.npmjs.org', path: '/express', agent: new https.Agent({ keepAlive: false }) }));",
  "  console.log('npm-headers ' + await get({ protocol: 'https:', hostname: 'registry.npmjs.org', path: '/express', headers: { 'npm-command': 'install', 'npm-session': 'a1b2c3', 'user-agent': 'npm/11.21.3 node/v24.1.0', 'pacote-req-type': 'packument', 'pacote-pkg-id': 'registry:express', accept: 'application/vnd.npm.install-v1+json; q=1.0, application/json; q=0.8, */*', authorization: 'Bearer token' } }));",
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
      await evaluate("globalThis.__https = null; (async () => { await THEBIRD_EDGE.fs.writeText('/workspace/https-probe.js', " + JSON.stringify(PROBE) + "); const out = await THEBIRD_EDGE.runWithHttp(['/workspace/https-probe.js'], { cwd: '/workspace' }); globalThis.__https = JSON.stringify(out); })().catch((error) => { globalThis.__https = JSON.stringify({ error: String(error) }); }); 0");
      seen.result = await settle('globalThis.__https !== null', 600000).then(() => evaluate('globalThis.__https'));
    },
  });
  const result = seen.result ? JSON.parse(seen.result) : {};
  console.log('HTTPS-PROBE ' + JSON.stringify(result).slice(0, 1500));
  check('edge: a plain https.get and an https.request with an agent both reach the registry and read express', /plain-get status 200 name express/.test(result.stdout ?? '') && /agent-request status 200 name express/.test(result.stdout ?? '') && /npm-headers status 200 name express/.test(result.stdout ?? ''), JSON.stringify(result).slice(0, 1200));
});

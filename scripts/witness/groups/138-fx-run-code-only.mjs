import { check, getRelay, group, runAt } from '../shared.mjs';

import { FX_STUB_KEY, startFxStubGateway } from '../../../scripts/fx-stub-gateway.mjs';
import { terminal } from '../shared.mjs';

group('fx-run-code-only', async () => {
  const stub = await startFxStubGateway();
  const fxInit = `window.THEBIRD_FX = ${JSON.stringify({ apiKey: FX_STUB_KEY, model: 'thebird-stub', gatewayChatUrl: stub.url })};`;
  await terminal([['run', 'fx ask [stream:2:100:20] say hi']], { initScript: fxInit, timeoutMs: 300000 });
  const requests = stub.streams.filter((record) => record.tools !== undefined);
  const advertised = requests.length ? requests[0].tools : null;
  check('fx advertises only run_code to the model, with the thebird tools as verbs inside it', JSON.stringify(advertised) === '["run_code"]', JSON.stringify({ requests: requests.length, advertised }));
});

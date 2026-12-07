import { readFileSync } from 'node:fs';
import { dashboardIds } from '../dashboard-ids.mjs';
import { check, getRelay, group, runAt , LIVE_BUDGET_MS, LIVE_TURN_STEPS } from '../shared.mjs';

const ENV = Object.fromEntries(readFileSync('/workspace/fxtest/.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));

const LIVE = process.env.FX_LIVE_URL ?? 'https://anentrypoint.github.io/thebird/';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const PROMPT = 'use your tooling to make a gui that shows us how your work is progresing. The existing dashboard is /workspace/_dashboard (index.html, app.js, data.json): edit those files in place and do not create a new folder.';
const DIR = '/workspace/_dashboard';
const TURN_BUDGET_MS = 900000;
const ECHO_BUDGET_MS = 20000;
const FILES = {
  'index.html': [
    '<!doctype html>',
    '<html><head><title>Work Progress Dashboard</title></head>',
    '<body><h1>Work Progress Dashboard</h1><ul id="tasks"></ul><script src="app.js"></script></body></html>',
  ],
  'app.js': [
    "fetch('data.json').then((r) => r.json()).then((d) => {",
    "  const list = document.getElementById('task-list');",
    "  d.tasks.forEach((t) => { const li = document.createElement('li'); li.textContent = t.name + ' - ' + t.status; list.appendChild(li); });",
    '});',
  ],
  'data.json': ['{"tasks":[{"name":"Design","status":"done"},{"name":"Build","status":"in progress"}]}'],
};
const seeded = Object.fromEntries(Object.entries(FILES).map(([name, lines]) => [name, lines.join('\n') + '\n']));
const NAMES = Object.keys(FILES);

const INIT = '(() => {' +
  ' window.__statusErrors = [];' +
  ' window.__pageErrors = [];' +
  ' window.addEventListener("error", (e) => window.__pageErrors.push(String(e.message)));' +
  ' window.addEventListener("unhandledrejection", (e) => window.__pageErrors.push("rejection: " + String(e.reason)));' +
  ' const fetched = window.fetch.bind(window);' +
  ' window.fetch = async (input, init) => {' +
  '   const response = await fetched(input, init);' +
  '   const url = new URL(typeof input === "string" ? input : input.url, location.href);' +
  '   if (url.pathname.includes("/__thebird/") && response.status >= 400) window.__statusErrors.push(response.status + " " + url.pathname);' +
  '   return response;' +
  ' };' +
  '})();';

const READ_DIR = "import(new URL('web/shims/fs.js', location.href).href).then(async (fs) => { await fs.hydrate(); const out = {}; for (const name of fs.readdirSync('" + DIR + "')) { try { out[name] = fs.readFileSync('" + DIR + "/' + name, 'utf8'); } catch (e) { out[name] = 'ERR ' + e.message; } } const top = fs.readdirSync('/workspace'); out['__workspace__'] = top.join(','); for (const dir of top) { try { out['__children__/' + dir] = fs.readdirSync('/workspace/' + dir).join(','); } catch (e) { out['__children__/' + dir] = 'ERR'; } } return JSON.stringify(out); }).catch((e) => JSON.stringify({ importError: e.message }))";

const present = (files) => NAMES.every((name) => typeof files?.[name] === 'string' && !files[name].startsWith('ERR '));

group('owner-prompt', async () => {
  const seen = {};
  const relay = await getRelay();
  const url = process.env.FX_LIVE_URL ?? (process.env.THEBIRD_OWNER_LOCAL === '1' ? relay.url + '?edge=1' : LIVE);
  try {
    await runAt(url, {
      label: 'owner-prompt',
      timeoutMs: TURN_BUDGET_MS + 300000,
      initScript: INIT,
      interact: async ({ type, press, evaluate, settle }) => {
        await settle("document.body.dataset.boot === 'ready'", 480000);
        seen.applied = await evaluate('(() => { globalThis.THEBIRD_SETTINGS.save(' + JSON.stringify({ apiKey: ENV.APIKEY ?? '', model: ENV.MODEL ?? '', gatewayChatUrl: ENV.URL ?? '' }) + '); return Boolean(globalThis.THEBIRD_FX?.apiKey); })()');
        const waitForPrompt = async () => {
          for (let i = 0; i < 60 && !/thebird \/workspace> *$/.test(await evaluate('globalThis.thebird.text()')); i++) await sleep(1000);
        };
        const trace = async (step) => { const screen = String(await evaluate("globalThis.thebird ? globalThis.thebird.text().slice(-160) : 'no terminal'")); const files = JSON.parse(await evaluate(READ_DIR)); (seen.seedLog ??= []).push({ step, screen, present: Object.keys(files).filter((k) => !k.startsWith('__')), error: files.importError ?? null }); };
        const seedOnce = async () => {
          await waitForPrompt();
          await trace('prompt-ready');
          await type('rm -rf ' + DIR + ' && mkdir -p ' + DIR);
          await press('Enter');
          await sleep(4000);
          await trace('after-mkdir');
          for (const [name, lines] of Object.entries(FILES)) {
            await type('cat > ' + DIR + '/' + name + " << 'EOF'");
            await press('Enter');
            for (const line of lines) { await type(line); await press('Enter'); await sleep(150); }
            await type('EOF');
            await press('Enter');
            for (let i = 0; i < 60; i++) { await sleep(1000); if (/thebird \/workspace> *$/.test(await evaluate('globalThis.thebird.text()'))) break; }
            await sleep(1000);
            await trace('wrote ' + name);
          }
          for (let i = 0; i < 10; i++) {
            await type('ls ' + DIR);
            await press('Enter');
            await sleep(2500);
            const text = String(await evaluate("globalThis.thebird ? globalThis.thebird.text() : ''"));
            const tail = text.slice(text.lastIndexOf('ls ' + DIR));
            if (NAMES.every((name) => tail.includes(name))) {
              seen.seededBeforeTurn = Object.fromEntries(NAMES.map((name) => [name, 'listed in the shell']));
              return;
            }
            await sleep(2000);
          }
        };
        await seedOnce();
        if (!present(seen.seededBeforeTurn)) await seedOnce();
        if (!present(seen.seededBeforeTurn)) {
          seen.abort = 'the broken dashboard was not seeded: ' + NAMES.join(', ') + ' are not all in ' + DIR + ' before the turn; seedLog ' + JSON.stringify(seen.seedLog ?? []).slice(0, 4000);
          return;
        }
        await type('fx ask "' + PROMPT + '"');
        await press('Enter');
        const started = Date.now();
        seen.returned = false;
        seen.echoed = false;
        while (Date.now() - started < TURN_BUDGET_MS) {
          await sleep(2000);
          const text = await evaluate('globalThis.thebird.text()');
          seen.echoed = text.includes(PROMPT);
          const tail = text.split(PROMPT + '"').slice(1).join('');
          if (tail.includes('thebird /workspace> ') && tail.trim().length > 40) { seen.returned = true; break; }
          if (!seen.echoed && Date.now() - started > ECHO_BUDGET_MS) break;
        }
        seen.elapsedMs = Date.now() - started;
        seen.screen = await evaluate("globalThis.thebird.text().split('" + PROMPT + "\"').slice(1).join('').slice(-1500)");
        seen.fullTail = await evaluate('globalThis.thebird.text().slice(-3000)');
        seen.toolCalls = await evaluate("JSON.stringify((window.THEBIRD_FX_JOURNAL ?? []).filter((e) => /^(engine\\.tool\\.|provider\\.tool_name)/.test(e.type)).map((e) => e.type + ' ' + String(e.data ?? '')).slice(0, 60))");
        seen.pageState = await evaluate('JSON.stringify({ boot: document.body.dataset.boot ?? null, pageErrors: (window.__pageErrors ?? []).slice(0, 5), statusErrors: (window.__statusErrors ?? []).slice(0, 5) })');
        seen.toolErrors = await evaluate("(globalThis.thebird.text().match(/InvalidToolName|ModelError|TypeError|ReferenceError|tool (call )?failed|tool error/gi) ?? []).length");
      },
    });
  } catch (error) {
    seen.abort = 'the page run ended with an error: ' + (error?.message ?? String(error)).slice(0, 300);
  }
  if (!seen.abort) {
    try {
      await runAt(url, {
        label: 'owner-prompt-after',
        timeoutMs: 300000,
        interact: async ({ evaluate, settle }) => {
          await settle("document.body.dataset.boot === 'ready'", 480000);
          seen.after = JSON.parse(await evaluate(READ_DIR));
        },
      });
    } catch (error) {
      seen.abort = 'the read-back page run ended with an error: ' + (error?.message ?? String(error)).slice(0, 300);
    }
  }
  const screen = seen.screen ?? '';
  const statusErrors = seen.pageState ? (JSON.parse(seen.pageState).statusErrors ?? []) : [];
  const asksForKey = screen.includes('needs window.THEBIRD_FX.apiKey');
  const modelError = /ModelError|HostStreamFailed|IncompleteStream|StreamClosed|HTTP \d{3}/.test(screen);
  const after = seen.after ?? {};
  const { lookedUp: idsLookedUp, missing: missingIds } = dashboardIds(after['index.html'] ?? '', after['app.js'] ?? '');
  const changedInPlace = present(after) && NAMES.some((name) => after[name] !== seeded[name]);
  const replyReason = seen.abort
    ?? (!seen.echoed ? 'the typed ask never reached the terminal (no echo within ' + ECHO_BUDGET_MS / 1000 + ' s)'
    : !seen.returned ? 'the turn did not return to a prompt within ' + TURN_BUDGET_MS / 1000 + ' s (' + seen.elapsedMs + ' ms; the page stayed busy)'
    : modelError ? 'the provider or stream reported an error on screen'
    : null);
  check('the test key was applied from the env file before the turn', seen.applied === true, JSON.stringify({ applied: seen.applied }));
  check('the owner prompt gets a real model reply (no provider error, and the terminal returns to a prompt)', replyReason === null, JSON.stringify({ reason: replyReason, elapsedMs: seen.elapsedMs, pageState: seen.pageState, screenEnd: screen.slice(-300), fullTailEnd: (seen.fullTail ?? '').slice(-400) }));
  check('the page does not ask for an API key during the owner prompt turn', !asksForKey, JSON.stringify({ screenEnd: screen.slice(-300) }));
  check('no /__thebird/* request answers 4xx or 5xx during the owner prompt turn', statusErrors.length === 0, JSON.stringify({ statusErrors: statusErrors.slice(0, 10) }));
  check('the turn shows no failed tool call text', Number(seen.toolErrors ?? 0) === 0, JSON.stringify({ errorWords: seen.toolErrors, screenEnd: screen.slice(-400) }));
  check('the seeded broken dashboard is fixed in place (all its files are present, they changed, and every id app.js looks up exists in index.html)', !seen.abort && changedInPlace && missingIds.length === 0, JSON.stringify({ abort: seen.abort ?? null, present: present(after), changedInPlace, missingIds, workspaceChildren: after['__workspace__'], toolCalls: seen.toolCalls ?? null, written: Object.keys(after).filter((k) => k.startsWith('__children__/')).map((k) => k + '=' + after[k]).slice(0, 20) }));
});

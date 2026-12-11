# thebird

A bash terminal that runs in the browser. Node serves the static files, proxies each registered Node app under `/sites/<id>/` to a supervisor-run process bound to `127.0.0.1`, and serves the thebird MCP endpoints `/__thebird/state` and `/__thebird/mcp/thebird`.

## Runtime surface

- Node only: `bin/thebird-relay.js`, `src/relay.js`, `bin/thebird-web-host.js`, `src/web-host.js`, `scripts/serve-web-host.mjs`, `scripts/start-thebird.mjs`, `scripts/check-web-host.mjs`, `src/app-supervisor.js`, `src/app-proxy.js`, `src/thebird-mcp.js`, `src/web-host-manager.js`, `src/wisp.js`.
- Browser (page and worker): `web/terminal.html`, `web/terminal.js`, `web/pty-adapter.js`, `web/shell-client.js`, `web/shell-worker.js`, `web/publish-webserver.js`, `web/bash-shell.js`, `web/shell-split.js`, `web/builtins.js`, `web/git-in-page.js`, `web/git-program.js`, `web/commit-gate.js`, `web/python-in-page.js`, `web/python-worker.js`, `web/python-bundle.js`, `web/splash.js`, `web/curl-in-page.js`, `web/edge-builtin.js`, `web/npm-edge.js`, `web/npm-request.js`, `web/fx-in-page.js`, `web/ghostty-screen.js`, `web/takeover.js`, `web/fx-tui.js`, `web/fx-host-tools.js`, `web/fx-host.js`, `web/fx-host-core.js`, `web/fx-edge-bridge.js`, `web/playwriter-in-page.js`, `web/edge-in-page.js`, `web/features.js`, `web/features-bridge.js`, `web/thebird-state.js`, `web/state-push.js`, `web/shims/*.js`.

## Browser and Node split

- Everything under `web/` is browser-only. It imports nothing from Node. `web/shims/` modules import only each other.
- `src/relay.js` and `bin/` are Node-only.
- Add a shim in `web/shims/` before adding a `node:` import to in-page code.
- The relay binds `127.0.0.1` by default, and must keep sending `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. It serves the same thebird handler as the canonical host (`createThebirdHandler` in `src/web-host.js`) on its own origin, so the page's state, MCP, registry, events, progress, sites and loopback `/__thebird/port/<port>/` requests never leave that origin. It answers GET and HEAD for static files, and any other method on a static path gets 405. `npm start` runs `scripts/start-thebird.mjs`, which starts the relay and also the canonical host (`src/web-host-manager.js`); `startRelay` alone does not start the host, building `_site` first when it is missing or older than the web sources.

## Comments

- Repo-owned code has no comments. `npm run lint:comments` lists each one with its file and line, and exits non-zero when there are any.
- When a change touches a file, remove the comments in that file as part of the change. Prose that cannot become self-explanatory code moves to `AGENTS.md` or `ARCHITECTURE.md`, after checking it is still true.
- Shebang lines in `bin/` are syntax, not comments.
- Vendored bundles keep their upstream comments and are not edited. `lint:comments` reports them as VENDORED and fails a vendored file with comments that has no provenance entry in `scripts/lint-comments.mjs` and is not listed in `web/vendor/fx/manifest.json` or `web/vendor/floosie/manifest.json`.

## Canonical web host and visible features

- Node only: `bin/thebird-web-host.js`, `src/web-host.js`, `scripts/serve-web-host.mjs`, `scripts/check-web-host.mjs`.
- `npm run host` starts a managed background host and prints its URL, root, isolation mode, PID and log path. `npm run host:status`, `npm run host:check` and `npm run host:stop` are the status, verification and stop commands. `npm run host:serve` runs in the foreground. `--host`, `--port` and `--root` are accepted by every `bin/thebird-web-host.js` action.
- The managed host's state lives in gitignored `.thebird/web-host/`, keyed by host, port and resolved root. `status` and `stop` send no signal unless `/proc/<pid>/environ` carries the matching `THEBIRD_WEB_HOST_TAG`; they never use a process-name pattern.

## Vendored and generated files

- `web/vendor/acorn.mjs` and `web/vendor/isomorphic-git.mjs` are committed unmodified. Do not edit them.
- `web/vendor/xterm/` is xterm.js, committed unmodified. It is the terminal in the page, loaded as plain ES modules and a stylesheet with no build step. Versions, from the npm tarballs: `@xterm/xterm` 6.0.0 (`xterm.mjs`, `xterm.css`), `@xterm/addon-fit` 0.11.0 (`addon-fit.mjs`), `@xterm/addon-webgl` 0.19.0 (`addon-webgl.mjs`). SHA-256: `xterm.mjs` `b336ec65a086c056d4804b3d4c2347da5663d3f23c3f25be866467bd8857ad59`, `xterm.css` `854a7c0fb70e8b1a083c16797ab827299fb18744f5ad34f227b48337e33293c6`, `addon-fit.mjs` `2d87e1bddc73be9111de8beee5370c3bb7aac9c94e18e6f245f02ca741ef1769`, `addon-webgl.mjs` `5ac2cbbb8a861ba99176eda0ee91f10c08de32d091e3488edf699ad111131ebb`. `@xterm/addon-unicode11` 0.9.0 (`addon-unicode11.mjs`, SHA-256 `37bb2d573c615661c875398be2a3497e02bd21d7202a5d1159f6ab70a8cfc2f2`). The page loads it and sets `term.unicode.activeVersion = "11"`, which needs `allowProposedApi`. Do not edit them; a new version is a new vendor step with the new hashes.
- `web/vendor/ghostty/` is `ghostty-vt.wasm` 0.4.0 from the npm package `ghostty-web` (MIT), unmodified, with its licence and notice files. `web/ghostty-screen.js` runs fx's term output through it and redraws each frame into the xterm.js buffer.
- `web/vendor/fx/` is committed as generated by `scripts/vendor-fx.mjs` from a clean export of fx's main branch (`FX_REPO`); `manifest.json` records each file's SHA-256 and the fx commit. Its JavaScript modules keep upstream comments, and `scripts/lint-comments.mjs` accepts each one because `manifest.json` lists it. The vendor is refreshed whenever fx pushes to its main branch: re-export, rebuild, re-vendor, and commit the files and manifest. Pages never reads a private repository: it publishes this committed build, checked against the manifest with `node scripts/vendor-fx.mjs --verify`, and rebuilds from gmfx only when a read token secret is set.
- `web/vendor/birdman/client.js` is generated by `scripts/vendor-birdman.mjs` from the sibling `../birdman` checkout, or a checkout named by the birdman repo environment variable, with `web/vendor/birdman/manifest.json` recording its SHA-256. The generator replaces direct `window` access with a page-or-worker global, so the shell worker can use it. Its `transport()` is the CDP string transport used by `web/playwriter-in-page.js`.
- `web/vendor/npm/` is generated by `scripts/vendor-npm.mjs`, which checks each tarball's pinned sha512 and writes the licence notices and `manifest.json`. Do not edit the bundle; a new library version is a new pin.
- `web/vendor/floosie/` is generated by `scripts/vendor-floosie.mjs`. Pages does not copy it while no page module imports it; a page module that imports it must first drop the filter in `scripts/build-pages.mjs`.
- `web/vendor/edge/` is generated by `scripts/vendor-edge.mjs` from `scripts/edge-pin.json`, gitignored, and built into the Pages site: `scripts/build-pages.mjs` vendors it when its manifest is missing. Its two webc dependencies are pinned under `dependencies` in `scripts/edge-pin.json`, vendored as `packages` in the manifest, cached in Cache Storage and passed to the sandbox with the engine, so the site needs no third-party CDN at run time. It holds the pinned `@wasmer/sdk` 0.19.1 under `sdk-<digest>/` and the engine-free edge.js webc as `engine.<digest>.webc.br` (brotli q11, window 24) with `manifest.json`. It also holds the pinned `@mercuryworkshop/wisp-js` 0.4.1 client as `web/vendor/edge/wisp-js/client.mjs` (12,340 bytes, one file with no imports): the SDK imports it by the bare name `@mercuryworkshop/wisp-js/client`, which a browser cannot resolve, so `web/terminal.html` carries an import map to it (the edge.js spike found this: the first `wisp` sandbox failed with `Failed to resolve module specifier`). The webc is downloaded from the Wasmer CDN by its sha256 and refused if it differs. `src/web-host.js` `cacheControlFor` serves those two digest-named paths with `immutable`, one year; everything else stays `no-store`. `web/edge-in-page.js` (`?edge=1`, started after the prompt, never before it) fetches the engine from the page origin, decodes it with the vendored brotli, checks the decoded bytes against the pinned sha256 and gives them to the SDK as a `Uint8Array`, with the network on the `/__thebird/wisp` endpoint. State and timing marks are on `window.THEBIRD_EDGE`. The shared pin is edge.js 0.2.5 at 57af3635598b30ab50fa163328c1ece5d373dc91 (recorded in the edgejs pins file of the gm repo); the Wasmer package `syrusakbary/edgejs@0.2.5-gfbc0e8e` is built from fbc0e8e, nine commits earlier, so it is an interim named by digest. Plan: build the browser webc from the pinned source with wasixcc (not on this host) and replace the entry in `scripts/edge-pin.json`.
- Pyodide is not vendored or generated: the page fetches the stripped bundle at run time, and the witness reads the Pyodide 314.0.7 lock from its pinned jsDelivr URL (`https://cdn.jsdelivr.net/pyodide/v314.0.7/full/pyodide-lock.json`) and checks its SHA-256 before it reads micropip from it.
- Python runs from the stripped bundle `https://anentrypoint.github.io/pyodide-minimal/pyodide-minimal.br` (format pyodide-minimal, version 1), fetched at run time and never committed. `web/python-bundle.js` decodes it with the vendored brotli decoder, checks each file's SHA-256 against the manifest and the Pyodide 314.0.7 core against pins, and hands the files to `web/python-worker.js`. The tte-js `laseretch` splash (`web/splash.js`) covers the load and falls back to plain text.
- pip loads micropip from the CDN at run time, pinned to the Pyodide version, and fetches pure wheels from PyPI. Packages in the bundle's lock are refused. Do not add wheels to `web/vendor/` without owner approval.

## Browser state

- History is kept in localStorage under `thebird.history`. It stores only the submitted command lines, capped at 500. No output, cwd or other state.
- Output is drawn by xterm.js (vendored, see Vendored). It renders colour, bold, cursor movement, clear screen and the alternate screen. `web/pty-adapter.js` keeps the input line and passes keys and paste in. Wide characters: xterm draws CJK and emoji two cells wide (Unicode 11 via the vendored addon). The adapter places the input cursor with a width table for the East Asian wide and emoji ranges and the zero-width ranges in `web/pty-adapter.js`; a character outside those ranges counts one cell. On each resize the page sends the terminal size, and the shell sets the COLUMNS and LINES shell variables before the next command.
- `which`, `command -v` and `type` are defined in `web/shell-split.js` and must agree for every in-page builtin. The builtins are `git`, `sqlite3`, `python3`, `pip`, `qjs`, `node`, `npm`, `npx`, `curl`, `wget`, `fx`, `playwriter` and `feature`.
- `npm` and `npx` run the real npm CLI (`web/vendor/npm-cli`, pinned, unpacked into the sandbox at `/workspace/npm`) on the page's edge.js engine. `web/edge-builtin.js` runs in the shell worker: it snapshots the working directory and sends `{name, argv, cwd, files}` to the page through `web/npm-request.js` and the shell client. `web/npm-edge.js` syncs the tree into the sandbox, runs `npm-cli.js` or `npx-cli.js` through the page-backed route (`web/edge-http-shim.js`), syncs the tree back, and the worker applies the changes to OPFS. The sandbox is created once per page, so the npm CLI and its tarball cache persist for the page. The former JavaScript npm program is retired.
- `node <script>`, `node -e <code>` and `node -v` run the real node (edge.js) in the edge sandbox through `web/edge-builtin.js`, with the working directory synced in and out.

## Timeout

`COMMAND_TIMEOUT_MS` in `web/bash-shell.js` is 900000 and is passed as `timeoutMs` to the page builtins. Do not lower it: the first cold `python3` or `pip` call takes 210 s run alone and 546 s to 600 s or more under contention, as recorded in `ARCHITECTURE.md`. Change the value only with a witnessed cold install.

`createShell` takes `commandTimeoutMs` and defaults to that value. The terminal page passes a `commandTimeoutMs` URL parameter to its shell worker, and the witness's expiry check uses a short window through it. The shipped default stays 900000, and the witness checks it.

## Cancel

- Ctrl-C ends a `curl` or `wget` waiting on the network. The fetch is aborted, the command exits 130 with `cancelled`, and the page leaves the busy state.
- `python3` and `pip` run in a dedicated worker, `web/python-worker.js`, which holds Pyodide. Ctrl-C terminates that worker, so a busy script stops and a `pip` download in progress is abandoned. The command exits 130 with `cancelled`, and the next `python3` or `pip` starts a new worker. This needs no shared memory and no cross-origin isolation.
- A cancel loses Python's in-memory state: globals, imported modules, files outside `/workspace`, and packages installed by earlier `pip` runs, which live in the worker's memory. Files a cancelled script wrote to `/workspace` are not kept, because the workspace takes Python's writes only when a run finishes. The first `python3` after a cancel is slower, because Pyodide starts again.
- A `node`, `tjs`, `qjs`, `git`, `sqlite3`, `curl` or `wget` loop that never yields (`node -e "while (true) {}"`) is stopped by Ctrl-C through the engine's interrupt handler on a cross-origin isolated page, which the local relay is. The command exits 130 with `cancelled` and the directory survives. On a page that is not isolated, which is the Pages site, the shell worker cannot read the cancel while the loop runs, so the client replaces the worker after 1.5 s: the command reports `cancelled` with 130, and the shell restarts at `/workspace`. The shell's variables are lost in that case.

## Hosting

- `.github/workflows/pages.yml` builds `_site/` with `scripts/build-pages.mjs` on each push to `main` and deploys it to GitHub Pages. Its build job checks out the latest main of floosie (public, owned by AnEntrypoint) and builds floosie's browser bundle into `web/vendor/floosie/`. It checks out gmfx and rebuilds `web/vendor/fx/` only when a read token secret is set; otherwise it publishes the committed fx build. Every build verifies that build against its manifest and verifies the generated manifests before the page build. The page needs no cross-origin isolation headers, and the witness runs the built site without them.
- The build job has `contents: read` only. The deploy job alone has `pages: write` and `id-token: write`. The witness checks both blocks.
- The actions in `pages.yml` are pinned to full commit SHAs: actions/checkout `11d5960a326750d5838078e36cf38b85af677262` (v4), used for thebird, gmfx and floosie, actions/setup-node `49933ea5288caeca8642d1e84afbd3f7d6820020` (v4), actions/cache `0057852bfaa89a56745cba8c7296529d2fc39830` (v4), used to keep the Pages build cache under `.thebird/pages-cache`, actions/upload-pages-artifact `56afc609e74202658d3ffba0e8f6dda462b719fa` (v3), actions/deploy-pages `d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e` (v4). Each SHA was resolved with `git ls-remote` and confirmed as a commit by `gh api repos/<repo>/git/ref/tags/<tag>`.
- Pinning matters because the deploy job holds `pages: write` and `id-token: write`, and a moved tag would change the code that runs with them. To upgrade, resolve the new SHA the same way, change the `uses:` line, and update this list.
- Do not add a root-absolute path such as `/web/...` to browser code. The Pages site sits under `/thebird/`, so every URL in `web/` is relative to the file that holds it.

## Commit gate

`web/commit-gate.js` is the in-page gate for `git commit`. It is not a semantic review. Keep its checks and its `NOT_COVERED` list in step with the code, and with `ARCHITECTURE.md`.


- `qjs -e <code>` runs on the edge sandbox's node: `qjsBuiltin` in `web/edge-builtin.js` evaluates the code with a direct `eval` and prints its last value unless it is `undefined`; an uncaught exception prints `name: message` on stderr and exits 1.


- Module loading decision (git): the engine's loader refuses `tjs:internal/*` imports from a user module and has no host hook for module source, so the git program is carried in the code string that `web/git-in-page.js` builds. The vendored bundles are read as text and not edited.

## Fresh-tree notes

- A tree from `git archive` has no `.git`. The lints call git, so they cannot run there.
- The `cc242f5` record (the owner commit) is handled as follows. It PASSes when `cc242f5` resolves to a commit object. It is UNVERIFIED (no history) only when the object does not resolve and the tree has one commit. It FAILs when the object does not resolve on a tree with more history.

## Working rules

- Use Conventional Commits.
- Iteration habits: run a failing row alone with `node scripts/witness.mjs --check=<substring>` (or `--group=<name>`, `--list` names the groups) and not the full witness; the full run is for Phase B only. The runner starts at most three groups at once, the cap being set in `scripts/witness.mjs`.
- Heavy groups (Pyodide and pip cold starts) run one at a time and do not wait for host load. Every group runs under the fixed budget `GROUP_BUDGET_MS` (2700000 ms) in `scripts/witness.mjs`, a group over budget is a FAIL, a cold-start terminal waits up to two minutes less (`COLD_START_MS`), so a stall reports its screen before the group budget fires, and each group prints a START line, so a stall names its group. Each GROUP line records `loadavg` at its start and end. Load is reported, not gated: other tenants held the host at load 17 to 58, and a load gate kept full runs from starting. The choice is recorded in `docs/PENDING_VALIDATION.md`.
- Wait on a background job by its PID with a bound (`timeout <s> tail --pid=<pid> -f /dev/null`), never by `sleep` polling; stop your own jobs by PID, never with pkill or killall.
- Read the per-group and per-terminal wall times the witness prints before optimising; report the longest step.
- fx work: take it from origin main once pushed; until then take it from the local fx checkout at /workspace/fx/fx and name the commit in the ledger row.
- One Phase B per change set: one vendor build, one witness run, failing rows rerun alone, then one push.
- Stall, seen once: a witness run stalled about 16 minutes in the terminal block that stores submitted lines, when `send` in `scripts/browser-driver.mjs` had no timeout. `send` now runs under `withTimeout` with `CDP_TIMEOUT_MS` (60 s), so a stalled DevTools call fails within 60 s. `waitFor` checks its deadline between `evaluate` calls, so one wait can overrun its deadline by one call. Not reproduced since.
- Validation: `npm run check`, `npm run host:check`, `npm run lint:comments`, `npm run lint:architecture`, and `npm run witness`. The witness drives headless Chromium through `scripts/browser-driver.mjs`; set `CHROME_BIN`. `npm test` runs the node:test files under `test/`; there is no wider test suite.

## Pages build: whole-package Brotli artifact

`scripts/build-pages.mjs` now packs the entire `_site` package into `_site/thebird-package.tar.br` at Brotli quality 11 and writes `_site/thebird-package.json` with file count, tar/compressed sizes, SHA-256 hashes and the packaged file list. `scripts/pack-site-brotli.mjs --verify` decompresses with Node's `zlib.brotliDecompressSync`, checks the tar and package hashes, and requires the file count to match. `.github/workflows/pages.yml` runs the packer and verifier before the Pages upload step, so CI/Pages always ships the whole package in Brotli form. No external `brotli` executable is required.

## Hosted webservers

- Standard routes are `/sites/<id>/`, `/sites/<id>/favicon.ico`, `GET/POST /sites/<id>/settings`, `GET /sites/<id>/mcp`, and live `/__thebird/registry`, `/__thebird/events`, `/__thebird/progress`, `/__thebird/mcp/<id>`. A registered folder with a `server.js` is a Node app: `src/app-supervisor.js` starts it on a loopback port on first request, and `src/app-proxy.js` proxies `/sites/<id>/` and its WebSocket upgrades to it, with the favicon, settings and mcp routes keeping priority. The registry's `app` field reports `{ state, port }`. The thebird MCP endpoints are `/__thebird/state` (POST, page snapshot) and `/__thebird/mcp/thebird` (tools `thebird_pane`, `thebird_run`, `thebird_ports`), served by `src/thebird-mcp.js`.
- `/__thebird/wisp` is a WISP v1 WebSocket endpoint (`src/wisp.js`, wired in `createThebirdHandler`'s upgrade, so the relay and the canonical host both serve it). A browser sandbox from `@wasmer/sdk` created with `network: { mode: 'wisp', url }` reaches the network through it: its `mode: 'http'` has no egress, which is why `fetch` failed with ECONNREFUSED in the edge.js spike. The upgrade must be same-origin. Destinations are resolved on the server and checked after resolution: public addresses are allowed, loopback only with `THEBIRD_WISP_ALLOW_LOOPBACK=1`, or only on the ports in `THEBIRD_WISP_ALLOW_LOCAL_PORTS` (comma-separated ports or ranges, e.g. `6100-6199`; applies to loopback and private addresses, so the host's LAN address works; used for web-xfce's X displays), private ranges only with `THEBIRD_WISP_ALLOW_PRIVATE=1`, link-local and the unspecified address never. Only TCP is carried; UDP streams are closed as invalid. This default is the owner's decision (2026-11-28): do not loosen it without asking.
- `sdk/node/index.js`, `sdk/browser/index.js`, `web/webserver-shell.js` and `web/prompts.json` implement the shared SDK, responsive shell and user-wide prompt. See `docs/WEBSERVER_STANDARD.md`.


## Lazy Craft apps

GridCraft, WordCraft and PDFCraft are lazy native Node CLI adapters registered as live webservers. Use `node bin/thebird-craft.js ensure`, `sample`, `status`, `intent`, `open`, `descriptor`, and `stop`; MCP endpoints are `/__thebird/mcp/<gridcraft|wordcraft|pdfcraft>`. Sheet/doc/PDF intent selects the app, native processes start only per task, and document cards appear live through `window.THEBIRD_FEATURES`/SSE. See `docs/CRAFT_APPS.md`.


## In-browser fx normal-computer semantics

fx is configured with a user-wide capability prompt: bash, node, npm, npx, tjs, curl/wget, git, python3, pip, sqlite3, `/workspace` files, MCP/webserver routes, `fetch`, `EventSource`, `window.THEBIRD_WEBSERVERS`, `window.THEBIRD_CRAFT` and `window.THEBIRD_FEATURES` are available in-session. `web/fx-capabilities.js` supplies the prompt and refusal detector; `web/fx-in-page.js` uses runtime-wired host tools and normal-computer help text. Agents must not be told that terminal tools are unavailable or that the browser is a crippled JavaScript host.


## Flow

```
web/terminal.js -> web/pty-adapter.js -> web/shell-client.js -> postMessage -> web/shell-worker.js
       -> custom builtins (git, sqlite3, python3, pip, curl, wget)
```

The worker posts each streamed output chunk as `{ output }`, and each reply as `{ id, ok, result }` or `{ id, ok: false, error }`. The page appends streamed chunks as they arrive. The final result carries only notes and cancel text, so output is not printed twice.

Lines typed while a command runs wait in a queue and run in order. Ctrl-C while busy drops the queue and aborts the run's `AbortController`, which `curl` and `wget` pass to `fetch`, so a pending response is abandoned. `python3` and `pip` run in `web/python-worker.js`, a nested worker that holds Pyodide. Ctrl-C terminates that worker, which stops a busy script and abandons pip's requests. A cancel loses Python's in-memory state: globals, imports, packages installed by earlier `pip` runs, and files outside `/workspace`. Files a cancelled script wrote to `/workspace` are not kept, because the shell takes Python's writes only when a run finishes. The next `python3` starts Pyodide again.

The prompt shows the working directory, read back from the session file after each run. Each run starts with `(exit N);` for the previous status, so `$?` carries from one line to the next.

## Component map

| File | Role |
| --- | --- |
| `bin/thebird-relay.js` | Node entry point; reads `--port` and `--host`, starts the server. |
| `src/relay.js` | Node static server on 127.0.0.1 (see Relay). |
| `web/terminal.html` | Page markup: the full-window `#terminal` element, the xterm stylesheet and an empty favicon. |
| `web/terminal.js` | Page logic: creates the xterm.js terminal with its fit addon and the DOM renderer (the WebGL addon paints black on some GPU stacks), connects it to the adapter, handles `?run`, and sets `data-engine`, `data-busy`, `data-done` and `data-renderer` on the body. |
| `web/pty-adapter.js` | PTY-style adapter: keystrokes and paste in, output bytes out. Keeps the input line, cursor, history, Tab, the Ctrl keys and the run queue; `resize` sends the column and row count to the shell as the COLUMNS and LINES shell variables. |
| `web/shell-client.js` | Page-side client for the worker: `run`, `complete`, `cwd`, `cancel`, `onOutput`, `ready`. Its `cancel` sets the shared cancel word on an isolated page and replaces the worker if a cancelled run does not answer within 1.5 s. |
| `web/shell-worker.js` | Web Worker: hydrates OPFS, creates the shell, refuses background jobs, flushes OPFS. |
| `sqlite3` | sqlite/sqlite package in the edge sandbox (registry fixture in `web/edge-registry`, webc in `scripts/edge-pin.json`), run by `sqliteBuiltin` in `web/edge-builtin.js` with the working directory synced in and out. |
| `web/python-in-page.js` | `python3` and `pip` builtins: they forward to the Python worker, sync `/workspace` with it, and terminate it on cancel. |
| `web/python-worker.js` | Web Worker that holds Pyodide, runs `python3` scripts and installs pure packages with micropip. |
| `web/fx-in-page.js` | `fx` builtin over `web/vendor/fx/fx-core.wasm`. `fx ask` reads `globalThis.THEBIRD_FX` in the shell worker: the page sends its `apiKey`, `model` and `gatewayChatUrl` with each run message (`fxConfig` in `web/shell-client.js`), and `web/shell-worker.js` sets them before the command. The key is held in memory only. A bare `fx` asks the page to take over the terminal through `web/takeover.js`: the worker posts a `takeover` message, the page runs the TUI, and the page answers with `takeoverDone` carrying the exit status. |
| `web/fx-tui.js` | Page side of the bare `fx` takeover: runs `web/vendor/fx/fx-term.wasm` through the libfx terminal (`web/vendor/fx/wasm-terminal.js`). Its output goes to `web/ghostty-screen.js` as the VT, not to xterm.js directly. Keys and resize still go through the xterm adapter (`web/vendor/fx/xterm.js`). The credential and prompt-history hooks are in-memory stores, so nothing is persisted; a reload clears them. |
| `web/ghostty-screen.js` | Feeds the fx term's bytes into `web/vendor/ghostty/ghostty-vt.wasm` and redraws each frame into the xterm.js buffer, cell by cell, with a full frame per flush (`ghosttyAdapter`). A 16-byte viewport cell gives codepoint, fg and bg RGB, flags, width and grapheme length. The alternate-screen state is mirrored to `?1049h` and `?1049l`, and the cursor is placed from ghostty's render state. |
| `web/takeover.js` | Worker side of the takeover: `requestTakeover` posts the request and waits; `settleTakeover` resolves it when the page replies. The shell worker routes replies around its command queue. |
| `web/edge-builtin.js` | `npm` and `npx` builtins. The worker snapshots the working directory and posts `{name, argv, cwd, files}` to the page (`web/npm-request.js`, `web/shell-client.js`). The page's `web/npm-edge.js` runs the real npm CLI (`npm-cli.js` or `npx-cli.js`, unpacked from `web/vendor/npm-cli` into the sandbox) on the edge engine through the page-backed route, syncing the tree in and out. The worker applies the changed files to OPFS. |
| `web/vendor/npm/` | Generated by `scripts/vendor-npm.mjs`: `npm-libs.js` (esbuild iife of fflate 0.8.3, @noble/hashes 2.4.0, semver 7.8.6 and acorn 8.18.0, pinned by tarball integrity), `manifest.json`, and `web/vendor/npm/licenses/` with each package's LICENSE notice. The manifest records the bundle SHA-256 and the esbuild version. |
| `web/vendor/floosie/browser.js` | Bare JS browser build of floosie: chunks, codecs, processors and the browser stdio factory, which routes `rpc` chunks to named apps or the `*` default. No page module imports it since d7f31b5 removed the gm page module, its only consumer (gm attach and its attach API), so the Pages artifact leaves it out. |
| `web/shims/fs.js` | Synchronous in-memory tree hydrated from and flushed to OPFS. |
| `web/shims/fs-promises.js` | Promise wrappers over `fs.js`. |
| `web/shims/path.js` | `posix` path functions. |
| `web/shims/buffer.js` | `Buffer` over `Uint8Array`. |
| `web/shims/crypto.js` | `createHash` (sha1, sha256), `randomBytes`, `randomUUID`. |
| `web/vendor/acorn.mjs` | Vendored parser used by the commit gate. |
| `scripts/browser-driver.mjs` | Drives headless Chromium for the witness. |
| `scripts/lint-comments.mjs`, `scripts/lint-architecture.mjs`, `scripts/witness.mjs` | Lints and the browser witness (see Checks). |

## Command timeout

`COMMAND_TIMEOUT_MS` in `web/bash-shell.js` is 900000 (900 s). It is passed as `timeoutMs` to the page builtins (`runBuiltin`). The sandbox runs of a line have no separate limit in `web/bash-shell.js`.

The earlier shell's default was 30 s, which was too short. In one of seven recorded witness runs a cold `pip install` of tabulate failed with `execution timeout (30s)`. The first cold `python3` or `pip` call on the public site, on this link, took about 290 s to idle (5 MB stripped bundle at about 80 KB/s, then Pyodide start and the micropip wheel). With the former 300 s limit that call was cut: `pip --version` printed `error: resource limit exceeded: execution timeout (300s)`. Under contention the cold call took longer than 600 s: the architecture lint's live `python3 -c` probe, run while the witness ran, started at 03:42:04 and was cut at 03:52:04 with `error: resource limit exceeded: execution timeout (600s)`. Run alone, the same cold probe took 210 s, and run beside the witness it took 546 s. 900 s is about 1.5 times the slowest measured cold call. With 900 s, a cold tabulate install completes in about 19-28 s in the in-page shell, and `sleep 40` completes.

The witness checks the expiry through the component's own window: the terminal page takes a `commandTimeoutMs` URL parameter, the shell worker passes it to `createShell`, and one-second sleeps are cut at a 10 s window with `execution timeout (10s)`. The shipped window stays 900 s, and the witness checks that value in `web/bash-shell.js`. The expiry check takes a few seconds, so it fits in one foreground call.

Decision: the live 900 s cut is not witnessed. A single browser session would need about 935 s for the seventeen 55 s sleeps that pass the limit, and a witness call is capped at 600000 ms. Nothing can carry the session across calls without a process that outlives the call, and the owner ruled that out. The accepted witness is the static check of the shipped 900 s value in `web/bash-shell.js`, plus the 10 s window through the same expiry path.

## In-page builtins

| Builtin | Backing | Scope and limits |
| --- | --- | --- |
| `git` | isomorphic-git 1.44.11 (`web/vendor/isomorphic-git.mjs`), run in the page through `web/git-program.js` on `web/git-native.js` | `init`, `status` (porcelain v1 after a `## <branch>` line), `log [-n N]`, `diff` (working tree against HEAD, no hunk headers), `add`, `commit -m`, local `branch`, `checkout` and `checkout -b`. `--version` reports the library version. No remotes, `push`, `fetch`, `pull`, stash or path checkout. `.thebird/` is excluded from the index. |
| `python3` | Pyodide 314.0.7 core, unpacked in the page from the stripped bundle `pyodide-minimal.br` (`web/python-bundle.js`, brotli decoder `web/vendor/brotli/`) | `-c <code>` or `<file>`. The bundle is fetched and decoded on the first call, behind a tte-js splash (`web/splash.js`, `web/vendor/tte-js/`) that falls back to plain text. Each file's SHA-256 is checked against the bundle manifest and the core files against pins. Pyodide starts in `web/python-worker.js`. `/workspace` is mirrored into Pyodide's memory filesystem in that worker: before a call the shell sends the paths and the files whose revision (`revisionOf` in `web/shims/fs.js`) changed; after it the worker compares every Pyodide file with its mirror and returns the changed, new and deleted files, which the shell writes back. Errors show the output and summary with URLs removed. |
| `pip` | micropip 0.11.1 from the jsDelivr CDN, pinned to `v314.0.7` | `pip install <name>...`. Plain names only; version specifiers and URLs are refused. Names in the lock inside the bundle (`pyodide-lock.json`) are refused with `is part of the Pyodide package set`, because the bundle has no wheels for them. Pure wheels come from PyPI. Installed packages live in the Python worker's memory and are not written to OPFS. A cancel terminates that worker, so they are gone until installed again. |
| `curl`, `wget` | a node script run on the edge sandbox (`web/curl-in-page.js` through `runOnEdge` in `web/edge-builtin.js`) | `parseFetchArgs` in `web/curl-in-page.js` reads short clusters and long forms: `curl` takes `-s`, `-S`, `-f`, `-L`, `-k`, `-O`, `-o file` (`-o -` or `-o-` is stdout); `wget` takes `-q`, `-O file` (`-O-` or `-O -` is stdout) and fails with exit 8 on an HTTP error. A flag the page cannot honour is refused with the command to use instead. Only hosts that send CORS headers to the page, and localhost ports through the proxy, are reachable. |
| `fx` | fx core WebAssembly (`web/vendor/fx/fx-core.wasm`), libfx browser SDK, and `web/fx-in-page.js` | `fx` with no arguments opens the fx TUI in the page (`web/fx-tui.js`, `fx-term.wasm`, xterm.js as the VT), `fx --version` reads the generated manifest, `fx --help` prints the command surface, `fx check` verifies the WASM asset and JSPI, and `fx ask <prompt>` streams one libfx turn. `ask` reads `window.THEBIRD_FX` for `apiKey`, optional `model`, and optional `gatewayChatUrl`; no credential is committed or written to OPFS. The WASM core needs WebAssembly JSPI. |
| `web/vendor/ghostty/` | `ghostty-vt.wasm` 0.4.0 from the npm package `ghostty-web` (MIT), unmodified. The package's LICENSE and NOTICE sit beside it. The SHA-256 and size are in NOTICE. | Terminal emulation for `web/ghostty-screen.js`. Only the wasm is shipped; no JavaScript from the package is used. |

The page's shell functions `which`, `command -v` and `type` (`web/shell-split.js`, `lookupAnswer`) answer for page builtins, and each in-page builtin reports as a builtin, and `which` prints the name for it. Other names go to the sandbox bash.

The terminal dispatches each line to the page builtins or to sandbox bash, and the shell keeps a job table for background `&` lines.

Background jobs run in the page shell. `cmd &` runs the line in the dispatcher without waiting and prints its job number; `jobs` lists the job table and `wait` waits for the named jobs, or for all of them. Witnessed by group 130 (job-table). Commands the page does not have run in the sandbox, and a host binary that is not in the page, such as `ruby`, exits 127.

## Commit gate

`git commit -m` runs `web/commit-gate.js` before committing. Each check is named in the refusal:

- `index`: no staged copy differs from the working tree.
- `staged`: something is staged.
- `syntax`: each committed `.js`, `.mjs` or `.cjs` parses with the vendored acorn, as a module (`.cjs` as a script).
- `ascii`: each committed text file is ASCII. Binary files are skipped when a NUL byte appears in the first 8000 bytes.
- `docs`: `README.md`, `AGENTS.md`, `ARCHITECTURE.md` and `DESIGN.md` are in the commit, and each backticked repo path in them exists in the commit.
- `smoke`: a file round trip, and a git blob hash of a fixed payload that matches git's. A changed payload hashes differently. The scratch directory `.thebird/gate-smoke` is removed afterwards.

The gate does not judge meaning or behaviour, does not check doc claims beyond path existence, and does not check CommonJS-only constructs in `.js` files. It lists these in `NOT_COVERED`. The commit is made as the author set in `web/git-program.js`.

## OPFS shim

`web/shims/fs.js` is a synchronous in-memory tree. `hydrate()` loads it from OPFS at start, and `flushFs()` writes dirty files back after each worker message. Writes are write-behind, so each reply waits for the flush.

Symlinks are link entries. Reads, writes, `stat`, `readdir`, `open` and `realpath` follow them up to 40 levels. `lstat`, `readlink`, `unlink`, `rm` and `rename` act on the link itself. The link table is `/.thebird/links.json`.

`fs.watch` is a no-op, and there are no file modes or locks. `fs-promises.js` wraps the same calls in promises.

## Relay

`src/relay.js` serves the page and the thebird API on one origin. It binds `127.0.0.1` by default, and `--port` and `--host` change that. The API is `createThebirdHandler` from `src/web-host.js`, the same handler the canonical host uses, so `/__thebird/state`, `/__thebird/mcp/thebird`, `/__thebird/registry` (GET, POST, DELETE), `/__thebird/events`, `/__thebird/progress`, `/sites/<id>/` and `/__thebird/port/<port>/` behave the same on both. `/` serves `web/terminal.html`, `/web/*` serves files under `web/` (paths that leave `web/` are refused), and anything else is 404. Other methods on a static path get 405 with `Allow: GET, HEAD`. `npm start` (`scripts/start-thebird.mjs`) also starts the canonical host through `src/web-host-manager.js`, building `_site` first when it is missing or older than the web sources.

Every response carries `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`, so the page is cross-origin isolated. A static host serving the page needs the same two headers.



## Vendored and generated files

- Committed bundles: `web/vendor/acorn.mjs`, `web/vendor/isomorphic-git.mjs` and the libfx modules in `web/vendor/fx/`. They keep their upstream comments and are not edited.
- Pyodide is not vendored or generated: the page fetches the stripped bundle at run time, and the witness reads the Pyodide 314.0.7 lock from its pinned jsDelivr URL (`https://cdn.jsdelivr.net/pyodide/v314.0.7/full/pyodide-lock.json`) and checks its SHA-256 before it reads micropip from it.
- Committed and generated: `web/vendor/fx/` from `scripts/vendor-fx.mjs` (the libfx SDK modules and the two WASM files, from a clean export of fx's main branch named by `FX_REPO`; `manifest.json` records each file's SHA-256 and the fx commit). The WASM is rebuilt with Zig 0.17.1 only when it is missing or `FX_REBUILD=1`. Pages verifies the committed files against the manifest and rebuilds from gmfx only when a read token secret is set.
- Committed and generated: `web/vendor/floosie/` from `scripts/vendor-floosie.mjs`, a bare JS browser bundle from floosie `main` with no `node:` imports. No page module imports it since the gm builtin was removed; the bundle and its build step are kept. `manifest.json` records the floosie commit and the bundle SHA-256. Pages rebuilds it from floosie `main` on each deploy.
- Committed third-party, unmodified: `web/vendor/brotli/` holds `brotli-dec-wasm` 2.3.2 from npm (`brotli_dec_wasm.js` and `brotli_dec_wasm_bg.wasm`, byte-identical to the package's pkg directory). `web/vendor/tte-js/` is the tte-js project from github.com/flaviocopes at commit `9b120c2f65d48f996a027ef061712bb87ad467bb`. The `laseretch` effect was used by the earlier boot splash. `web/splash.js` no longer imports tte-js: the splash is an ASCII `thebird` logo in a centred `<pre>`, animated by a frame timer. `web/vendor/tte-js/` is kept, unimported, and flagged for the owner's removal decision.
- pip fetches micropip at run time from the CDN. Nothing is vendored beyond the Pyodide core. Wheels are not added to `web/vendor/` without owner approval.

## Checks

- `npm run check` runs `node --check` on the server, the scripts and the web files.
- `npm run lint:comments` (`scripts/lint-comments.mjs`) lists each comment in repo-owned tracked files with its file and line, and exits non-zero when there are any. Vendored bundles with comments are reported as VENDORED when their upstream is recorded. A tracked file of an unknown type fails.
- `npm run lint:architecture` (`scripts/lint-architecture.mjs`) checks the claims in `ARCHITECTURE.md` and `AGENTS.md` against the code and records the `cc242f5` check. Its live checks need `web/vendor/edge/` present, because the lint does not generate it.
- `npm run witness` (`scripts/witness.mjs`) drives headless Chromium through `scripts/browser-driver.mjs`, using `CHROME_BIN`, and checks the in-page shell end to end.
- The witness groups are one file each in `scripts/witness/groups/`. The helpers they share are in `scripts/witness/shared.mjs`, and `scripts/witness.mjs` keeps the runner.

## Fresh-tree notes

- A tree from `git archive` has no `.git`. The lints call git, so they cannot run there.
- The `cc242f5` record (the owner commit) reports PASS when the object resolves to a commit. It reports UNVERIFIED (no history) only when the object does not resolve and the tree has one commit. It FAILs when the object does not resolve on a tree with more history.






The gate counts as passing only when the wasm links with zero undefined symbols. Node stays only as the static server.


`tjs -e` evaluates its code as an ES module, so `import { Database } from 'tjs:sqlite'` works. A module that rejects, and a promise that rejects with no handler, reports `Uncaught ...` and exits non-zero.

The earlier gm-backed CLI and library were removed at `0538b2c`. The later gm builtin, a stdio MCP server over a C++ WebAssembly core, was removed too; fx covers its role in the page.

## Hosted webserver system

`src/webserver-registry.js` owns `.thebird/webservers.json` and `.thebird/webservers/<id>/`. `bin/thebird-webserver.js` provides register/unregister/list/status commands. `src/web-host.js` adds live `/__thebird/*` and `/sites/<id>/*` APIs atop the canonical static host: registry, EventSource HMR, MCP descriptors/proxy and progress feedback. `sdk/node/index.js` and `sdk/browser/index.js` are the shared SDK. `web/webserver-shell.js` renders the responsive shell on the normal `/` page; `web/prompts.json` is the user-wide agent prompt. The contract is `docs/WEBSERVER_STANDARD.md`.


## Lazy Craft apps

GridCraft, WordCraft and PDFCraft are lazy native Node CLI adapters registered as live webservers. Use `node bin/thebird-craft.js ensure`, `sample`, `status`, `intent`, `open`, `descriptor`, and `stop`; MCP endpoints are `/__thebird/mcp/<gridcraft|wordcraft|pdfcraft>`. Sheet/doc/PDF intent selects the app, native processes start only per task, and document cards appear live through `window.THEBIRD_FEATURES`/SSE. See `docs/CRAFT_APPS.md`.


## In-browser fx normal-computer semantics

fx is configured with a user-wide capability prompt: bash, node, npm, npx, tjs, curl/wget, git, python3, pip, sqlite3, `/workspace` files, MCP/webserver routes, `fetch`, `EventSource`, `window.THEBIRD_WEBSERVERS`, `window.THEBIRD_CRAFT` and `window.THEBIRD_FEATURES` are available in-session. `web/fx-capabilities.js` supplies the prompt and refusal detector; `web/fx-in-page.js` uses runtime-wired host tools and normal-computer help text. Agents must not be told that terminal tools are unavailable or that the browser is a crippled JavaScript host.


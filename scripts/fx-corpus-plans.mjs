export const PLANS = {
  "static-site": {
    "steps": [
      {
        "command": "mkdir -p corpus-site/css && cat > corpus-site/index.html << 'EOF'\n<!doctype html>\n<html><head><link rel=\"stylesheet\" href=\"css/app.css\"><title>Site</title></head>\n<body><h1>Welcome</h1></body></html>\nEOF\necho written",
        "expect": [
          "written"
        ]
      },
      {
        "command": "cat > corpus-site/css/app.css << 'EOF'\nh1 { color: navy; }\nEOF\ncat corpus-site/css/app.css",
        "expect": [
          "color: navy"
        ]
      },
      {
        "command": "sed -i 's/Welcome/Hello there/' corpus-site/index.html && grep -n 'Hello there' corpus-site/index.html",
        "expect": [
          "Hello there"
        ]
      },
      {
        "command": "find corpus-site -type f | sort",
        "expect": [
          "corpus-site/css/app.css",
          "corpus-site/index.html"
        ]
      }
    ],
    "answer": "SITE-DONE"
  },
  "repo": {
    "steps": [
      {
        "command": "mkdir -p corpus-repo && printf '%s\\n' 'export const add = (a, b) => a - b;' > corpus-repo/math.js && printf '%s\\n' \"import { add } from './math.js';\" \"if (add(2, 3) !== 5) { console.log('FAIL'); process.exit(1); }\" \"console.log('PASS');\" > corpus-repo/test.mjs && ls corpus-repo",
        "expect": [
          "math.js",
          "test.mjs"
        ]
      },
      {
        "command": "cat corpus-repo/math.js",
        "expect": [
          "a - b"
        ]
      },
      {
        "command": "sed -i 's/a - b/a + b/' corpus-repo/math.js && grep -n 'a + b' corpus-repo/math.js",
        "expect": [
          "a + b"
        ]
      },
      {
        "command": "node corpus-repo/test.mjs",
        "expect": [
          "PASS"
        ]
      }
    ],
    "answer": "REPO-DONE"
  },
  "script": {
    "steps": [
      {
        "command": "mkdir -p corpus-script/logs && printf 'ok\\nERROR a\\n' > corpus-script/logs/a.log && printf 'ERROR b\\nERROR c\\n' > corpus-script/logs/b.log && echo ready",
        "expect": [
          "ready"
        ]
      },
      {
        "command": "cat > corpus-script/report.sh << 'EOF'\n#!/bin/sh\nfind corpus-script/logs -name '*.log' | sort | while read f; do grep -c ERROR \"$f\" | sed \"s|^|$f: |\"; done | awk -F': ' '{ total += $2 } END { print \"total errors:\", total }'\nEOF\necho saved",
        "expect": [
          "saved"
        ]
      },
      {
        "command": "sh corpus-script/report.sh",
        "expect": [
          "total errors: 3"
        ]
      }
    ],
    "answer": "SCRIPT-DONE"
  },
  "showcase": {
    "steps": [
      {
        "command": "mkdir -p /workspace/showcase && cat > /workspace/showcase/index.html << 'EOF'\n<!doctype html>\n<html><head><title>Showcase</title></head>\n<body><h1>Showcase page</h1></body></html>\nEOF\ncat /workspace/showcase/index.html",
        "expect": [
          "Showcase page"
        ]
      },
      {
        "tool": "thebird_register",
        "args": {
          "id": "showcase",
          "title": "Showcase",
          "description": "a page made by fx",
          "dir": "/workspace/showcase"
        },
        "expect": [
          "showcase"
        ]
      }
    ],
    "answer": "SHOW-DONE",
    "checkPage": "(async () => { let html = ''; let route = 'page'; try { if (navigator.serviceWorker?.controller) { route = 'service-worker'; html = await fetch('sites/showcase/', { signal: AbortSignal.timeout(8000) }).then((response) => response.text()); } else { const site = globalThis.THEBIRD_PAGE_SITES?.showcase; html = site ? atob(site.files['index.html'].data) : ''; } globalThis.__pageCheck = JSON.stringify({ served: html.includes('Showcase page'), shell: document.querySelector('[data-webserver-id=showcase]') !== null, route }); } catch (error) { globalThis.__pageCheck = JSON.stringify({ error: String(error), route }); } })()",
  },
  "progress-gui": {
    "steps": [
      {
        "command": "mkdir -p /workspace/progress && cat > /workspace/progress/index.html << 'EOF'\n<!doctype html>\n<html><head><title>Work progress</title></head>\n<body><h1>Work progress</h1><progress value=\"2\" max=\"3\"></progress>\n<ol><li>plan: done</li><li>build: done</li><li>publish: working</li></ol></body></html>\nEOF\ncat /workspace/progress/index.html",
        "expect": [
          "Work progress"
        ]
      },
      {
        "tool": "thebird_register",
        "args": {
          "id": "progress",
          "title": "Work progress",
          "description": "a GUI that shows how the work is progressing",
          "dir": "/workspace/progress"
        },
        "expect": [
          "progress"
        ]
      }
    ],
    "answer": "PROGRESS-DONE",
    "checkPage": "(async () => { let html = ''; let route = 'page'; try { if (navigator.serviceWorker?.controller) { route = 'service-worker'; html = await fetch('sites/progress/', { signal: AbortSignal.timeout(8000) }).then((response) => response.text()); } else { const site = globalThis.THEBIRD_PAGE_SITES?.progress; html = site ? atob(site.files['index.html'].data) : ''; } globalThis.__pageCheck = JSON.stringify({ served: html.includes('Work progress'), shell: document.querySelector('[data-webserver-id=progress]') !== null, route }); } catch (error) { globalThis.__pageCheck = JSON.stringify({ error: String(error), route }); } })()",
  }
};

# Parser mutation survivors (web/shell-parse.js)

Generated from the mutation sweep (scripts/mutate-sweep.mjs web/shell-parse.js, MUTATE_CHECK=test/shell-parse.test.mjs) over 1,568 mutants: 418 caught, 1,150 survived, 0 hangs. Each id is the mutant index in the sweep; reproduce one with: node scripts/mutate-sweep.mjs web/shell-parse.js out.json --from=<id> --to=<id+1> (with MUTATE_CHECK set). Cause: reached-output-unchanged = its line runs in the golden corpus but the output does not change; unreached-by-corpus = no golden script runs the line.

| id | line | rule | occurrence | original → mutant | cause | source |
|---|---|---|---|---|---|---|
| 1 | 3 | 22 | 1 | '\t' → +X | reached-output-unchanged | const BREAKS = new Set([' ', '\t', '\r', '\n', ';', '&', '\|', '<', '>', '(', ')']); |
| 2 | 3 | 22 | 2 | '\r' → +X | reached-output-unchanged | const BREAKS = new Set([' ', '\t', '\r', '\n', ';', '&', '\|', '<', '>', '(', ')']); |
| 5 | 3 | 22 | 5 | '&' → +X | reached-output-unchanged | const BREAKS = new Set([' ', '\t', '\r', '\n', ';', '&', '\|', '<', '>', '(', ')']); |
| 6 | 3 | 22 | 6 | '\|' → +X | reached-output-unchanged | const BREAKS = new Set([' ', '\t', '\r', '\n', ';', '&', '\|', '<', '>', '(', ')']); |
| 7 | 3 | 22 | 7 | '<' → +X | reached-output-unchanged | const BREAKS = new Set([' ', '\t', '\r', '\n', ';', '&', '\|', '<', '>', '(', ')']); |
| 11 | 4 | 6 | 0 |  +  →  -  | reached-output-unchanged | const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']) |
| 13 | 4 | 6 | 2 |  +  →  -  | reached-output-unchanged | const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']) |
| 15 | 4 | 22 | 1 | '4' → +X | reached-output-unchanged | const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']) |
| 16 | 4 | 22 | 2 | '5' → +X | reached-output-unchanged | const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']) |
| 17 | 4 | 22 | 3 | '6' → +X | reached-output-unchanged | const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']) |
| 18 | 4 | 22 | 4 | '7' → +X | reached-output-unchanged | const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']) |
| 19 | 4 | 22 | 5 | '8' → +X | reached-output-unchanged | const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']) |
| 20 | 4 | 22 | 6 | '9' → +X | reached-output-unchanged | const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']) |
| 21 | 4 | 22 | 7 | '>>' → +X | reached-output-unchanged | const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']) |
| 23 | 4 | 22 | 9 | '>' → +X | reached-output-unchanged | const FD_OPS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '>>', fd + '>&', fd + '>']) |
| 24 | 6 | 6 | 0 |  +  →  -  | reached-output-unchanged | const FD_INPUTS = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<'); |
| 25 | 6 | 22 | 0 | '3' → +X | reached-output-unchanged | const FD_INPUTS = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<'); |
| 26 | 6 | 22 | 1 | '4' → +X | reached-output-unchanged | const FD_INPUTS = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<'); |
| 27 | 6 | 22 | 2 | '5' → +X | reached-output-unchanged | const FD_INPUTS = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<'); |
| 28 | 6 | 22 | 3 | '6' → +X | reached-output-unchanged | const FD_INPUTS = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<'); |
| 29 | 6 | 22 | 4 | '7' → +X | reached-output-unchanged | const FD_INPUTS = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<'); |
| 30 | 6 | 22 | 5 | '8' → +X | reached-output-unchanged | const FD_INPUTS = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<'); |
| 31 | 6 | 22 | 6 | '9' → +X | reached-output-unchanged | const FD_INPUTS = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<'); |
| 32 | 6 | 22 | 7 | '<' → +X | reached-output-unchanged | const FD_INPUTS = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<'); |
| 33 | 7 | 6 | 0 |  +  →  -  | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 34 | 7 | 6 | 1 |  +  →  -  | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 35 | 7 | 22 | 0 | '3' → +X | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 36 | 7 | 22 | 1 | '4' → +X | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 37 | 7 | 22 | 2 | '5' → +X | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 38 | 7 | 22 | 3 | '6' → +X | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 39 | 7 | 22 | 4 | '7' → +X | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 40 | 7 | 22 | 5 | '8' → +X | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 41 | 7 | 22 | 6 | '9' → +X | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 42 | 7 | 22 | 7 | '<<<' → +X | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 43 | 7 | 22 | 8 | '<<' → +X | reached-output-unchanged | const FD_HEREDOCS = ['3', '4', '5', '6', '7', '8', '9'].flatMap((fd) => [fd + '<<<', fd + '<<']); |
| 44 | 8 | 22 | 0 | '1<<<' → +X | reached-output-unchanged | const FD1_HEREDOCS = ['1<<<', '1<<-', '1<<']; |
| 45 | 8 | 22 | 1 | '1<<-' → +X | reached-output-unchanged | const FD1_HEREDOCS = ['1<<<', '1<<-', '1<<']; |
| 46 | 8 | 22 | 2 | '1<<' → +X | reached-output-unchanged | const FD1_HEREDOCS = ['1<<<', '1<<-', '1<<']; |
| 47 | 9 | 6 | 0 |  +  →  -  | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 48 | 9 | 22 | 0 | '3' → +X | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 49 | 9 | 22 | 1 | '4' → +X | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 50 | 9 | 22 | 2 | '5' → +X | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 51 | 9 | 22 | 3 | '6' → +X | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 52 | 9 | 22 | 4 | '7' → +X | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 53 | 9 | 22 | 5 | '8' → +X | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 54 | 9 | 22 | 6 | '9' → +X | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 55 | 9 | 22 | 7 | '<<' → +X | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 56 | 9 | 22 | 8 | '1<<' → +X | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 57 | 9 | 22 | 9 | '1<<-' → +X | reached-output-unchanged | const FD_HEREDOC_BODIES = ['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd + '<<').concat(['1<<',  |
| 58 | 10 | 22 | 0 | '0<<<' → +X | reached-output-unchanged | const FD0_OPS = { '0<<<': '<<<', '0<<-': '<<-', '0<<': '<<', '0<': '<' }; |
| 59 | 10 | 22 | 1 | '<<<' → +X | reached-output-unchanged | const FD0_OPS = { '0<<<': '<<<', '0<<-': '<<-', '0<<': '<<', '0<': '<' }; |
| 60 | 10 | 22 | 2 | '0<<-' → +X | reached-output-unchanged | const FD0_OPS = { '0<<<': '<<<', '0<<-': '<<-', '0<<': '<<', '0<': '<' }; |
| 61 | 10 | 22 | 3 | '<<-' → +X | reached-output-unchanged | const FD0_OPS = { '0<<<': '<<<', '0<<-': '<<-', '0<<': '<<', '0<': '<' }; |
| 62 | 10 | 22 | 4 | '0<<' → +X | reached-output-unchanged | const FD0_OPS = { '0<<<': '<<<', '0<<-': '<<-', '0<<': '<<', '0<': '<' }; |
| 63 | 10 | 22 | 5 | '<<' → +X | reached-output-unchanged | const FD0_OPS = { '0<<<': '<<<', '0<<-': '<<-', '0<<': '<<', '0<': '<' }; |
| 64 | 10 | 22 | 6 | '0<' → +X | reached-output-unchanged | const FD0_OPS = { '0<<<': '<<<', '0<<-': '<<-', '0<<': '<<', '0<': '<' }; |
| 65 | 10 | 22 | 7 | '<' → +X | reached-output-unchanged | const FD0_OPS = { '0<<<': '<<<', '0<<-': '<<-', '0<<': '<<', '0<': '<' }; |
| 66 | 11 | 6 | 0 |  +  →  -  | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 67 | 11 | 22 | 0 | '<&' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 68 | 11 | 22 | 1 | '0<&' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 69 | 11 | 22 | 2 | '1<&' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 70 | 11 | 22 | 3 | '2<&' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 71 | 11 | 22 | 4 | '3' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 72 | 11 | 22 | 5 | '4' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 73 | 11 | 22 | 6 | '5' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 74 | 11 | 22 | 7 | '6' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 75 | 11 | 22 | 8 | '7' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 76 | 11 | 22 | 9 | '8' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 77 | 11 | 22 | 10 | '9' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 78 | 11 | 22 | 11 | '<&' → +X | reached-output-unchanged | const DUP_IN_OPS = ['<&', '0<&', '1<&', '2<&', ...['3', '4', '5', '6', '7', '8', '9'].map((fd) => fd |
| 82 | 13 | 22 | 1 | '1<>' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 83 | 13 | 22 | 2 | '1<' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 86 | 13 | 22 | 5 | '2>&' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 87 | 13 | 22 | 6 | '1>>' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 88 | 13 | 22 | 7 | '1>&' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 89 | 13 | 22 | 8 | '1>' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 90 | 13 | 22 | 9 | '>&' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 92 | 13 | 22 | 11 | '&>>' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 93 | 13 | 22 | 12 | '&>' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 96 | 13 | 22 | 15 | '\|&' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 100 | 13 | 22 | 19 | '<<<' → +X | reached-output-unchanged | const OPERATORS = ['<<-', ...FD1_HEREDOCS, ...DUP_IN_OPS, '1<>', '1<', ...Object.keys(FD0_OPS), ...F |
| 113 | 14 | 22 | 5 | '<<<' → +X | reached-output-unchanged | const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_ |
| 114 | 14 | 22 | 6 | '1<' → +X | reached-output-unchanged | const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_ |
| 115 | 14 | 22 | 7 | '1<>' → +X | reached-output-unchanged | const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_ |
| 116 | 14 | 22 | 8 | '&>' → +X | reached-output-unchanged | const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_ |
| 117 | 14 | 22 | 9 | '&>>' → +X | reached-output-unchanged | const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_ |
| 121 | 14 | 22 | 13 | '2>&' → +X | reached-output-unchanged | const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_ |
| 122 | 14 | 22 | 14 | '1>>' → +X | reached-output-unchanged | const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_ |
| 123 | 14 | 22 | 15 | '1>&' → +X | reached-output-unchanged | const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_ |
| 124 | 14 | 22 | 16 | '1>' → +X | reached-output-unchanged | const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_ |
| 125 | 14 | 22 | 17 | '>&' → +X | reached-output-unchanged | const REDIRECTS = new Set(['>', '>>', '<', '<<', '<<-', '<<<', ...FD1_HEREDOCS, '1<', '1<>', ...DUP_ |
| 126 | 16 | 22 | 0 | '\n' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 127 | 16 | 22 | 1 | '\t' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 128 | 16 | 22 | 2 | '\r' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 129 | 16 | 22 | 3 | '\x07' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 130 | 16 | 22 | 4 | '\b' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 131 | 16 | 22 | 5 | '\f' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 132 | 16 | 22 | 6 | '\v' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 133 | 16 | 22 | 7 | '\x1b' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 134 | 16 | 22 | 8 | '\\' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 135 | 16 | 22 | 9 | '\\' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 136 | 16 | 22 | 10 | '"' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 137 | 16 | 22 | 11 | '"' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 138 | 16 | 22 | 12 | '": "' → +X | reached-output-unchanged | const ESCAPES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\':  |
| 139 | 20 | 22 | 0 | '==' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 140 | 20 | 22 | 1 | '=' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 141 | 20 | 22 | 2 | '!=' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 142 | 20 | 22 | 3 | '=~' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 143 | 20 | 22 | 4 | '<' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 144 | 20 | 22 | 5 | '>' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 145 | 20 | 22 | 6 | '-eq' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 146 | 20 | 22 | 7 | '-ne' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 147 | 20 | 22 | 8 | '-lt' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 148 | 20 | 22 | 9 | '-le' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 149 | 20 | 22 | 10 | '-gt' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 150 | 20 | 22 | 11 | '-ge' → +X | reached-output-unchanged | const CONDITIONAL_BINARY = new Set(['==', '=', '!=', '=~', '<', '>', '-eq', '-ne', '-lt', '-le', '-g |
| 151 | 31 | 6 | 0 |  +  →  -  | unreached-by-corpus | this.text = 'bash: line ' + line + ': ' + name + ': readonly variable'; |
| 152 | 31 | 6 | 1 |  +  →  -  | unreached-by-corpus | this.text = 'bash: line ' + line + ': ' + name + ': readonly variable'; |
| 153 | 31 | 6 | 2 |  +  →  -  | unreached-by-corpus | this.text = 'bash: line ' + line + ': ' + name + ': readonly variable'; |
| 154 | 31 | 6 | 3 |  +  →  -  | unreached-by-corpus | this.text = 'bash: line ' + line + ': ' + name + ': readonly variable'; |
| 155 | 31 | 22 | 0 | 'bash: line ' → +X | unreached-by-corpus | this.text = 'bash: line ' + line + ': ' + name + ': readonly variable'; |
| 156 | 31 | 22 | 1 | ': ' → +X | unreached-by-corpus | this.text = 'bash: line ' + line + ': ' + name + ': readonly variable'; |
| 157 | 31 | 22 | 2 | ': readonly variable' → +X | unreached-by-corpus | this.text = 'bash: line ' + line + ': ' + name + ': readonly variable'; |
| 175 | 82 | 11 | 0 |  <  →  <=  | reached-output-unchanged | for (let i = start; i < src.length; i++) { |
| 177 | 83 | 22 | 0 | '\\' → +X | reached-output-unchanged | if (src[i] === '\\') i++; |
| 180 | 90 | 6 | 0 |  +  →  -  | reached-output-unchanged | for (let j = start + 1; j < src.length; j++) { |
| 181 | 90 | 11 | 0 |  <  →  <=  | reached-output-unchanged | for (let j = start + 1; j < src.length; j++) { |
| 183 | 91 | 22 | 0 | '\\' → +X | reached-output-unchanged | if (src[j] === '\\') j++; |
| 186 | 94 | 22 | 0 | 'double quote' → +X | unreached-by-corpus | throw unterminated('double quote', start); |
| 187 | 99 | 11 | 0 |  <  →  <=  | reached-output-unchanged | for (let i = start; i < src.length; i++) { |
| 189 | 101 | 22 | 0 | '\\' → +X | reached-output-unchanged | if (c === '\\') i++; |
| 191 | 103 | 6 | 0 |  +  →  -  | unreached-by-corpus | const end = src.indexOf("'", i + 1); |
| 192 | 104 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (end < 0) throw unterminated('single quote', i); |
| 193 | 104 | 22 | 0 | 'single quote' → +X | unreached-by-corpus | if (end < 0) throw unterminated('single quote', i); |
| 195 | 106 | 22 | 0 | '"' → +X | reached-output-unchanged | } else if (c === '"') i = skipDoubleQuote(src, i); |
| 202 | 110 | 22 | 0 | 'command substitution' → +X | unreached-by-corpus | throw unterminated('command substitution'); |
| 203 | 115 | 22 | 0 | 'slice' → +X | reached-output-unchanged | if (slice) return { k: 'slice', name: slice[1], index: slice[2], offset: slice[3], length: slice[4]  |
| 204 | 117 | 22 | 0 | 'keys' → +X | reached-output-unchanged | if (keys) return { k: 'keys', name: keys[1], index: keys[2] }; |
| 205 | 120 | 22 | 0 | 'len' → +X | reached-output-unchanged | if (m[1]) return { k: 'len', name: m[2], index: m[3] }; |
| 207 | 126 | 6 | 0 |  +  →  -  | reached-output-unchanged | return matchParen(src, dollar + 1); |
| 218 | 137 | 22 | 1 | 'bad arithmetic expansion' → +X | reached-output-unchanged | if (src[close - 1] !== ')') throw syntaxError('bad arithmetic expansion'); |
| 231 | 145 | 6 | 0 |  +  →  -  | reached-output-unchanged | const close = src.indexOf('}', i + 2); |
| 233 | 146 | 11 | 0 |  <  →  <=  | reached-output-unchanged | if (close < 0) throw unterminated('parameter expansion', i); |
| 234 | 146 | 22 | 0 | 'parameter expansion' → +X | reached-output-unchanged | if (close < 0) throw unterminated('parameter expansion', i); |
| 245 | 152 | 6 | 0 |  +  →  -  | unreached-by-corpus | return { part: { k: 'lit', s: '$' }, end: i + 1 }; |
| 246 | 152 | 22 | 0 | 'lit' → +X | unreached-by-corpus | return { part: { k: 'lit', s: '$' }, end: i + 1 }; |
| 247 | 152 | 22 | 1 | '$' → +X | unreached-by-corpus | return { part: { k: 'lit', s: '$' }, end: i + 1 }; |
| 251 | 160 | 14 | 0 |  >=  →  >  | reached-output-unchanged | if (j >= src.length) throw unterminated('double quote', i); |
| 253 | 162 | 0 | 0 | === → !== | reached-output-unchanged | if (c === '\\' && src[j + 1] === '\n') { |
| 254 | 162 | 0 | 1 | === → !== | reached-output-unchanged | if (c === '\\' && src[j + 1] === '\n') { |
| 255 | 162 | 4 | 0 | && → \|\| | reached-output-unchanged | if (c === '\\' && src[j + 1] === '\n') { |
| 256 | 162 | 6 | 0 |  +  →  -  | reached-output-unchanged | if (c === '\\' && src[j + 1] === '\n') { |
| 257 | 162 | 22 | 0 | '\\' → +X | reached-output-unchanged | if (c === '\\' && src[j + 1] === '\n') { |
| 258 | 162 | 22 | 1 | '\n' → +X | reached-output-unchanged | if (c === '\\' && src[j + 1] === '\n') { |
| 261 | 164 | 6 | 0 |  +  →  -  | reached-output-unchanged | } else if (c === '\\' && '$`"\\\n'.includes(src[j + 1])) { |
| 262 | 164 | 22 | 0 | '\\' → +X | reached-output-unchanged | } else if (c === '\\' && '$`"\\\n'.includes(src[j + 1])) { |
| 263 | 164 | 22 | 1 | '$`"\\\n' → +X | reached-output-unchanged | } else if (c === '\\' && '$`"\\\n'.includes(src[j + 1])) { |
| 264 | 165 | 6 | 0 |  +  →  -  | unreached-by-corpus | lit += src[j + 1]; |
| 266 | 167 | 22 | 0 | '`' → +X | reached-output-unchanged | } else if (c === '`') { |
| 267 | 168 | 22 | 0 | 'sq' → +X | unreached-by-corpus | if (lit) parts.push({ k: 'sq', s: lit }); |
| 268 | 170 | 6 | 0 |  +  →  -  | unreached-by-corpus | const end = backquoteEnd(src, j + 1); |
| 269 | 171 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (end < 0) throw unterminated('backquote', j); |
| 270 | 171 | 22 | 0 | 'backquote' → +X | unreached-by-corpus | if (end < 0) throw unterminated('backquote', j); |
| 271 | 172 | 6 | 0 |  +  →  -  | unreached-by-corpus | parts.push({ k: 'cmd', src: src.slice(j + 1, end).replace(/\\([`\\$])/g, '$1') }); |
| 272 | 172 | 22 | 0 | 'cmd' → +X | unreached-by-corpus | parts.push({ k: 'cmd', src: src.slice(j + 1, end).replace(/\\([`\\$])/g, '$1') }); |
| 273 | 172 | 22 | 1 | '$1' → +X | unreached-by-corpus | parts.push({ k: 'cmd', src: src.slice(j + 1, end).replace(/\\([`\\$])/g, '$1') }); |
| 274 | 173 | 6 | 0 |  +  →  -  | unreached-by-corpus | j = end + 1; |
| 277 | 175 | 22 | 0 | 'sq' → +X | reached-output-unchanged | if (lit) parts.push({ k: 'sq', s: lit }); |
| 286 | 202 | 11 | 0 |  <  →  <=  | reached-output-unchanged | if (end < 0) throw unterminated('single quote', i); |
| 296 | 210 | 6 | 0 |  +  →  -  | reached-output-unchanged | } else if (c === '\\' && src[i + 1] === '\n') { |
| 297 | 210 | 22 | 0 | '\\' → +X | reached-output-unchanged | } else if (c === '\\' && src[i + 1] === '\n') { |
| 298 | 210 | 22 | 1 | '\n' → +X | reached-output-unchanged | } else if (c === '\\' && src[i + 1] === '\n') { |
| 306 | 219 | 11 | 0 |  <  →  <=  | reached-output-unchanged | if (end < 0) throw unterminated('backquote', i); |
| 307 | 219 | 22 | 0 | 'backquote' → +X | reached-output-unchanged | if (end < 0) throw unterminated('backquote', i); |
| 310 | 220 | 22 | 1 | '$1' → +X | reached-output-unchanged | parts.push({ k: 'cmd', src: src.slice(i + 1, end).replace(/\\([`\\$])/g, '$1') }); |
| 315 | 236 | 22 | 0 | 'dq' → +X | reached-output-unchanged | const textOf = (part) => (part.k === 'dq' ? part.parts.map(textOf).join('') : part.s ?? ''); |
| 321 | 238 | 22 | 1 | 'dq' → +X | reached-output-unchanged | const isQuoted = (part) => part.k === 'sq' \|\| part.k === 'dq'; |
| 325 | 250 | 0 | 1 | === → !== | reached-output-unchanged | if (c === '\\' && text[i + 1] === '\n') { |
| 327 | 250 | 6 | 0 |  +  →  -  | reached-output-unchanged | if (c === '\\' && text[i + 1] === '\n') { |
| 328 | 250 | 22 | 0 | '\\' → +X | reached-output-unchanged | if (c === '\\' && text[i + 1] === '\n') { |
| 329 | 250 | 22 | 1 | '\n' → +X | reached-output-unchanged | if (c === '\\' && text[i + 1] === '\n') { |
| 333 | 252 | 6 | 0 |  +  →  -  | reached-output-unchanged | } else if (c === '\\' && !arithmetic && '$`\\'.includes(text[i + 1] ?? '')) { |
| 334 | 252 | 22 | 0 | '\\' → +X | reached-output-unchanged | } else if (c === '\\' && !arithmetic && '$`\\'.includes(text[i + 1] ?? '')) { |
| 335 | 252 | 22 | 1 | '$`\\' → +X | reached-output-unchanged | } else if (c === '\\' && !arithmetic && '$`\\'.includes(text[i + 1] ?? '')) { |
| 336 | 253 | 6 | 0 |  +  →  -  | unreached-by-corpus | lit += text[i + 1]; |
| 337 | 255 | 0 | 0 | === → !== | reached-output-unchanged | } else if (c === '\\' && i + 1 < text.length) { |
| 338 | 255 | 4 | 0 | && → \|\| | reached-output-unchanged | } else if (c === '\\' && i + 1 < text.length) { |
| 339 | 255 | 6 | 0 |  +  →  -  | reached-output-unchanged | } else if (c === '\\' && i + 1 < text.length) { |
| 340 | 255 | 11 | 0 |  <  →  <=  | reached-output-unchanged | } else if (c === '\\' && i + 1 < text.length) { |
| 341 | 255 | 22 | 0 | '\\' → +X | reached-output-unchanged | } else if (c === '\\' && i + 1 < text.length) { |
| 342 | 256 | 6 | 0 |  +  →  -  | unreached-by-corpus | lit += c + text[i + 1]; |
| 343 | 256 | 6 | 1 |  +  →  -  | unreached-by-corpus | lit += c + text[i + 1]; |
| 345 | 258 | 22 | 0 | '$' → +X | reached-output-unchanged | } else if (c === '$') { |
| 347 | 263 | 22 | 0 | '`' → +X | reached-output-unchanged | } else if (c === '`') { |
| 348 | 265 | 6 | 0 |  +  →  -  | unreached-by-corpus | const end = backquoteEnd(text, i + 1); |
| 349 | 266 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (end < 0) throw unterminated('backquote', i); |
| 350 | 266 | 22 | 0 | 'backquote' → +X | unreached-by-corpus | if (end < 0) throw unterminated('backquote', i); |
| 351 | 267 | 6 | 0 |  +  →  -  | unreached-by-corpus | parts.push({ k: 'cmd', src: text.slice(i + 1, end).replace(/\\([`\\$])/g, '$1') }); |
| 352 | 267 | 22 | 0 | 'cmd' → +X | unreached-by-corpus | parts.push({ k: 'cmd', src: text.slice(i + 1, end).replace(/\\([`\\$])/g, '$1') }); |
| 353 | 267 | 22 | 1 | '$1' → +X | unreached-by-corpus | parts.push({ k: 'cmd', src: text.slice(i + 1, end).replace(/\\([`\\$])/g, '$1') }); |
| 354 | 268 | 6 | 0 |  +  →  -  | unreached-by-corpus | i = end + 1; |
| 355 | 279 | 7 | 0 |  -  →  +  | unreached-by-corpus | const newlines = src.split('\n').length - 1; |
| 356 | 279 | 22 | 0 | '\n' → +X | unreached-by-corpus | const newlines = src.split('\n').length - 1; |
| 357 | 280 | 6 | 0 |  +  →  -  | unreached-by-corpus | const line = src.endsWith('\n') ? newlines : newlines + 1; |
| 358 | 280 | 22 | 0 | '\n' → +X | unreached-by-corpus | const line = src.endsWith('\n') ? newlines : newlines + 1; |
| 359 | 287 | 11 | 0 |  <  →  <=  | reached-output-unchanged | while (i < src.length) { |
| 361 | 289 | 11 | 0 |  <  →  <=  | reached-output-unchanged | const next = end < 0 ? src.length : end; |
| 368 | 307 | 11 | 0 |  <  →  <=  | reached-output-unchanged | for (let j = i + 2; j < src.length; j++) { |
| 370 | 308 | 22 | 0 | '(' → +X | reached-output-unchanged | if (src[j] === '(') depth++; |
| 385 | 326 | 1 | 0 | !== → === | reached-output-unchanged | } else if (ch !== ' ' && ch !== '\t' && ch !== '\r') segmentHasText = true; |
| 386 | 326 | 1 | 1 | !== → === | reached-output-unchanged | } else if (ch !== ' ' && ch !== '\t' && ch !== '\r') segmentHasText = true; |
| 387 | 326 | 1 | 2 | !== → === | reached-output-unchanged | } else if (ch !== ' ' && ch !== '\t' && ch !== '\r') segmentHasText = true; |
| 388 | 326 | 4 | 0 | && → \|\| | reached-output-unchanged | } else if (ch !== ' ' && ch !== '\t' && ch !== '\r') segmentHasText = true; |
| 389 | 326 | 4 | 1 | && → \|\| | reached-output-unchanged | } else if (ch !== ' ' && ch !== '\t' && ch !== '\r') segmentHasText = true; |
| 390 | 326 | 22 | 0 | ' ' → +X | reached-output-unchanged | } else if (ch !== ' ' && ch !== '\t' && ch !== '\r') segmentHasText = true; |
| 391 | 326 | 22 | 1 | '\t' → +X | reached-output-unchanged | } else if (ch !== ' ' && ch !== '\t' && ch !== '\r') segmentHasText = true; |
| 392 | 326 | 22 | 2 | '\r' → +X | reached-output-unchanged | } else if (ch !== ' ' && ch !== '\t' && ch !== '\r') segmentHasText = true; |
| 398 | 333 | 5 | 1 | \|\| → && | reached-output-unchanged | if (c === ' ' \|\| c === '\t' \|\| c === '\r') i++; |
| 400 | 333 | 22 | 1 | '\t' → +X | reached-output-unchanged | if (c === ' ' \|\| c === '\t' \|\| c === '\r') i++; |
| 401 | 333 | 22 | 2 | '\r' → +X | reached-output-unchanged | if (c === ' ' \|\| c === '\t' \|\| c === '\r') i++; |
| 409 | 339 | 11 | 0 |  <  →  <=  | reached-output-unchanged | while (i < src.length && src[i] !== '\n') i++; |
| 410 | 339 | 22 | 0 | '\n' → +X | reached-output-unchanged | while (i < src.length && src[i] !== '\n') i++; |
| 416 | 348 | 22 | 0 | '2>&1' → +X | reached-output-unchanged | const raw = found === '2>&1' && /[^\s;&\|()<>]/.test(src[i + found.length] ?? '') ? '2>&' : found; |
| 420 | 354 | 5 | 0 | \|\| → && | reached-output-unchanged | if ((op.endsWith('>&') \|\| op.endsWith('<&')) && src[i] === '-') { |
| 421 | 354 | 22 | 0 | '>&' → +X | reached-output-unchanged | if ((op.endsWith('>&') \|\| op.endsWith('<&')) && src[i] === '-') { |
| 422 | 354 | 22 | 1 | '<&' → +X | reached-output-unchanged | if ((op.endsWith('>&') \|\| op.endsWith('<&')) && src[i] === '-') { |
| 423 | 354 | 22 | 2 | '-' → +X | reached-output-unchanged | if ((op.endsWith('>&') \|\| op.endsWith('<&')) && src[i] === '-') { |
| 424 | 355 | 22 | 0 | 'lit' → +X | unreached-by-corpus | tokens.push({ parts: [{ k: 'lit', s: '-' }], text: '-', line: lineAt(i), endLine: lineAt(i) }); |
| 425 | 355 | 22 | 1 | '-' → +X | unreached-by-corpus | tokens.push({ parts: [{ k: 'lit', s: '-' }], text: '-', line: lineAt(i), endLine: lineAt(i) }); |
| 426 | 355 | 22 | 2 | '-' → +X | unreached-by-corpus | tokens.push({ parts: [{ k: 'lit', s: '-' }], text: '-', line: lineAt(i), endLine: lineAt(i) }); |
| 435 | 359 | 5 | 0 | \|\| → && | reached-output-unchanged | while (src[i] === ' ' \|\| src[i] === '\t') i++; |
| 436 | 359 | 22 | 0 | ' ' → +X | reached-output-unchanged | while (src[i] === ' ' \|\| src[i] === '\t') i++; |
| 437 | 359 | 22 | 1 | '\t' → +X | reached-output-unchanged | while (src[i] === ' ' \|\| src[i] === '\t') i++; |
| 439 | 381 | 0 | 0 | === → !== | unreached-by-corpus | if (char === '(') depth++; |
| 440 | 381 | 22 | 0 | '(' → +X | unreached-by-corpus | if (char === '(') depth++; |
| 441 | 382 | 0 | 0 | === → !== | unreached-by-corpus | else if (char === ')') depth--; |
| 442 | 382 | 22 | 0 | ')' → +X | unreached-by-corpus | else if (char === ')') depth--; |
| 443 | 383 | 0 | 0 | === → !== | unreached-by-corpus | if (char === ';' && depth === 0) clauses.push(''); |
| 444 | 383 | 0 | 1 | === → !== | unreached-by-corpus | if (char === ';' && depth === 0) clauses.push(''); |
| 445 | 383 | 4 | 0 | && → \|\| | unreached-by-corpus | if (char === ';' && depth === 0) clauses.push(''); |
| 446 | 383 | 22 | 0 | ';' → +X | unreached-by-corpus | if (char === ';' && depth === 0) clauses.push(''); |
| 447 | 384 | 7 | 0 |  -  →  +  | unreached-by-corpus | else clauses[clauses.length - 1] += char; |
| 457 | 392 | 0 | 0 | === → !== | reached-output-unchanged | const isArrayAssignment = (parts) => parts.length === 1 && parts[0].k === 'lit' && /^[A-Za-z_][A-Za- |
| 458 | 392 | 0 | 1 | === → !== | reached-output-unchanged | const isArrayAssignment = (parts) => parts.length === 1 && parts[0].k === 'lit' && /^[A-Za-z_][A-Za- |
| 461 | 392 | 22 | 0 | 'lit' → +X | reached-output-unchanged | const isArrayAssignment = (parts) => parts.length === 1 && parts[0].k === 'lit' && /^[A-Za-z_][A-Za- |
| 462 | 395 | 0 | 0 | === → !== | reached-output-unchanged | const head = parts[0]?.k === 'lit' ? INDEXED_HEAD.exec(parts[0].s) : null; |
| 463 | 395 | 22 | 0 | 'lit' → +X | reached-output-unchanged | const head = parts[0]?.k === 'lit' ? INDEXED_HEAD.exec(parts[0].s) : null; |
| 464 | 398 | 11 | 0 |  <  →  <=  | unreached-by-corpus | for (let k = 0; k < parts.length; k++) { |
| 465 | 399 | 0 | 0 | === → !== | unreached-by-corpus | const part = k === 0 ? { k: 'lit', s: parts[0].s.slice(head[0].length) } : parts[k]; |
| 466 | 399 | 22 | 0 | 'lit' → +X | unreached-by-corpus | const part = k === 0 ? { k: 'lit', s: parts[0].s.slice(head[0].length) } : parts[k]; |
| 467 | 400 | 1 | 0 | !== → === | unreached-by-corpus | if (part.k !== 'lit') { |
| 468 | 400 | 22 | 0 | 'lit' → +X | unreached-by-corpus | if (part.k !== 'lit') { |
| 469 | 404 | 22 | 0 | ']=' → +X | unreached-by-corpus | const close = part.s.indexOf(']='); |
| 470 | 405 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (close < 0) { |
| 471 | 409 | 13 | 0 |  >  →  >=  | unreached-by-corpus | if (close > 0) index.push({ k: 'lit', s: part.s.slice(0, close) }); |
| 472 | 409 | 22 | 0 | 'lit' → +X | unreached-by-corpus | if (close > 0) index.push({ k: 'lit', s: part.s.slice(0, close) }); |
| 473 | 410 | 6 | 0 |  +  →  -  | unreached-by-corpus | const rest = part.s.slice(close + 2); |
| 474 | 411 | 6 | 0 |  +  →  -  | unreached-by-corpus | return { name: head[1], index, value: [...(rest ? [{ k: 'lit', s: rest }] : []), ...parts.slice(k +  |
| 475 | 411 | 22 | 0 | 'lit' → +X | unreached-by-corpus | return { name: head[1], index, value: [...(rest ? [{ k: 'lit', s: rest }] : []), ...parts.slice(k +  |
| 480 | 435 | 0 | 0 | === → !== | reached-output-unchanged | const litText = (token) => (token?.parts?.length === 1 && token.parts[0].k === 'lit' ? token.parts[0 |
| 481 | 435 | 0 | 1 | === → !== | reached-output-unchanged | const litText = (token) => (token?.parts?.length === 1 && token.parts[0].k === 'lit' ? token.parts[0 |
| 482 | 435 | 4 | 0 | && → \|\| | reached-output-unchanged | const litText = (token) => (token?.parts?.length === 1 && token.parts[0].k === 'lit' ? token.parts[0 |
| 483 | 435 | 22 | 0 | 'lit' → +X | reached-output-unchanged | const litText = (token) => (token?.parts?.length === 1 && token.parts[0].k === 'lit' ? token.parts[0 |
| 484 | 436 | 22 | 0 | 'newline' → +X | reached-output-unchanged | const condNear = (token) => (token?.parts ? token.text : token?.newline ? 'newline' : (token?.op ??  |
| 485 | 436 | 22 | 1 | 'newline' → +X | reached-output-unchanged | const condNear = (token) => (token?.parts ? token.text : token?.newline ? 'newline' : (token?.op ??  |
| 486 | 441 | 6 | 0 |  +  →  -  | unreached-by-corpus | let end = pos + 2; |
| 487 | 442 | 22 | 0 | ']]' → +X | unreached-by-corpus | while (tokens[end]?.parts ? !isWord(tokens[end], ']]') : ['(', ')', '\|'].includes(tokens[end]?.op))  |
| 488 | 442 | 22 | 1 | '(' → +X | unreached-by-corpus | while (tokens[end]?.parts ? !isWord(tokens[end], ']]') : ['(', ')', '\|'].includes(tokens[end]?.op))  |
| 489 | 442 | 22 | 2 | ')' → +X | unreached-by-corpus | while (tokens[end]?.parts ? !isWord(tokens[end], ']]') : ['(', ')', '\|'].includes(tokens[end]?.op))  |
| 490 | 442 | 22 | 3 | '\|' → +X | unreached-by-corpus | while (tokens[end]?.parts ? !isWord(tokens[end], ']]') : ['(', ')', '\|'].includes(tokens[end]?.op))  |
| 491 | 443 | 22 | 0 | 'lit' → +X | unreached-by-corpus | parts.push(...(tokens[end].parts ?? [{ k: 'lit', s: tokens[end].op }])); |
| 492 | 446 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (!parts.length) throw condError("unexpected argument `" + condNear(tokens[pos + 2]) + "' to condi |
| 493 | 446 | 6 | 1 |  +  →  -  | unreached-by-corpus | if (!parts.length) throw condError("unexpected argument `" + condNear(tokens[pos + 2]) + "' to condi |
| 494 | 446 | 6 | 2 |  +  →  -  | unreached-by-corpus | if (!parts.length) throw condError("unexpected argument `" + condNear(tokens[pos + 2]) + "' to condi |
| 495 | 446 | 6 | 3 |  +  →  -  | unreached-by-corpus | if (!parts.length) throw condError("unexpected argument `" + condNear(tokens[pos + 2]) + "' to condi |
| 496 | 446 | 6 | 4 |  +  →  -  | unreached-by-corpus | if (!parts.length) throw condError("unexpected argument `" + condNear(tokens[pos + 2]) + "' to condi |
| 497 | 448 | 22 | 0 | 'binary' → +X | unreached-by-corpus | return { type: 'binary', op: '=~', left: left.parts, right: parts }; |
| 498 | 448 | 22 | 1 | '=~' → +X | unreached-by-corpus | return { type: 'binary', op: '=~', left: left.parts, right: parts }; |
| 499 | 453 | 22 | 0 | ']]' → +X | unreached-by-corpus | if (isWord(token, ']]')) throw condError('', token, ']]'); |
| 501 | 456 | 1 | 0 | !== → === | unreached-by-corpus | if (op !== null && /^-[a-zA-Z]$/.test(op)) { |
| 502 | 456 | 4 | 0 | && → \|\| | unreached-by-corpus | if (op !== null && /^-[a-zA-Z]$/.test(op)) { |
| 503 | 457 | 6 | 0 |  +  →  -  | unreached-by-corpus | const operand = tokens[pos + 1]; |
| 504 | 458 | 5 | 0 | \|\| → && | unreached-by-corpus | if (!operand?.parts \|\| isWord(operand, ']]')) throw condError(`unexpected argument \`${condNear(oper |
| 505 | 458 | 22 | 0 | ']]' → +X | unreached-by-corpus | if (!operand?.parts \|\| isWord(operand, ']]')) throw condError(`unexpected argument \`${condNear(oper |
| 506 | 460 | 22 | 0 | 'unary' → +X | unreached-by-corpus | return { type: 'unary', op, parts: operand.parts }; |
| 507 | 462 | 6 | 0 |  +  →  -  | unreached-by-corpus | const next = tokens[pos + 1]; |
| 508 | 465 | 0 | 0 | === → !== | unreached-by-corpus | if (binary === '=~') return parseRegexOperand(token); |
| 509 | 465 | 22 | 0 | '=~' → +X | unreached-by-corpus | if (binary === '=~') return parseRegexOperand(token); |
| 510 | 466 | 6 | 0 |  +  →  -  | unreached-by-corpus | const right = tokens[pos + 2]; |
| 511 | 467 | 5 | 0 | \|\| → && | unreached-by-corpus | if (!right?.parts \|\| isWord(right, ']]')) throw condError(`unexpected argument \`${condNear(right)}' |
| 512 | 467 | 22 | 0 | ']]' → +X | unreached-by-corpus | if (!right?.parts \|\| isWord(right, ']]')) throw condError(`unexpected argument \`${condNear(right)}' |
| 513 | 469 | 22 | 0 | 'binary' → +X | unreached-by-corpus | return { type: 'binary', op: binary, left: token.parts, right: right.parts }; |
| 514 | 471 | 4 | 0 | && → \|\| | unreached-by-corpus | if (next?.parts ? !isWord(next, ']]') : !['&&', '\|\|', ')'].includes(next?.op)) { |
| 515 | 471 | 5 | 0 | \|\| → && | unreached-by-corpus | if (next?.parts ? !isWord(next, ']]') : !['&&', '\|\|', ')'].includes(next?.op)) { |
| 516 | 471 | 22 | 0 | ']]' → +X | unreached-by-corpus | if (next?.parts ? !isWord(next, ']]') : !['&&', '\|\|', ')'].includes(next?.op)) { |
| 517 | 471 | 22 | 1 | '&&' → +X | unreached-by-corpus | if (next?.parts ? !isWord(next, ']]') : !['&&', '\|\|', ')'].includes(next?.op)) { |
| 518 | 471 | 22 | 2 | '\|\|' → +X | unreached-by-corpus | if (next?.parts ? !isWord(next, ']]') : !['&&', '\|\|', ')'].includes(next?.op)) { |
| 519 | 471 | 22 | 3 | ')' → +X | unreached-by-corpus | if (next?.parts ? !isWord(next, ']]') : !['&&', '\|\|', ')'].includes(next?.op)) { |
| 520 | 475 | 22 | 0 | 'word' → +X | unreached-by-corpus | return { type: 'word', parts: token.parts }; |
| 521 | 479 | 22 | 0 | '!' → +X | unreached-by-corpus | if (isWord(tokens[pos], '!')) { |
| 522 | 481 | 22 | 0 | 'not' → +X | unreached-by-corpus | return { type: 'not', expr: parseCondNot() }; |
| 523 | 483 | 0 | 0 | === → !== | unreached-by-corpus | if (tokens[pos]?.op === '(') { |
| 524 | 483 | 22 | 0 | '(' → +X | unreached-by-corpus | if (tokens[pos]?.op === '(') { |
| 525 | 486 | 1 | 0 | !== → === | unreached-by-corpus | if (tokens[pos]?.op !== ')') throw condError(`unexpected token \`${condNear(tokens[pos])}', expected |
| 526 | 486 | 22 | 0 | ')' → +X | unreached-by-corpus | if (tokens[pos]?.op !== ')') throw condError(`unexpected token \`${condNear(tokens[pos])}', expected |
| 527 | 486 | 22 | 1 | ', expected \`)' → +X | unreached-by-corpus | if (tokens[pos]?.op !== ')') throw condError(`unexpected token \`${condNear(tokens[pos])}', expected |
| 528 | 495 | 0 | 0 | === → !== | unreached-by-corpus | while (tokens[pos]?.op === '&&') { |
| 529 | 495 | 4 | 0 | && → \|\| | unreached-by-corpus | while (tokens[pos]?.op === '&&') { |
| 530 | 495 | 22 | 0 | '&&' → +X | unreached-by-corpus | while (tokens[pos]?.op === '&&') { |
| 531 | 497 | 22 | 0 | 'and' → +X | unreached-by-corpus | expr = { type: 'and', left: expr, right: parseCondNot() }; |
| 532 | 504 | 0 | 0 | === → !== | unreached-by-corpus | while (tokens[pos]?.op === '\|\|') { |
| 533 | 504 | 5 | 0 | \|\| → && | unreached-by-corpus | while (tokens[pos]?.op === '\|\|') { |
| 534 | 504 | 22 | 0 | '\|\|' → +X | unreached-by-corpus | while (tokens[pos]?.op === '\|\|') { |
| 535 | 506 | 22 | 0 | 'or' → +X | unreached-by-corpus | expr = { type: 'or', left: expr, right: parseCondAnd() }; |
| 536 | 515 | 22 | 0 | ']]' → +X | unreached-by-corpus | if (!isWord(token, ']]')) { |
| 537 | 520 | 22 | 0 | 'cond' → +X | unreached-by-corpus | return { type: 'cond', expr, line: open.line, redirects: parseTrailingRedirects() }; |
| 538 | 528 | 22 | 0 | 'syntax error: unexpected end of file' → +X | unreached-by-corpus | if (!token) throw bashSyntaxError('syntax error: unexpected end of file', { eof: true }); |
| 539 | 529 | 0 | 0 | === → !== | unreached-by-corpus | if (token.op === ')') { |
| 540 | 529 | 22 | 0 | ')' → +X | unreached-by-corpus | if (token.op === ')') { |
| 541 | 541 | 22 | 0 | '[[' → +X | reached-output-unchanged | if (isWord(tokens[pos], '[[')) return parseConditional(); |
| 543 | 550 | 0 | 0 | === → !== | reached-output-unchanged | if (token.parts && !words.length && isArrayAssignment(token.parts) && tokens[pos + 1]?.op === '(') { |
| 547 | 550 | 6 | 0 |  +  →  -  | reached-output-unchanged | if (token.parts && !words.length && isArrayAssignment(token.parts) && tokens[pos + 1]?.op === '(') { |
| 548 | 550 | 22 | 0 | '(' → +X | reached-output-unchanged | if (token.parts && !words.length && isArrayAssignment(token.parts) && tokens[pos + 1]?.op === '(') { |
| 553 | 558 | 0 | 0 | === → !== | reached-output-unchanged | } else if (token.parts && isArrayAssignment(token.parts) && tokens[pos + 1]?.op === '(') { |
| 556 | 558 | 6 | 0 |  +  →  -  | reached-output-unchanged | } else if (token.parts && isArrayAssignment(token.parts) && tokens[pos + 1]?.op === '(') { |
| 557 | 558 | 22 | 0 | '(' → +X | reached-output-unchanged | } else if (token.parts && isArrayAssignment(token.parts) && tokens[pos + 1]?.op === '(') { |
| 558 | 561 | 22 | 0 | 'lit' → +X | unreached-by-corpus | words.push([{ k: 'lit', s: name }]); |
| 562 | 568 | 22 | 1 | '}' → +X | reached-output-unchanged | if (!assigns.length && !words.length && !redirects.length) throw syntaxError(`unexpected '${tokens[p |
| 564 | 579 | 22 | 0 | '${text}' → +X | reached-output-unchanged | if (!isWord(tokens[pos], text)) throw syntaxError(`expected '${text}'`); |
| 566 | 586 | 11 | 0 |  <  →  <=  | reached-output-unchanged | if (!list.items.length && start < tokens.length) throw nearToken(tokens[start]); |
| 577 | 612 | 0 | 0 | === → !== | unreached-by-corpus | if (step === undefined \|\| extra.length) throw syntaxError('syntax error: arithmetic for loop needs t |
| 578 | 612 | 5 | 0 | \|\| → && | unreached-by-corpus | if (step === undefined \|\| extra.length) throw syntaxError('syntax error: arithmetic for loop needs t |
| 579 | 612 | 22 | 0 | 'syntax error: arithmetic for loop needs three expressions' → +X | unreached-by-corpus | if (step === undefined \|\| extra.length) throw syntaxError('syntax error: arithmetic for loop needs t |
| 580 | 613 | 0 | 0 | === → !== | unreached-by-corpus | while (tokens[pos]?.op === ';') pos++; |
| 581 | 613 | 22 | 0 | ';' → +X | unreached-by-corpus | while (tokens[pos]?.op === ';') pos++; |
| 582 | 614 | 22 | 0 | 'do' → +X | unreached-by-corpus | expectWord('do'); |
| 583 | 615 | 22 | 0 | 'done' → +X | unreached-by-corpus | const body = parseBody(['done']); |
| 584 | 616 | 22 | 0 | 'done' → +X | unreached-by-corpus | expectWord('done'); |
| 585 | 617 | 22 | 0 | 'arithfor' → +X | unreached-by-corpus | return { type: 'arithfor', init: init.trim(), condition: condition.trim(), step: step.trim(), body,  |
| 587 | 622 | 22 | 0 | '((' → +X | reached-output-unchanged | if (tokens[pos]?.op === '((') return parseArithmeticFor(tokens[pos++], line); |
| 590 | 624 | 5 | 0 | \|\| → && | reached-output-unchanged | if (!token?.parts \|\| token.parts.length !== 1 \|\| token.parts[0].k !== 'lit') throw syntaxError("expe |
| 591 | 624 | 5 | 1 | \|\| → && | reached-output-unchanged | if (!token?.parts \|\| token.parts.length !== 1 \|\| token.parts[0].k !== 'lit') throw syntaxError("expe |
| 593 | 624 | 22 | 1 | 'for' → +X | reached-output-unchanged | if (!token?.parts \|\| token.parts.length !== 1 \|\| token.parts[0].k !== 'lit') throw syntaxError("expe |
| 594 | 628 | 1 | 0 | !== → === | reached-output-unchanged | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 600 | 628 | 22 | 1 | 'do' → +X | reached-output-unchanged | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 601 | 628 | 22 | 2 | ';' → +X | reached-output-unchanged | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 609 | 648 | 1 | 0 | !== → === | unreached-by-corpus | if (!token?.parts \|\| token.parts.length !== 1 \|\| token.parts[0].k !== 'lit') throw syntaxError("expe |
| 610 | 648 | 1 | 1 | !== → === | unreached-by-corpus | if (!token?.parts \|\| token.parts.length !== 1 \|\| token.parts[0].k !== 'lit') throw syntaxError("expe |
| 611 | 648 | 5 | 0 | \|\| → && | unreached-by-corpus | if (!token?.parts \|\| token.parts.length !== 1 \|\| token.parts[0].k !== 'lit') throw syntaxError("expe |
| 612 | 648 | 5 | 1 | \|\| → && | unreached-by-corpus | if (!token?.parts \|\| token.parts.length !== 1 \|\| token.parts[0].k !== 'lit') throw syntaxError("expe |
| 613 | 648 | 22 | 0 | 'lit' → +X | unreached-by-corpus | if (!token?.parts \|\| token.parts.length !== 1 \|\| token.parts[0].k !== 'lit') throw syntaxError("expe |
| 614 | 648 | 22 | 1 | 'select' → +X | unreached-by-corpus | if (!token?.parts \|\| token.parts.length !== 1 \|\| token.parts[0].k !== 'lit') throw syntaxError("expe |
| 615 | 652 | 1 | 0 | !== → === | unreached-by-corpus | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 616 | 652 | 4 | 0 | && → \|\| | unreached-by-corpus | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 617 | 652 | 4 | 1 | && → \|\| | unreached-by-corpus | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 618 | 652 | 4 | 2 | && → \|\| | unreached-by-corpus | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 619 | 652 | 4 | 3 | && → \|\| | unreached-by-corpus | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 620 | 652 | 22 | 0 | 'in' → +X | unreached-by-corpus | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 621 | 652 | 22 | 1 | 'do' → +X | unreached-by-corpus | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 622 | 652 | 22 | 2 | ';' → +X | unreached-by-corpus | if (tokens[pos] && !isWord(tokens[pos], 'in') && !isWord(tokens[pos], 'do') && tokens[pos].op !== '; |
| 623 | 653 | 22 | 0 | 'in' → +X | unreached-by-corpus | if (isWord(tokens[pos], 'in')) { |
| 624 | 662 | 0 | 0 | === → !== | unreached-by-corpus | while (tokens[pos]?.op === ';') pos++; |
| 625 | 662 | 22 | 0 | ';' → +X | unreached-by-corpus | while (tokens[pos]?.op === ';') pos++; |
| 626 | 663 | 22 | 0 | 'do' → +X | unreached-by-corpus | expectWord('do'); |
| 627 | 664 | 22 | 0 | 'done' → +X | unreached-by-corpus | const body = parseBody(['done']); |
| 628 | 665 | 22 | 0 | 'done' → +X | unreached-by-corpus | expectWord('done'); |
| 629 | 666 | 22 | 0 | 'select' → +X | unreached-by-corpus | return { type: 'select', name, words, wordText, body, line, redirects: parseTrailingRedirects() }; |
| 635 | 679 | 22 | 0 | 'case' → +X | reached-output-unchanged | if (!word?.parts) throw syntaxError("expected a word after 'case'"); |
| 637 | 683 | 11 | 0 |  <  →  <=  | reached-output-unchanged | while (pos < tokens.length) { |
| 640 | 686 | 22 | 0 | '(' → +X | reached-output-unchanged | if (tokens[pos].op === '(') pos++; |
| 641 | 690 | 22 | 0 | 'expected a pattern' → +X | reached-output-unchanged | if (!token?.parts) throw token ? nearToken(token) : syntaxError('expected a pattern'); |
| 643 | 693 | 22 | 0 | '\|' → +X | reached-output-unchanged | if (tokens[pos]?.op !== '\|') break; |
| 646 | 696 | 22 | 1 | ')' → +X | reached-output-unchanged | if (tokens[pos]?.op !== ')') throw syntaxError("expected ')'"); |
| 647 | 698 | 22 | 0 | 'esac' → +X | reached-output-unchanged | const body = parseSequence(['esac']); |
| 650 | 701 | 22 | 0 | 'esac' → +X | reached-output-unchanged | else if (!isWord(tokens[pos], 'esac')) throw syntaxError("expected ';;'"); |
| 651 | 701 | 22 | 1 | ';;' → +X | reached-output-unchanged | else if (!isWord(tokens[pos], 'esac')) throw syntaxError("expected ';;'"); |
| 653 | 703 | 22 | 1 | 'esac' → +X | reached-output-unchanged | if (!isWord(tokens[pos], 'esac')) throw syntaxError("expected 'esac'"); |
| 655 | 708 | 0 | 0 | === → !== | reached-output-unchanged | const isCompoundOpen = (token) => ['if', 'for', 'select', 'while', 'until', 'case', '{'].some((word) |
| 658 | 708 | 22 | 1 | 'for' → +X | reached-output-unchanged | const isCompoundOpen = (token) => ['if', 'for', 'select', 'while', 'until', 'case', '{'].some((word) |
| 659 | 708 | 22 | 2 | 'select' → +X | reached-output-unchanged | const isCompoundOpen = (token) => ['if', 'for', 'select', 'while', 'until', 'case', '{'].some((word) |
| 661 | 708 | 22 | 4 | 'until' → +X | reached-output-unchanged | const isCompoundOpen = (token) => ['if', 'for', 'select', 'while', 'until', 'case', '{'].some((word) |
| 663 | 708 | 22 | 6 | '{' → +X | reached-output-unchanged | const isCompoundOpen = (token) => ['if', 'for', 'select', 'while', 'until', 'case', '{'].some((word) |
| 664 | 708 | 22 | 7 | '(' → +X | reached-output-unchanged | const isCompoundOpen = (token) => ['if', 'for', 'select', 'while', 'until', 'case', '{'].some((word) |
| 665 | 715 | 5 | 0 | \|\| → && | reached-output-unchanged | if (err.bash \|\| pos < tokens.length \|\| !open \|\| !isCompoundOpen(open)) throw err; |
| 666 | 715 | 5 | 1 | \|\| → && | reached-output-unchanged | if (err.bash \|\| pos < tokens.length \|\| !open \|\| !isCompoundOpen(open)) throw err; |
| 667 | 715 | 5 | 2 | \|\| → && | reached-output-unchanged | if (err.bash \|\| pos < tokens.length \|\| !open \|\| !isCompoundOpen(open)) throw err; |
| 670 | 723 | 22 | 0 | ']]' → +X | reached-output-unchanged | if (isWord(token, ']]')) throw nearToken(token); |
| 685 | 747 | 22 | 1 | ')' → +X | reached-output-unchanged | if (tokens[pos]?.op !== ')') throw syntaxError("expected ')'"); |
| 690 | 754 | 22 | 1 | '}' → +X | reached-output-unchanged | if (!isWord(tokens[pos], '}')) throw syntaxError("expected '}'"); |
| 693 | 759 | 0 | 0 | === → !== | reached-output-unchanged | if (isWord(token, 'function') && tokens[pos + 1]?.parts?.length === 1 && tokens[pos + 1].parts[0].k  |
| 694 | 759 | 0 | 1 | === → !== | reached-output-unchanged | if (isWord(token, 'function') && tokens[pos + 1]?.parts?.length === 1 && tokens[pos + 1].parts[0].k  |
| 697 | 759 | 6 | 0 |  +  →  -  | reached-output-unchanged | if (isWord(token, 'function') && tokens[pos + 1]?.parts?.length === 1 && tokens[pos + 1].parts[0].k  |
| 698 | 759 | 6 | 1 |  +  →  -  | reached-output-unchanged | if (isWord(token, 'function') && tokens[pos + 1]?.parts?.length === 1 && tokens[pos + 1].parts[0].k  |
| 699 | 759 | 22 | 0 | 'function' → +X | reached-output-unchanged | if (isWord(token, 'function') && tokens[pos + 1]?.parts?.length === 1 && tokens[pos + 1].parts[0].k  |
| 700 | 759 | 22 | 1 | 'lit' → +X | reached-output-unchanged | if (isWord(token, 'function') && tokens[pos + 1]?.parts?.length === 1 && tokens[pos + 1].parts[0].k  |
| 701 | 760 | 6 | 0 |  +  →  -  | unreached-by-corpus | const name = tokens[pos + 1].parts[0].s; |
| 702 | 762 | 0 | 0 | === → !== | unreached-by-corpus | if (tokens[pos]?.op === '(' && tokens[pos + 1]?.op === ')') pos += 2; |
| 703 | 762 | 0 | 1 | === → !== | unreached-by-corpus | if (tokens[pos]?.op === '(' && tokens[pos + 1]?.op === ')') pos += 2; |
| 704 | 762 | 4 | 0 | && → \|\| | unreached-by-corpus | if (tokens[pos]?.op === '(' && tokens[pos + 1]?.op === ')') pos += 2; |
| 705 | 762 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (tokens[pos]?.op === '(' && tokens[pos + 1]?.op === ')') pos += 2; |
| 706 | 762 | 22 | 0 | '(' → +X | unreached-by-corpus | if (tokens[pos]?.op === '(' && tokens[pos + 1]?.op === ')') pos += 2; |
| 707 | 762 | 22 | 1 | ')' → +X | unreached-by-corpus | if (tokens[pos]?.op === '(' && tokens[pos + 1]?.op === ')') pos += 2; |
| 708 | 763 | 0 | 0 | === → !== | unreached-by-corpus | while (tokens[pos]?.op === ';') pos++; |
| 709 | 763 | 22 | 0 | ';' → +X | unreached-by-corpus | while (tokens[pos]?.op === ';') pos++; |
| 710 | 765 | 1 | 0 | !== → === | unreached-by-corpus | if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a  |
| 711 | 765 | 1 | 1 | !== → === | unreached-by-corpus | if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a  |
| 712 | 765 | 4 | 0 | && → \|\| | unreached-by-corpus | if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a  |
| 713 | 765 | 22 | 0 | 'group' → +X | unreached-by-corpus | if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a  |
| 714 | 765 | 22 | 1 | 'subshell' → +X | unreached-by-corpus | if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a  |
| 715 | 765 | 22 | 2 | 'a function body must be a group or a subshell' → +X | unreached-by-corpus | if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a  |
| 716 | 766 | 22 | 0 | 'funcdef' → +X | unreached-by-corpus | return { type: 'funcdef', name, body }; |
| 718 | 768 | 6 | 0 |  +  →  -  | reached-output-unchanged | if (isWord(token, 'select') && tokens[pos + 1]?.parts) { |
| 719 | 768 | 22 | 0 | 'select' → +X | reached-output-unchanged | if (isWord(token, 'select') && tokens[pos + 1]?.parts) { |
| 721 | 772 | 5 | 0 | \|\| → && | reached-output-unchanged | if ((isWord(token, 'function') \|\| isWord(token, 'select')) && !tokens[pos + 1]?.parts) throw nearTok |
| 722 | 772 | 6 | 0 |  +  →  -  | reached-output-unchanged | if ((isWord(token, 'function') \|\| isWord(token, 'select')) && !tokens[pos + 1]?.parts) throw nearTok |
| 723 | 772 | 6 | 1 |  +  →  -  | reached-output-unchanged | if ((isWord(token, 'function') \|\| isWord(token, 'select')) && !tokens[pos + 1]?.parts) throw nearTok |
| 724 | 772 | 22 | 0 | 'function' → +X | reached-output-unchanged | if ((isWord(token, 'function') \|\| isWord(token, 'select')) && !tokens[pos + 1]?.parts) throw nearTok |
| 725 | 772 | 22 | 1 | 'select' → +X | reached-output-unchanged | if ((isWord(token, 'function') \|\| isWord(token, 'select')) && !tokens[pos + 1]?.parts) throw nearTok |
| 726 | 773 | 22 | 0 | 'then' → +X | reached-output-unchanged | const closer = ['then', 'elif', 'else', 'fi', 'do', 'done', 'esac', '}'].find((word) => isWord(token |
| 727 | 773 | 22 | 1 | 'elif' → +X | reached-output-unchanged | const closer = ['then', 'elif', 'else', 'fi', 'do', 'done', 'esac', '}'].find((word) => isWord(token |
| 728 | 773 | 22 | 2 | 'else' → +X | reached-output-unchanged | const closer = ['then', 'elif', 'else', 'fi', 'do', 'done', 'esac', '}'].find((word) => isWord(token |
| 729 | 773 | 22 | 3 | 'fi' → +X | reached-output-unchanged | const closer = ['then', 'elif', 'else', 'fi', 'do', 'done', 'esac', '}'].find((word) => isWord(token |
| 730 | 773 | 22 | 4 | 'do' → +X | reached-output-unchanged | const closer = ['then', 'elif', 'else', 'fi', 'do', 'done', 'esac', '}'].find((word) => isWord(token |
| 731 | 773 | 22 | 5 | 'done' → +X | reached-output-unchanged | const closer = ['then', 'elif', 'else', 'fi', 'do', 'done', 'esac', '}'].find((word) => isWord(token |
| 732 | 773 | 22 | 6 | 'esac' → +X | reached-output-unchanged | const closer = ['then', 'elif', 'else', 'fi', 'do', 'done', 'esac', '}'].find((word) => isWord(token |
| 733 | 773 | 22 | 7 | '}' → +X | reached-output-unchanged | const closer = ['then', 'elif', 'else', 'fi', 'do', 'done', 'esac', '}'].find((word) => isWord(token |
| 748 | 777 | 22 | 0 | ';' → +X | reached-output-unchanged | while (tokens[pos]?.op === ';') pos++; |
| 750 | 779 | 1 | 1 | !== → === | reached-output-unchanged | if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a  |
| 753 | 779 | 22 | 1 | 'subshell' → +X | reached-output-unchanged | if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a  |
| 754 | 779 | 22 | 2 | 'a function body must be a group or a subshell' → +X | reached-output-unchanged | if (body.type !== 'group' && body.type !== 'subshell') throw syntaxError('a function body must be a  |
| 765 | 782 | 6 | 1 |  +  →  -  | reached-output-unchanged | if (token.parts.length === 1 && token.parts[0].k === 'lit' && !token.parts[0].s.includes('=') && tok |
| 767 | 782 | 22 | 1 | '=' → +X | reached-output-unchanged | if (token.parts.length === 1 && token.parts[0].k === 'lit' && !token.parts[0].s.includes('=') && tok |
| 769 | 782 | 22 | 3 | '[[' → +X | reached-output-unchanged | if (token.parts.length === 1 && token.parts[0].k === 'lit' && !token.parts[0].s.includes('=') && tok |
| 770 | 787 | 22 | 0 | '!' → +X | reached-output-unchanged | const negate = isWord(tokens[pos], '!'); |
| 771 | 789 | 0 | 0 | === → !== | reached-output-unchanged | const cmds = negate && (pos >= tokens.length \|\| tokens[pos].op === ';') ? [] : [parseCommand()]; |
| 772 | 789 | 4 | 0 | && → \|\| | reached-output-unchanged | const cmds = negate && (pos >= tokens.length \|\| tokens[pos].op === ';') ? [] : [parseCommand()]; |
| 773 | 789 | 5 | 0 | \|\| → && | reached-output-unchanged | const cmds = negate && (pos >= tokens.length \|\| tokens[pos].op === ';') ? [] : [parseCommand()]; |
| 774 | 789 | 14 | 0 |  >=  →  >  | reached-output-unchanged | const cmds = negate && (pos >= tokens.length \|\| tokens[pos].op === ';') ? [] : [parseCommand()]; |
| 775 | 789 | 22 | 0 | ';' → +X | reached-output-unchanged | const cmds = negate && (pos >= tokens.length \|\| tokens[pos].op === ';') ? [] : [parseCommand()]; |
| 780 | 790 | 22 | 1 | '\|&' → +X | reached-output-unchanged | while (tokens[pos]?.op === '\|' \|\| tokens[pos]?.op === '\|&') { |
| 782 | 791 | 7 | 0 |  -  →  +  | reached-output-unchanged | if (tokens[pos].op === '\|&') cmds[cmds.length - 1].mergeStderr = true; |
| 783 | 791 | 22 | 0 | '\|&' → +X | reached-output-unchanged | if (tokens[pos].op === '\|&') cmds[cmds.length - 1].mergeStderr = true; |
| 786 | 799 | 5 | 0 | \|\| → && | reached-output-unchanged | const atCloser = (stops) => tokens[pos].op === ')' \|\| tokens[pos].op === ';;' \|\| stops.some((word) = |
| 788 | 799 | 22 | 0 | ')' → +X | reached-output-unchanged | const atCloser = (stops) => tokens[pos].op === ')' \|\| tokens[pos].op === ';;' \|\| stops.some((word) = |
| 789 | 799 | 22 | 1 | ';;' → +X | reached-output-unchanged | const atCloser = (stops) => tokens[pos].op === ')' \|\| tokens[pos].op === ';;' \|\| stops.some((word) = |
| 795 | 810 | 22 | 0 | ';' → +X | reached-output-unchanged | if (tokens[pos].op === ';' && !tokens[pos].newline) throw nearToken(tokens[pos]); |
| 797 | 811 | 22 | 0 | ';' → +X | reached-output-unchanged | if (tokens[pos].op === ';') { |
| 817 | 844 | 22 | 0 | ';' → +X | reached-output-unchanged | if (tokens[pos].op === ';' && !tokens[pos].newline) throw nearToken(tokens[pos]); |
| 819 | 845 | 22 | 0 | ';' → +X | reached-output-unchanged | if (tokens[pos].op === ';') { |
| 827 | 868 | 6 | 0 |  +  →  -  | reached-output-unchanged | const line = err.line ?? (err.eof ? src.replace(/\n$/, '').split('\n').length : 1 + (src.slice(0, er |
| 839 | 870 | 22 | 1 | '\n' → +X | reached-output-unchanged | const echoed = err.echo ? prefix + '`' + src.split('\n')[line - 1] + "'\n" : ''; |
| 845 | 872 | 6 | 0 |  +  →  -  | reached-output-unchanged | const near = err.near === undefined ? '' : prefix + 'syntax error near `' + err.near + "'\n"; |
| 846 | 872 | 6 | 1 |  +  →  -  | reached-output-unchanged | const near = err.near === undefined ? '' : prefix + 'syntax error near `' + err.near + "'\n"; |
| 847 | 872 | 6 | 2 |  +  →  -  | reached-output-unchanged | const near = err.near === undefined ? '' : prefix + 'syntax error near `' + err.near + "'\n"; |
| 849 | 872 | 22 | 1 | ' + err.near + "' → +X | reached-output-unchanged | const near = err.near === undefined ? '' : prefix + 'syntax error near `' + err.near + "'\n"; |
| 852 | 888 | 22 | 0 | '\n' → +X | reached-output-unchanged | const lines = src.split('\n'); |
| 853 | 889 | 7 | 0 |  -  →  +  | reached-output-unchanged | for (let k = lines.length - 1; k >= 0; k--) { |
| 854 | 889 | 14 | 0 |  >=  →  >  | reached-output-unchanged | for (let k = lines.length - 1; k >= 0; k--) { |
| 855 | 890 | 6 | 0 |  +  →  -  | reached-output-unchanged | const prefix = lines.slice(0, k).map((line) => line + '\n').join(''); |
| 856 | 890 | 22 | 0 | '\n' → +X | reached-output-unchanged | const prefix = lines.slice(0, k).map((line) => line + '\n').join(''); |
| 857 | 904 | 6 | 0 |  +  →  -  | unreached-by-corpus | const table = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0)); |
| 858 | 904 | 6 | 1 |  +  →  -  | unreached-by-corpus | const table = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0)); |
| 859 | 905 | 7 | 0 |  -  →  +  | unreached-by-corpus | for (let i = n - 1; i >= 0; i--) { |
| 860 | 905 | 14 | 0 |  >=  →  >  | unreached-by-corpus | for (let i = n - 1; i >= 0; i--) { |
| 861 | 906 | 0 | 0 | === → !== | unreached-by-corpus | for (let j = m - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(ta |
| 862 | 906 | 6 | 0 |  +  →  -  | unreached-by-corpus | for (let j = m - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(ta |
| 863 | 906 | 6 | 1 |  +  →  -  | unreached-by-corpus | for (let j = m - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(ta |
| 864 | 906 | 6 | 2 |  +  →  -  | unreached-by-corpus | for (let j = m - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(ta |
| 865 | 906 | 6 | 3 |  +  →  -  | unreached-by-corpus | for (let j = m - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(ta |
| 866 | 906 | 6 | 4 |  +  →  -  | unreached-by-corpus | for (let j = m - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(ta |
| 867 | 906 | 7 | 0 |  -  →  +  | unreached-by-corpus | for (let j = m - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(ta |
| 868 | 906 | 14 | 0 |  >=  →  >  | unreached-by-corpus | for (let j = m - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(ta |
| 869 | 919 | 5 | 0 | \|\| → && | unreached-by-corpus | while (i < n \|\| j < m) { |
| 870 | 919 | 11 | 0 |  <  →  <=  | unreached-by-corpus | while (i < n \|\| j < m) { |
| 871 | 919 | 11 | 1 |  <  →  <=  | unreached-by-corpus | while (i < n \|\| j < m) { |
| 872 | 920 | 0 | 0 | === → !== | unreached-by-corpus | if (i < n && j < m && a[i] === b[j]) { |
| 873 | 920 | 4 | 0 | && → \|\| | unreached-by-corpus | if (i < n && j < m && a[i] === b[j]) { |
| 874 | 920 | 4 | 1 | && → \|\| | unreached-by-corpus | if (i < n && j < m && a[i] === b[j]) { |
| 875 | 920 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (i < n && j < m && a[i] === b[j]) { |
| 876 | 920 | 11 | 1 |  <  →  <=  | unreached-by-corpus | if (i < n && j < m && a[i] === b[j]) { |
| 877 | 924 | 4 | 0 | && → \|\| | unreached-by-corpus | } else if (j >= m \|\| (i < n && table[i + 1][j] >= table[i][j + 1])) { |
| 878 | 924 | 5 | 0 | \|\| → && | unreached-by-corpus | } else if (j >= m \|\| (i < n && table[i + 1][j] >= table[i][j + 1])) { |
| 879 | 924 | 6 | 0 |  +  →  -  | unreached-by-corpus | } else if (j >= m \|\| (i < n && table[i + 1][j] >= table[i][j + 1])) { |
| 880 | 924 | 6 | 1 |  +  →  -  | unreached-by-corpus | } else if (j >= m \|\| (i < n && table[i + 1][j] >= table[i][j + 1])) { |
| 881 | 924 | 11 | 0 |  <  →  <=  | unreached-by-corpus | } else if (j >= m \|\| (i < n && table[i + 1][j] >= table[i][j + 1])) { |
| 882 | 924 | 14 | 0 |  >=  →  >  | unreached-by-corpus | } else if (j >= m \|\| (i < n && table[i + 1][j] >= table[i][j + 1])) { |
| 883 | 924 | 14 | 1 |  >=  →  >  | unreached-by-corpus | } else if (j >= m \|\| (i < n && table[i + 1][j] >= table[i][j + 1])) { |
| 884 | 942 | 4 | 0 | && → \|\| | unreached-by-corpus | if (last && block.a0 - last.at(-1).a1 <= 2 * width) last.push(block); |
| 885 | 942 | 7 | 0 |  -  →  +  | unreached-by-corpus | if (last && block.a0 - last.at(-1).a1 <= 2 * width) last.push(block); |
| 886 | 942 | 8 | 0 |  *  →  /  | unreached-by-corpus | if (last && block.a0 - last.at(-1).a1 <= 2 * width) last.push(block); |
| 887 | 942 | 12 | 0 |  <=  →  <  | unreached-by-corpus | if (last && block.a0 - last.at(-1).a1 <= 2 * width) last.push(block); |
| 888 | 951 | 0 | 0 | === → !== | unreached-by-corpus | if (count === 0) return String(start); |
| 889 | 952 | 0 | 0 | === → !== | unreached-by-corpus | return count === 1 ? String(start + 1) : (start + 1) + ',' + (start + count); |
| 890 | 952 | 6 | 0 |  +  →  -  | unreached-by-corpus | return count === 1 ? String(start + 1) : (start + 1) + ',' + (start + count); |
| 891 | 952 | 6 | 1 |  +  →  -  | unreached-by-corpus | return count === 1 ? String(start + 1) : (start + 1) + ',' + (start + count); |
| 892 | 952 | 6 | 2 |  +  →  -  | unreached-by-corpus | return count === 1 ? String(start + 1) : (start + 1) + ',' + (start + count); |
| 893 | 952 | 6 | 3 |  +  →  -  | unreached-by-corpus | return count === 1 ? String(start + 1) : (start + 1) + ',' + (start + count); |
| 894 | 952 | 6 | 4 |  +  →  -  | unreached-by-corpus | return count === 1 ? String(start + 1) : (start + 1) + ',' + (start + count); |
| 895 | 952 | 22 | 0 | ',' → +X | unreached-by-corpus | return count === 1 ? String(start + 1) : (start + 1) + ',' + (start + count); |
| 896 | 958 | 6 | 0 |  +  →  -  | unreached-by-corpus | let out = '*** ' + headers[0] + '\n--- ' + headers[1] + '\n'; |
| 897 | 958 | 6 | 1 |  +  →  -  | unreached-by-corpus | let out = '*** ' + headers[0] + '\n--- ' + headers[1] + '\n'; |
| 898 | 958 | 6 | 2 |  +  →  -  | unreached-by-corpus | let out = '*** ' + headers[0] + '\n--- ' + headers[1] + '\n'; |
| 899 | 958 | 6 | 3 |  +  →  -  | unreached-by-corpus | let out = '*** ' + headers[0] + '\n--- ' + headers[1] + '\n'; |
| 900 | 958 | 22 | 0 | '*** ' → +X | unreached-by-corpus | let out = '*** ' + headers[0] + '\n--- ' + headers[1] + '\n'; |
| 901 | 958 | 22 | 1 | '\n--- ' → +X | unreached-by-corpus | let out = '*** ' + headers[0] + '\n--- ' + headers[1] + '\n'; |
| 902 | 958 | 22 | 2 | '\n' → +X | unreached-by-corpus | let out = '*** ' + headers[0] + '\n--- ' + headers[1] + '\n'; |
| 903 | 963 | 7 | 0 |  -  →  +  | unreached-by-corpus | const trail = Math.min(width, a.length - last.a1); |
| 904 | 964 | 7 | 0 |  -  →  +  | unreached-by-corpus | const loA = first.a0 - lead; |
| 905 | 965 | 6 | 0 |  +  →  -  | unreached-by-corpus | const hiA = last.a1 + trail; |
| 906 | 966 | 7 | 0 |  -  →  +  | unreached-by-corpus | const loB = first.b0 - lead; |
| 907 | 967 | 6 | 0 |  +  →  -  | unreached-by-corpus | const hiB = last.b1 + trail; |
| 908 | 974 | 11 | 0 |  <  →  <=  | unreached-by-corpus | for (; ai < block.a0; ai++) { |
| 909 | 975 | 6 | 0 |  +  →  -  | unreached-by-corpus | oldText += '  ' + a[ai] + '\n'; |
| 910 | 975 | 6 | 1 |  +  →  -  | unreached-by-corpus | oldText += '  ' + a[ai] + '\n'; |
| 911 | 975 | 22 | 0 | '  ' → +X | unreached-by-corpus | oldText += '  ' + a[ai] + '\n'; |
| 912 | 975 | 22 | 1 | '\n' → +X | unreached-by-corpus | oldText += '  ' + a[ai] + '\n'; |
| 913 | 976 | 6 | 0 |  +  →  -  | unreached-by-corpus | newText += '  ' + a[ai] + '\n'; |
| 914 | 976 | 6 | 1 |  +  →  -  | unreached-by-corpus | newText += '  ' + a[ai] + '\n'; |
| 915 | 976 | 22 | 0 | '  ' → +X | unreached-by-corpus | newText += '  ' + a[ai] + '\n'; |
| 916 | 976 | 22 | 1 | '\n' → +X | unreached-by-corpus | newText += '  ' + a[ai] + '\n'; |
| 917 | 978 | 4 | 0 | && → \|\| | unreached-by-corpus | const mark = block.a1 > block.a0 && block.b1 > block.b0 ? '! ' : null; |
| 918 | 978 | 13 | 0 |  >  →  >=  | unreached-by-corpus | const mark = block.a1 > block.a0 && block.b1 > block.b0 ? '! ' : null; |
| 919 | 978 | 13 | 1 |  >  →  >=  | unreached-by-corpus | const mark = block.a1 > block.a0 && block.b1 > block.b0 ? '! ' : null; |
| 920 | 978 | 22 | 0 | '! ' → +X | unreached-by-corpus | const mark = block.a1 > block.a0 && block.b1 > block.b0 ? '! ' : null; |
| 921 | 979 | 5 | 0 | \|\| → && | unreached-by-corpus | hasOld = hasOld \|\| block.a1 > block.a0; |
| 922 | 979 | 13 | 0 |  >  →  >=  | unreached-by-corpus | hasOld = hasOld \|\| block.a1 > block.a0; |
| 923 | 980 | 5 | 0 | \|\| → && | unreached-by-corpus | hasNew = hasNew \|\| block.b1 > block.b0; |
| 924 | 980 | 13 | 0 |  >  →  >=  | unreached-by-corpus | hasNew = hasNew \|\| block.b1 > block.b0; |
| 925 | 981 | 6 | 0 |  +  →  -  | unreached-by-corpus | for (; ai < block.a1; ai++) oldText += (mark ?? '- ') + a[ai] + '\n'; |
| 926 | 981 | 6 | 1 |  +  →  -  | unreached-by-corpus | for (; ai < block.a1; ai++) oldText += (mark ?? '- ') + a[ai] + '\n'; |
| 927 | 981 | 11 | 0 |  <  →  <=  | unreached-by-corpus | for (; ai < block.a1; ai++) oldText += (mark ?? '- ') + a[ai] + '\n'; |
| 928 | 981 | 22 | 0 | '- ' → +X | unreached-by-corpus | for (; ai < block.a1; ai++) oldText += (mark ?? '- ') + a[ai] + '\n'; |
| 929 | 981 | 22 | 1 | '\n' → +X | unreached-by-corpus | for (; ai < block.a1; ai++) oldText += (mark ?? '- ') + a[ai] + '\n'; |
| 930 | 982 | 6 | 0 |  +  →  -  | unreached-by-corpus | for (let bi = block.b0; bi < block.b1; bi++) newText += (mark ?? '+ ') + b[bi] + '\n'; |
| 931 | 982 | 6 | 1 |  +  →  -  | unreached-by-corpus | for (let bi = block.b0; bi < block.b1; bi++) newText += (mark ?? '+ ') + b[bi] + '\n'; |
| 932 | 982 | 11 | 0 |  <  →  <=  | unreached-by-corpus | for (let bi = block.b0; bi < block.b1; bi++) newText += (mark ?? '+ ') + b[bi] + '\n'; |
| 933 | 982 | 22 | 0 | '+ ' → +X | unreached-by-corpus | for (let bi = block.b0; bi < block.b1; bi++) newText += (mark ?? '+ ') + b[bi] + '\n'; |
| 934 | 982 | 22 | 1 | '\n' → +X | unreached-by-corpus | for (let bi = block.b0; bi < block.b1; bi++) newText += (mark ?? '+ ') + b[bi] + '\n'; |
| 935 | 984 | 11 | 0 |  <  →  <=  | unreached-by-corpus | for (; ai < hiA; ai++) { |
| 936 | 985 | 6 | 0 |  +  →  -  | unreached-by-corpus | oldText += '  ' + a[ai] + '\n'; |
| 937 | 985 | 6 | 1 |  +  →  -  | unreached-by-corpus | oldText += '  ' + a[ai] + '\n'; |
| 938 | 985 | 22 | 0 | '  ' → +X | unreached-by-corpus | oldText += '  ' + a[ai] + '\n'; |
| 939 | 985 | 22 | 1 | '\n' → +X | unreached-by-corpus | oldText += '  ' + a[ai] + '\n'; |
| 940 | 986 | 6 | 0 |  +  →  -  | unreached-by-corpus | newText += '  ' + a[ai] + '\n'; |
| 941 | 986 | 6 | 1 |  +  →  -  | unreached-by-corpus | newText += '  ' + a[ai] + '\n'; |
| 942 | 986 | 22 | 0 | '  ' → +X | unreached-by-corpus | newText += '  ' + a[ai] + '\n'; |
| 943 | 986 | 22 | 1 | '\n' → +X | unreached-by-corpus | newText += '  ' + a[ai] + '\n'; |
| 944 | 988 | 6 | 0 |  +  →  -  | unreached-by-corpus | out += '***************\n*** ' + contextRange(loA, hiA - loA) + ' ****\n' + (hasOld ? oldText : ''); |
| 945 | 988 | 6 | 1 |  +  →  -  | unreached-by-corpus | out += '***************\n*** ' + contextRange(loA, hiA - loA) + ' ****\n' + (hasOld ? oldText : ''); |
| 946 | 988 | 6 | 2 |  +  →  -  | unreached-by-corpus | out += '***************\n*** ' + contextRange(loA, hiA - loA) + ' ****\n' + (hasOld ? oldText : ''); |
| 947 | 988 | 7 | 0 |  -  →  +  | unreached-by-corpus | out += '***************\n*** ' + contextRange(loA, hiA - loA) + ' ****\n' + (hasOld ? oldText : ''); |
| 948 | 988 | 22 | 0 | '***************\n*** ' → +X | unreached-by-corpus | out += '***************\n*** ' + contextRange(loA, hiA - loA) + ' ****\n' + (hasOld ? oldText : ''); |
| 949 | 988 | 22 | 1 | ' ****\n' → +X | unreached-by-corpus | out += '***************\n*** ' + contextRange(loA, hiA - loA) + ' ****\n' + (hasOld ? oldText : ''); |
| 950 | 989 | 6 | 0 |  +  →  -  | unreached-by-corpus | out += '--- ' + contextRange(loB, hiB - loB) + ' ----\n' + (hasNew ? newText : ''); |
| 951 | 989 | 6 | 1 |  +  →  -  | unreached-by-corpus | out += '--- ' + contextRange(loB, hiB - loB) + ' ----\n' + (hasNew ? newText : ''); |
| 952 | 989 | 6 | 2 |  +  →  -  | unreached-by-corpus | out += '--- ' + contextRange(loB, hiB - loB) + ' ----\n' + (hasNew ? newText : ''); |
| 953 | 989 | 7 | 0 |  -  →  +  | unreached-by-corpus | out += '--- ' + contextRange(loB, hiB - loB) + ' ----\n' + (hasNew ? newText : ''); |
| 954 | 989 | 22 | 0 | '--- ' → +X | unreached-by-corpus | out += '--- ' + contextRange(loB, hiB - loB) + ' ----\n' + (hasNew ? newText : ''); |
| 955 | 989 | 22 | 1 | ' ----\n' → +X | unreached-by-corpus | out += '--- ' + contextRange(loB, hiB - loB) + ' ----\n' + (hasNew ? newText : ''); |
| 956 | 998 | 6 | 0 |  +  →  -  | unreached-by-corpus | return "'" + word.replaceAll("'", "'\\''") + "'"; |
| 957 | 998 | 6 | 1 |  +  →  -  | unreached-by-corpus | return "'" + word.replaceAll("'", "'\\''") + "'"; |
| 958 | 998 | 22 | 0 | '" + word.replaceAll("' → +X | unreached-by-corpus | return "'" + word.replaceAll("'", "'\\''") + "'"; |
| 959 | 998 | 22 | 1 | '\\' → +X | unreached-by-corpus | return "'" + word.replaceAll("'", "'\\''") + "'"; |
| 960 | 998 | 22 | 2 | '") + "' → +X | unreached-by-corpus | return "'" + word.replaceAll("'", "'\\''") + "'"; |
| 961 | 1003 | 0 | 0 | === → !== | unreached-by-corpus | for (const [name, value] of assigned) text += prefix + name + '=' + (value === '' ? '' : traceWord(v |
| 962 | 1003 | 6 | 0 |  +  →  -  | unreached-by-corpus | for (const [name, value] of assigned) text += prefix + name + '=' + (value === '' ? '' : traceWord(v |
| 963 | 1003 | 6 | 1 |  +  →  -  | unreached-by-corpus | for (const [name, value] of assigned) text += prefix + name + '=' + (value === '' ? '' : traceWord(v |
| 964 | 1003 | 6 | 2 |  +  →  -  | unreached-by-corpus | for (const [name, value] of assigned) text += prefix + name + '=' + (value === '' ? '' : traceWord(v |
| 965 | 1003 | 6 | 3 |  +  →  -  | unreached-by-corpus | for (const [name, value] of assigned) text += prefix + name + '=' + (value === '' ? '' : traceWord(v |
| 966 | 1003 | 22 | 0 | '=' → +X | unreached-by-corpus | for (const [name, value] of assigned) text += prefix + name + '=' + (value === '' ? '' : traceWord(v |
| 969 | 1004 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (argv.length) text += prefix + argv.map(traceWord).join(' ') + '\n'; |
| 970 | 1004 | 6 | 1 |  +  →  -  | unreached-by-corpus | if (argv.length) text += prefix + argv.map(traceWord).join(' ') + '\n'; |
| 971 | 1004 | 22 | 0 | ' ' → +X | unreached-by-corpus | if (argv.length) text += prefix + argv.map(traceWord).join(' ') + '\n'; |
| 972 | 1004 | 22 | 1 | '\n' → +X | unreached-by-corpus | if (argv.length) text += prefix + argv.map(traceWord).join(' ') + '\n'; |
| 973 | 1011 | 22 | 0 | 'a-zA-Z' → +X | reached-output-unchanged | alpha: 'a-zA-Z', |
| 974 | 1012 | 22 | 0 | '0-9' → +X | reached-output-unchanged | digit: '0-9', |
| 975 | 1013 | 22 | 0 | 'a-zA-Z0-9' → +X | reached-output-unchanged | alnum: 'a-zA-Z0-9', |
| 976 | 1014 | 22 | 0 | 'A-Z' → +X | reached-output-unchanged | upper: 'A-Z', |
| 977 | 1015 | 22 | 0 | 'a-z' → +X | reached-output-unchanged | lower: 'a-z', |
| 978 | 1016 | 22 | 0 | ' \\t\\n\\r\\f\\v' → +X | reached-output-unchanged | space: ' \\t\\n\\r\\f\\v', |
| 979 | 1017 | 22 | 0 | ' \\t' → +X | reached-output-unchanged | blank: ' \\t', |
| 980 | 1018 | 22 | 0 | '0-9A-Fa-f' → +X | reached-output-unchanged | xdigit: '0-9A-Fa-f', |
| 981 | 1019 | 22 | 0 | '\\x21-\\x2f\\x3a-\\x40\\x5b-\\x60\\x7b-\\x7e' → +X | reached-output-unchanged | punct: '\\x21-\\x2f\\x3a-\\x40\\x5b-\\x60\\x7b-\\x7e', |
| 982 | 1023 | 22 | 0 | 'Invalid character class name' → +X | unreached-by-corpus | if (!Object.hasOwn(CHARACTER_CLASSES, name)) throw new ExprFailure('Invalid character class name'); |
| 983 | 1027 | 22 | 0 | 'ø' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 984 | 1027 | 22 | 1 | 'o' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 985 | 1027 | 22 | 2 | 'ǿ' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 986 | 1027 | 22 | 3 | 'o' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 987 | 1027 | 22 | 4 | 'ſ' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 988 | 1027 | 22 | 5 | 's' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 989 | 1027 | 22 | 6 | 'ẛ' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 990 | 1027 | 22 | 7 | 's' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 991 | 1027 | 22 | 8 | 'ŀ' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 992 | 1027 | 22 | 9 | 'l' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 993 | 1027 | 22 | 10 | 'ł' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 994 | 1027 | 22 | 11 | 'l' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 995 | 1027 | 22 | 12 | 'ð' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 996 | 1027 | 22 | 13 | 'd' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 997 | 1027 | 22 | 14 | 'đ' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 998 | 1027 | 22 | 15 | 'd' → +X | reached-output-unchanged | const STROKED_BASE = { 'ø': 'o', 'ǿ': 'o', 'ſ': 's', 'ẛ': 's', 'ŀ': 'l', 'ł': 'l', 'ð': 'd', 'đ': 'd |
| 999 | 1029 | 22 | 0 | 'g' → +X | reached-output-unchanged | [0x1d79, 'g'], [0x1d9e, 'd'], [0x1f18a, 'p'], [0x1f1a5, 'd'], |
| 1000 | 1029 | 22 | 1 | 'd' → +X | reached-output-unchanged | [0x1d79, 'g'], [0x1d9e, 'd'], [0x1f18a, 'p'], [0x1f1a5, 'd'], |
| 1001 | 1029 | 22 | 2 | 'p' → +X | reached-output-unchanged | [0x1d79, 'g'], [0x1d9e, 'd'], [0x1f18a, 'p'], [0x1f1a5, 'd'], |
| 1002 | 1029 | 22 | 3 | 'd' → +X | reached-output-unchanged | [0x1d79, 'g'], [0x1d9e, 'd'], [0x1f18a, 'p'], [0x1f1a5, 'd'], |
| 1003 | 1030 | 6 | 0 |  +  →  -  | reached-output-unchanged | ...Array.from({ length: 26 }, (_, i) => [0x1f150 + i, String.fromCharCode(97 + i)]), |
| 1004 | 1030 | 6 | 1 |  +  →  -  | reached-output-unchanged | ...Array.from({ length: 26 }, (_, i) => [0x1f150 + i, String.fromCharCode(97 + i)]), |
| 1005 | 1031 | 6 | 0 |  +  →  -  | reached-output-unchanged | ...Array.from({ length: 26 }, (_, i) => [0x1f170 + i, String.fromCharCode(97 + i)]), |
| 1006 | 1031 | 6 | 1 |  +  →  -  | reached-output-unchanged | ...Array.from({ length: 26 }, (_, i) => [0x1f170 + i, String.fromCharCode(97 + i)]), |
| 1007 | 1034 | 4 | 0 | && → \|\| | reached-output-unchanged | const inCompatibilityRange = (cp) => COMPATIBILITY_RANGES.some(([start, end]) => cp >= start && cp < |
| 1008 | 1034 | 12 | 0 |  <=  →  <  | reached-output-unchanged | const inCompatibilityRange = (cp) => COMPATIBILITY_RANGES.some(([start, end]) => cp >= start && cp < |
| 1009 | 1034 | 14 | 0 |  >=  →  >  | reached-output-unchanged | const inCompatibilityRange = (cp) => COMPATIBILITY_RANGES.some(([start, end]) => cp >= start && cp < |
| 1010 | 1037 | 22 | 0 | 'NFKD' → +X | unreached-by-corpus | const letters = Array.from(folded.normalize('NFKD')).filter((char) => /\p{L}/u.test(char)); |
| 1011 | 1038 | 0 | 0 | === → !== | unreached-by-corpus | return letters.length === 1 ? letters[0].toLowerCase() : folded; |
| 1012 | 1043 | 22 | 0 | 'NFD' → +X | unreached-by-corpus | const decomposed = Array.from(folded.normalize('NFD')); |
| 1013 | 1044 | 0 | 0 | === → !== | unreached-by-corpus | if (folded === 'й') return folded; |
| 1014 | 1044 | 22 | 0 | 'й' → +X | unreached-by-corpus | if (folded === 'й') return folded; |
| 1015 | 1051 | 0 | 0 | === → !== | unreached-by-corpus | const members = new Set([base, base.toUpperCase()].filter((member) => Array.from(member).length ===  |
| 1016 | 1053 | 12 | 0 |  <=  →  <  | unreached-by-corpus | for (let cp = start; cp <= end; cp++) { |
| 1017 | 1055 | 0 | 0 | === → !== | unreached-by-corpus | if (equivalenceBase(candidate) === base) members.add(candidate); |
| 1018 | 1058 | 6 | 0 |  +  →  -  | unreached-by-corpus | equivalenceClasses.set(base, [...members].map((member) => '\\u{' + member.codePointAt(0).toString(16 |
| 1019 | 1058 | 6 | 1 |  +  →  -  | unreached-by-corpus | equivalenceClasses.set(base, [...members].map((member) => '\\u{' + member.codePointAt(0).toString(16 |
| 1020 | 1058 | 22 | 0 | '\\u{' → +X | unreached-by-corpus | equivalenceClasses.set(base, [...members].map((member) => '\\u{' + member.codePointAt(0).toString(16 |
| 1021 | 1058 | 22 | 1 | '}' → +X | unreached-by-corpus | equivalenceClasses.set(base, [...members].map((member) => '\\u{' + member.codePointAt(0).toString(16 |
| 1022 | 1063 | 6 | 0 |  +  →  -  | unreached-by-corpus | const kind = pattern[start + 1]; |
| 1023 | 1064 | 6 | 0 |  +  →  -  | unreached-by-corpus | const end = pattern.indexOf(kind + ']', start + 2); |
| 1024 | 1064 | 6 | 1 |  +  →  -  | unreached-by-corpus | const end = pattern.indexOf(kind + ']', start + 2); |
| 1025 | 1064 | 22 | 0 | ']' → +X | unreached-by-corpus | const end = pattern.indexOf(kind + ']', start + 2); |
| 1026 | 1065 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (end < 0) throw new ExprFailure('Unmatched [, [^, [:, [., or [='); |
| 1027 | 1065 | 22 | 0 | 'Unmatched [, [^, [:, [., or [=' → +X | unreached-by-corpus | if (end < 0) throw new ExprFailure('Unmatched [, [^, [:, [., or [='); |
| 1028 | 1066 | 6 | 0 |  +  →  -  | unreached-by-corpus | const symbol = Array.from(pattern.slice(start + 2, end)); |
| 1029 | 1067 | 1 | 0 | !== → === | unreached-by-corpus | if (symbol.length !== 1) throw new ExprFailure('Invalid collation character'); |
| 1030 | 1067 | 22 | 0 | 'Invalid collation character' → +X | unreached-by-corpus | if (symbol.length !== 1) throw new ExprFailure('Invalid collation character'); |
| 1031 | 1068 | 0 | 0 | === → !== | unreached-by-corpus | if (kind === '.' && !/^[A-Za-z0-9]$/.test(symbol[0])) throw new ExprFailure(symbol[0].codePointAt(0) |
| 1032 | 1068 | 4 | 0 | && → \|\| | unreached-by-corpus | if (kind === '.' && !/^[A-Za-z0-9]$/.test(symbol[0])) throw new ExprFailure(symbol[0].codePointAt(0) |
| 1033 | 1068 | 13 | 0 |  >  →  >=  | unreached-by-corpus | if (kind === '.' && !/^[A-Za-z0-9]$/.test(symbol[0])) throw new ExprFailure(symbol[0].codePointAt(0) |
| 1034 | 1068 | 22 | 0 | '.' → +X | unreached-by-corpus | if (kind === '.' && !/^[A-Za-z0-9]$/.test(symbol[0])) throw new ExprFailure(symbol[0].codePointAt(0) |
| 1035 | 1068 | 22 | 1 | 'Invalid collation character' → +X | unreached-by-corpus | if (kind === '.' && !/^[A-Za-z0-9]$/.test(symbol[0])) throw new ExprFailure(symbol[0].codePointAt(0) |
| 1036 | 1068 | 22 | 2 | 'equivalence classes and collating symbols are not supported' → +X | unreached-by-corpus | if (kind === '.' && !/^[A-Za-z0-9]$/.test(symbol[0])) throw new ExprFailure(symbol[0].codePointAt(0) |
| 1037 | 1069 | 6 | 0 |  +  →  -  | unreached-by-corpus | return end + 2; |
| 1038 | 1076 | 22 | 0 | '\\$&' → +X | unreached-by-corpus | const literal = (ch) => ch.replace(/[.*+?^$(){}\|[\]\\\/]/g, '\\$&'); |
| 1039 | 1077 | 11 | 0 |  <  →  <=  | unreached-by-corpus | for (let i = 0; i < pattern.length; i++) { |
| 1040 | 1079 | 0 | 0 | === → !== | unreached-by-corpus | if (ch === '\\') { |
| 1041 | 1079 | 22 | 0 | '\\' → +X | unreached-by-corpus | if (ch === '\\') { |
| 1042 | 1081 | 14 | 0 |  >=  →  >  | unreached-by-corpus | if (i >= pattern.length) throw new ExprFailure('Trailing backslash'); |
| 1043 | 1081 | 22 | 0 | 'Trailing backslash' → +X | unreached-by-corpus | if (i >= pattern.length) throw new ExprFailure('Trailing backslash'); |
| 1044 | 1084 | 0 | 0 | === → !== | unreached-by-corpus | if (next === '(') { |
| 1045 | 1084 | 22 | 0 | '(' → +X | unreached-by-corpus | if (next === '(') { |
| 1046 | 1087 | 22 | 0 | '(' → +X | unreached-by-corpus | out += '('; |
| 1047 | 1089 | 0 | 0 | === → !== | unreached-by-corpus | } else if (next === ')') { |
| 1048 | 1089 | 22 | 0 | ')' → +X | unreached-by-corpus | } else if (next === ')') { |
| 1049 | 1090 | 0 | 0 | === → !== | unreached-by-corpus | if (depth === 0) throw new ExprFailure('Unmatched ) or \\)'); |
| 1050 | 1090 | 22 | 0 | 'Unmatched ) or \\)' → +X | unreached-by-corpus | if (depth === 0) throw new ExprFailure('Unmatched ) or \\)'); |
| 1051 | 1092 | 22 | 0 | ')' → +X | unreached-by-corpus | out += ')'; |
| 1052 | 1093 | 0 | 0 | === → !== | unreached-by-corpus | } else if (next === '\|') { |
| 1053 | 1093 | 22 | 0 | '\|' → +X | unreached-by-corpus | } else if (next === '\|') { |
| 1054 | 1094 | 22 | 0 | '\|' → +X | unreached-by-corpus | out += '\|'; |
| 1055 | 1096 | 0 | 0 | === → !== | unreached-by-corpus | } else if (next === '{') { |
| 1056 | 1096 | 22 | 0 | '{' → +X | unreached-by-corpus | } else if (next === '{') { |
| 1057 | 1097 | 22 | 0 | '\\}' → +X | unreached-by-corpus | const close = pattern.indexOf('\\}', i); |
| 1058 | 1098 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (close < 0) throw new ExprFailure('Unmatched \\{'); |
| 1059 | 1098 | 22 | 0 | 'Unmatched \\{' → +X | unreached-by-corpus | if (close < 0) throw new ExprFailure('Unmatched \\{'); |
| 1060 | 1099 | 6 | 0 |  +  →  -  | unreached-by-corpus | out += '{' + pattern.slice(i + 1, close) + '}'; |
| 1061 | 1099 | 6 | 1 |  +  →  -  | unreached-by-corpus | out += '{' + pattern.slice(i + 1, close) + '}'; |
| 1062 | 1099 | 6 | 2 |  +  →  -  | unreached-by-corpus | out += '{' + pattern.slice(i + 1, close) + '}'; |
| 1063 | 1099 | 22 | 0 | '{' → +X | unreached-by-corpus | out += '{' + pattern.slice(i + 1, close) + '}'; |
| 1064 | 1099 | 22 | 1 | '}' → +X | unreached-by-corpus | out += '{' + pattern.slice(i + 1, close) + '}'; |
| 1065 | 1100 | 6 | 0 |  +  →  -  | unreached-by-corpus | i = close + 1; |
| 1066 | 1101 | 0 | 0 | === → !== | unreached-by-corpus | } else if (next === '+' \|\| next === '?') { |
| 1067 | 1101 | 0 | 1 | === → !== | unreached-by-corpus | } else if (next === '+' \|\| next === '?') { |
| 1068 | 1101 | 5 | 0 | \|\| → && | unreached-by-corpus | } else if (next === '+' \|\| next === '?') { |
| 1069 | 1101 | 22 | 0 | '+' → +X | unreached-by-corpus | } else if (next === '+' \|\| next === '?') { |
| 1070 | 1101 | 22 | 1 | '?' → +X | unreached-by-corpus | } else if (next === '+' \|\| next === '?') { |
| 1071 | 1104 | 6 | 0 |  +  →  -  | unreached-by-corpus | out += '\\' + next; |
| 1072 | 1104 | 22 | 0 | '\\' → +X | unreached-by-corpus | out += '\\' + next; |
| 1073 | 1108 | 22 | 0 | '(){}+?\|' → +X | unreached-by-corpus | } else if ('(){}+?\|'.includes(ch)) { |
| 1074 | 1109 | 6 | 0 |  +  →  -  | unreached-by-corpus | out += '\\' + ch; |
| 1075 | 1109 | 22 | 0 | '\\' → +X | unreached-by-corpus | out += '\\' + ch; |
| 1076 | 1111 | 0 | 0 | === → !== | unreached-by-corpus | } else if (ch === '*') { |
| 1077 | 1111 | 22 | 0 | '*' → +X | unreached-by-corpus | } else if (ch === '*') { |
| 1078 | 1112 | 22 | 0 | '\\*' → +X | unreached-by-corpus | out += atStart ? '\\*' : '*'; |
| 1079 | 1112 | 22 | 1 | '*' → +X | unreached-by-corpus | out += atStart ? '\\*' : '*'; |
| 1080 | 1114 | 0 | 0 | === → !== | unreached-by-corpus | } else if (ch === '^') { |
| 1081 | 1114 | 22 | 0 | '^' → +X | unreached-by-corpus | } else if (ch === '^') { |
| 1082 | 1115 | 22 | 0 | '^' → +X | unreached-by-corpus | out += atStart ? '^' : '\\^'; |
| 1083 | 1115 | 22 | 1 | '\\^' → +X | unreached-by-corpus | out += atStart ? '^' : '\\^'; |
| 1084 | 1116 | 0 | 0 | === → !== | unreached-by-corpus | } else if (ch === '$') { |
| 1085 | 1116 | 22 | 0 | '$' → +X | unreached-by-corpus | } else if (ch === '$') { |
| 1086 | 1117 | 0 | 0 | === → !== | unreached-by-corpus | const atEnd = i === pattern.length - 1 \|\| pattern.startsWith('\\)', i + 1) \|\| pattern.startsWith('\\ |
| 1087 | 1117 | 5 | 0 | \|\| → && | unreached-by-corpus | const atEnd = i === pattern.length - 1 \|\| pattern.startsWith('\\)', i + 1) \|\| pattern.startsWith('\\ |
| 1088 | 1117 | 5 | 1 | \|\| → && | unreached-by-corpus | const atEnd = i === pattern.length - 1 \|\| pattern.startsWith('\\)', i + 1) \|\| pattern.startsWith('\\ |
| 1089 | 1117 | 6 | 0 |  +  →  -  | unreached-by-corpus | const atEnd = i === pattern.length - 1 \|\| pattern.startsWith('\\)', i + 1) \|\| pattern.startsWith('\\ |
| 1090 | 1117 | 6 | 1 |  +  →  -  | unreached-by-corpus | const atEnd = i === pattern.length - 1 \|\| pattern.startsWith('\\)', i + 1) \|\| pattern.startsWith('\\ |
| 1091 | 1117 | 7 | 0 |  -  →  +  | unreached-by-corpus | const atEnd = i === pattern.length - 1 \|\| pattern.startsWith('\\)', i + 1) \|\| pattern.startsWith('\\ |
| 1092 | 1117 | 22 | 0 | '\\)' → +X | unreached-by-corpus | const atEnd = i === pattern.length - 1 \|\| pattern.startsWith('\\)', i + 1) \|\| pattern.startsWith('\\ |
| 1093 | 1117 | 22 | 1 | '\\\|' → +X | unreached-by-corpus | const atEnd = i === pattern.length - 1 \|\| pattern.startsWith('\\)', i + 1) \|\| pattern.startsWith('\\ |
| 1094 | 1118 | 22 | 0 | '$' → +X | unreached-by-corpus | out += atEnd ? '$' : '\\$'; |
| 1095 | 1118 | 22 | 1 | '\\$' → +X | unreached-by-corpus | out += atEnd ? '$' : '\\$'; |
| 1096 | 1120 | 0 | 0 | === → !== | unreached-by-corpus | } else if (ch === '[') { |
| 1097 | 1120 | 22 | 0 | '[' → +X | unreached-by-corpus | } else if (ch === '[') { |
| 1098 | 1121 | 6 | 0 |  +  →  -  | unreached-by-corpus | let j = i + 1; |
| 1099 | 1122 | 0 | 0 | === → !== | unreached-by-corpus | if (pattern[j] === '^') j++; |
| 1100 | 1122 | 22 | 0 | '^' → +X | unreached-by-corpus | if (pattern[j] === '^') j++; |
| 1101 | 1123 | 0 | 0 | === → !== | unreached-by-corpus | if (pattern[j] === ']') j++; |
| 1102 | 1123 | 22 | 0 | ']' → +X | unreached-by-corpus | if (pattern[j] === ']') j++; |
| 1103 | 1124 | 1 | 0 | !== → === | unreached-by-corpus | while (j < pattern.length && pattern[j] !== ']') { |
| 1104 | 1124 | 4 | 0 | && → \|\| | unreached-by-corpus | while (j < pattern.length && pattern[j] !== ']') { |
| 1105 | 1124 | 11 | 0 |  <  →  <=  | unreached-by-corpus | while (j < pattern.length && pattern[j] !== ']') { |
| 1106 | 1124 | 22 | 0 | ']' → +X | unreached-by-corpus | while (j < pattern.length && pattern[j] !== ']') { |
| 1107 | 1125 | 5 | 0 | \|\| → && | unreached-by-corpus | if (pattern.startsWith('[=', j) \|\| pattern.startsWith('[.', j)) j = collatingEnd(pattern, j); |
| 1108 | 1125 | 22 | 0 | '[=' → +X | unreached-by-corpus | if (pattern.startsWith('[=', j) \|\| pattern.startsWith('[.', j)) j = collatingEnd(pattern, j); |
| 1109 | 1125 | 22 | 1 | '[.' → +X | unreached-by-corpus | if (pattern.startsWith('[=', j) \|\| pattern.startsWith('[.', j)) j = collatingEnd(pattern, j); |
| 1110 | 1126 | 4 | 0 | && → \|\| | unreached-by-corpus | else if (pattern.startsWith('[:', j) && pattern.includes(':]', j + 2)) j = pattern.indexOf(':]', j + |
| 1111 | 1126 | 6 | 0 |  +  →  -  | unreached-by-corpus | else if (pattern.startsWith('[:', j) && pattern.includes(':]', j + 2)) j = pattern.indexOf(':]', j + |
| 1112 | 1126 | 6 | 1 |  +  →  -  | unreached-by-corpus | else if (pattern.startsWith('[:', j) && pattern.includes(':]', j + 2)) j = pattern.indexOf(':]', j + |
| 1113 | 1126 | 6 | 2 |  +  →  -  | unreached-by-corpus | else if (pattern.startsWith('[:', j) && pattern.includes(':]', j + 2)) j = pattern.indexOf(':]', j + |
| 1114 | 1126 | 22 | 0 | '[:' → +X | unreached-by-corpus | else if (pattern.startsWith('[:', j) && pattern.includes(':]', j + 2)) j = pattern.indexOf(':]', j + |
| 1115 | 1126 | 22 | 1 | ':]' → +X | unreached-by-corpus | else if (pattern.startsWith('[:', j) && pattern.includes(':]', j + 2)) j = pattern.indexOf(':]', j + |
| 1116 | 1126 | 22 | 2 | ':]' → +X | unreached-by-corpus | else if (pattern.startsWith('[:', j) && pattern.includes(':]', j + 2)) j = pattern.indexOf(':]', j + |
| 1117 | 1129 | 14 | 0 |  >=  →  >  | unreached-by-corpus | if (j >= pattern.length) throw new ExprFailure('Unmatched [, [^, [:, [., or [='); |
| 1118 | 1129 | 22 | 0 | 'Unmatched [, [^, [:, [., or [=' → +X | unreached-by-corpus | if (j >= pattern.length) throw new ExprFailure('Unmatched [, [^, [:, [., or [='); |
| 1119 | 1130 | 6 | 0 |  +  →  -  | unreached-by-corpus | const body = pattern.slice(i + 1, j); |
| 1120 | 1131 | 22 | 0 | '^' → +X | unreached-by-corpus | const negate = body.startsWith('^'); |
| 1121 | 1132 | 22 | 0 | '\\\\' → +X | unreached-by-corpus | const items = (negate ? body.slice(1) : body).replace(/\\/g, '\\\\').replace(/\[=(.)=\]/gu, (_, lett |
| 1122 | 1132 | 22 | 1 | '$1' → +X | unreached-by-corpus | const items = (negate ? body.slice(1) : body).replace(/\\/g, '\\\\').replace(/\[=(.)=\]/gu, (_, lett |
| 1123 | 1132 | 22 | 2 | '\\]' → +X | unreached-by-corpus | const items = (negate ? body.slice(1) : body).replace(/\\/g, '\\\\').replace(/\[=(.)=\]/gu, (_, lett |
| 1124 | 1133 | 6 | 0 |  +  →  -  | unreached-by-corpus | out += '[' + (negate ? '^' : '') + items + ']'; |
| 1125 | 1133 | 6 | 1 |  +  →  -  | unreached-by-corpus | out += '[' + (negate ? '^' : '') + items + ']'; |
| 1126 | 1133 | 6 | 2 |  +  →  -  | unreached-by-corpus | out += '[' + (negate ? '^' : '') + items + ']'; |
| 1127 | 1133 | 22 | 0 | '[' → +X | unreached-by-corpus | out += '[' + (negate ? '^' : '') + items + ']'; |
| 1128 | 1133 | 22 | 1 | '^' → +X | unreached-by-corpus | out += '[' + (negate ? '^' : '') + items + ']'; |
| 1130 | 1136 | 0 | 0 | === → !== | unreached-by-corpus | } else if (ch === '.') { |
| 1131 | 1136 | 22 | 0 | '.' → +X | unreached-by-corpus | } else if (ch === '.') { |
| 1132 | 1137 | 22 | 0 | '[\\s\\S]' → +X | unreached-by-corpus | out += '[\\s\\S]'; |
| 1133 | 1144 | 13 | 0 |  >  →  >=  | unreached-by-corpus | if (depth > 0) throw new ExprFailure('Unmatched ( or \\('); |
| 1134 | 1144 | 22 | 0 | 'Unmatched ( or \\(' → +X | unreached-by-corpus | if (depth > 0) throw new ExprFailure('Unmatched ( or \\('); |
| 1135 | 1151 | 14 | 0 |  >=  →  >  | unreached-by-corpus | for (let end = n; end >= 0; end--) { |
| 1136 | 1152 | 6 | 0 |  +  →  -  | unreached-by-corpus | const found = new RegExp('^(?:' + source + ')(?=[\\s\\S]{' + (n - end) + '}$)', 'u').exec(text); |
| 1137 | 1152 | 6 | 1 |  +  →  -  | unreached-by-corpus | const found = new RegExp('^(?:' + source + ')(?=[\\s\\S]{' + (n - end) + '}$)', 'u').exec(text); |
| 1138 | 1152 | 6 | 2 |  +  →  -  | unreached-by-corpus | const found = new RegExp('^(?:' + source + ')(?=[\\s\\S]{' + (n - end) + '}$)', 'u').exec(text); |
| 1139 | 1152 | 6 | 3 |  +  →  -  | unreached-by-corpus | const found = new RegExp('^(?:' + source + ')(?=[\\s\\S]{' + (n - end) + '}$)', 'u').exec(text); |
| 1140 | 1152 | 7 | 0 |  -  →  +  | unreached-by-corpus | const found = new RegExp('^(?:' + source + ')(?=[\\s\\S]{' + (n - end) + '}$)', 'u').exec(text); |
| 1141 | 1152 | 22 | 0 | '^(?:' → +X | unreached-by-corpus | const found = new RegExp('^(?:' + source + ')(?=[\\s\\S]{' + (n - end) + '}$)', 'u').exec(text); |
| 1142 | 1152 | 22 | 1 | ')(?=[\\s\\S]{' → +X | unreached-by-corpus | const found = new RegExp('^(?:' + source + ')(?=[\\s\\S]{' + (n - end) + '}$)', 'u').exec(text); |
| 1143 | 1152 | 22 | 2 | '}$)' → +X | unreached-by-corpus | const found = new RegExp('^(?:' + source + ')(?=[\\s\\S]{' + (n - end) + '}$)', 'u').exec(text); |
| 1144 | 1152 | 22 | 3 | 'u' → +X | unreached-by-corpus | const found = new RegExp('^(?:' + source + ')(?=[\\s\\S]{' + (n - end) + '}$)', 'u').exec(text); |
| 1145 | 1153 | 13 | 0 |  >  →  >=  | unreached-by-corpus | if (found) return groups > 0 ? (found[1] ?? '') : String(end); |
| 1146 | 1155 | 13 | 0 |  >  →  >=  | unreached-by-corpus | return groups > 0 ? '' : '0'; |
| 1148 | 1158 | 22 | 0 | 'LC_ALL' → +X | reached-output-unchanged | const LOCALE_NAMES = ['LC_ALL', 'LC_CTYPE', 'LANG']; |
| 1149 | 1158 | 22 | 1 | 'LC_CTYPE' → +X | reached-output-unchanged | const LOCALE_NAMES = ['LC_ALL', 'LC_CTYPE', 'LANG']; |
| 1150 | 1158 | 22 | 2 | 'LANG' → +X | reached-output-unchanged | const LOCALE_NAMES = ['LC_ALL', 'LC_CTYPE', 'LANG']; |
| 1151 | 1159 | 22 | 0 | 'C' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1152 | 1159 | 22 | 1 | 'bytes' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1153 | 1159 | 22 | 2 | 'POSIX' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1154 | 1159 | 22 | 3 | 'bytes' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1155 | 1159 | 22 | 4 | 'C.UTF-8' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1156 | 1159 | 22 | 5 | 'characters' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1157 | 1159 | 22 | 6 | 'C.utf8' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1158 | 1159 | 22 | 7 | 'characters' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1159 | 1159 | 22 | 8 | 'en_US.UTF-8' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1160 | 1159 | 22 | 9 | 'characters' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1161 | 1159 | 22 | 10 | 'en_US.utf8' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1162 | 1159 | 22 | 11 | 'characters' → +X | reached-output-unchanged | const LOCALE_MODES = new Map([['C', 'bytes'], ['POSIX', 'bytes'], ['C.UTF-8', 'characters'], ['C.utf |
| 1163 | 1160 | 22 | 0 | 'en_US.UTF-8' → +X | reached-output-unchanged | const DEFAULT_LANG = 'en_US.UTF-8'; |
| 1164 | 1161 | 22 | 0 | 'true' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1165 | 1161 | 22 | 1 | 'false' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1166 | 1161 | 22 | 2 | 'echo' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1167 | 1161 | 22 | 3 | 'printf' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1168 | 1161 | 22 | 4 | 'exit' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1169 | 1161 | 22 | 5 | 'cd' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1170 | 1161 | 22 | 6 | 'export' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1171 | 1161 | 22 | 7 | 'unset' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1172 | 1161 | 22 | 8 | 'return' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1173 | 1161 | 22 | 9 | 'test' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1174 | 1161 | 22 | 10 | '[' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1175 | 1161 | 22 | 11 | ':' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1176 | 1161 | 22 | 12 | 'pwd' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1177 | 1161 | 22 | 13 | 'set' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1178 | 1161 | 22 | 14 | 'shift' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1179 | 1161 | 22 | 15 | 'local' → +X | reached-output-unchanged | const NON_READERS = new Set(['true', 'false', 'echo', 'printf', 'exit', 'cd', 'export', 'unset', 're |
| 1180 | 1162 | 22 | 0 | 'read' → +X | reached-output-unchanged | const PARTIAL_READERS = new Set(['read', 'head']); |
| 1181 | 1162 | 22 | 1 | 'head' → +X | reached-output-unchanged | const PARTIAL_READERS = new Set(['read', 'head']); |
| 1182 | 1165 | 11 | 0 |  <  →  <=  | unreached-by-corpus | for (let line = 0; line < count; line++) { |
| 1183 | 1166 | 22 | 0 | '\n' → +X | unreached-by-corpus | const next = text.indexOf('\n', end); |
| 1184 | 1167 | 0 | 0 | === → !== | unreached-by-corpus | if (next === -1) return text.length; |
| 1185 | 1168 | 6 | 0 |  +  →  -  | unreached-by-corpus | end = next + 1; |
| 1186 | 1172 | 22 | 0 | '.' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1187 | 1172 | 22 | 1 | ':' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1188 | 1172 | 22 | 2 | '[' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1189 | 1172 | 22 | 3 | 'alias' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1190 | 1172 | 22 | 4 | 'bg' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1191 | 1172 | 22 | 5 | 'break' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1192 | 1172 | 22 | 6 | 'builtin' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1193 | 1172 | 22 | 7 | 'caller' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1194 | 1172 | 22 | 8 | 'cd' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1195 | 1172 | 22 | 9 | 'command' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1196 | 1172 | 22 | 10 | 'continue' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1197 | 1172 | 22 | 11 | 'declare' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1198 | 1172 | 22 | 12 | 'dirs' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1199 | 1172 | 22 | 13 | 'disown' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1200 | 1172 | 22 | 14 | 'echo' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1201 | 1172 | 22 | 15 | 'enable' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1202 | 1172 | 22 | 16 | 'eval' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1203 | 1172 | 22 | 17 | 'exec' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1204 | 1172 | 22 | 18 | 'exit' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1205 | 1172 | 22 | 19 | 'export' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1206 | 1172 | 22 | 20 | 'false' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1207 | 1172 | 22 | 21 | 'fc' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1208 | 1172 | 22 | 22 | 'fg' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1209 | 1172 | 22 | 23 | 'getopts' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1210 | 1172 | 22 | 24 | 'hash' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1211 | 1172 | 22 | 25 | 'help' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1212 | 1172 | 22 | 26 | 'history' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1213 | 1172 | 22 | 27 | 'jobs' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1214 | 1172 | 22 | 28 | 'kill' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1215 | 1172 | 22 | 29 | 'let' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1216 | 1172 | 22 | 30 | 'local' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1217 | 1172 | 22 | 31 | 'logout' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1218 | 1172 | 22 | 32 | 'mapfile' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1219 | 1172 | 22 | 33 | 'popd' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1220 | 1172 | 22 | 34 | 'printf' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1221 | 1172 | 22 | 35 | 'pushd' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1222 | 1172 | 22 | 36 | 'pwd' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1223 | 1172 | 22 | 37 | 'read' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1224 | 1172 | 22 | 38 | 'readarray' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1225 | 1172 | 22 | 39 | 'readonly' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1226 | 1172 | 22 | 40 | 'return' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1227 | 1172 | 22 | 41 | 'set' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1228 | 1172 | 22 | 42 | 'shift' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1229 | 1172 | 22 | 43 | 'shopt' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1230 | 1172 | 22 | 44 | 'source' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1231 | 1172 | 22 | 45 | 'suspend' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1232 | 1172 | 22 | 46 | 'test' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1233 | 1172 | 22 | 47 | 'times' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1234 | 1172 | 22 | 48 | 'trap' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1235 | 1172 | 22 | 49 | 'true' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1236 | 1172 | 22 | 50 | 'type' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1237 | 1172 | 22 | 51 | 'typeset' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1238 | 1172 | 22 | 52 | 'ulimit' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1239 | 1172 | 22 | 53 | 'umask' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1240 | 1172 | 22 | 54 | 'unalias' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1241 | 1172 | 22 | 55 | 'unset' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1242 | 1172 | 22 | 56 | 'wait' → +X | reached-output-unchanged | const BASH_BUILTINS = new Set(['.', ':', '[', 'alias', 'bg', 'break', 'builtin', 'caller', 'cd', 'co |
| 1243 | 1174 | 6 | 0 |  +  →  -  | reached-output-unchanged | const COLLATION_PRIMARY = ' !"#%&\'()*+,-./:;<=>?@[\\]^_' + '\x60' + '{\|}~$0123456789' + 'abcdefghiı |
| 1244 | 1174 | 6 | 1 |  +  →  -  | reached-output-unchanged | const COLLATION_PRIMARY = ' !"#%&\'()*+,-./:;<=>?@[\\]^_' + '\x60' + '{\|}~$0123456789' + 'abcdefghiı |
| 1245 | 1174 | 6 | 2 |  +  →  -  | reached-output-unchanged | const COLLATION_PRIMARY = ' !"#%&\'()*+,-./:;<=>?@[\\]^_' + '\x60' + '{\|}~$0123456789' + 'abcdefghiı |
| 1246 | 1174 | 6 | 3 |  +  →  -  | reached-output-unchanged | const COLLATION_PRIMARY = ' !"#%&\'()*+,-./:;<=>?@[\\]^_' + '\x60' + '{\|}~$0123456789' + 'abcdefghiı |
| 1247 | 1174 | 6 | 4 |  +  →  -  | reached-output-unchanged | const COLLATION_PRIMARY = ' !"#%&\'()*+,-./:;<=>?@[\\]^_' + '\x60' + '{\|}~$0123456789' + 'abcdefghiı |
| 1254 | 1175 | 22 | 0 | '̧́̀̂̊̈̃̆̏' → +X | reached-output-unchanged | const COLLATION_ACCENTS = '̧́̀̂̊̈̃̆̏'; |
| 1255 | 1176 | 22 | 0 | 'en_US.UTF-8' → +X | reached-output-unchanged | const COLLATING_LOCALES = new Set(['en_US.UTF-8', 'en_US.utf8']); |
| 1256 | 1176 | 22 | 1 | 'en_US.utf8' → +X | reached-output-unchanged | const COLLATING_LOCALES = new Set(['en_US.UTF-8', 'en_US.utf8']); |
| 1257 | 1180 | 22 | 0 | 'ß' → +X | reached-output-unchanged | ['ß', [{ base: 's', variant: true, compat: true }, { base: 's', compat: true }]], |
| 1258 | 1180 | 22 | 1 | 's' → +X | reached-output-unchanged | ['ß', [{ base: 's', variant: true, compat: true }, { base: 's', compat: true }]], |
| 1259 | 1180 | 22 | 2 | 's' → +X | reached-output-unchanged | ['ß', [{ base: 's', variant: true, compat: true }, { base: 's', compat: true }]], |
| 1260 | 1181 | 22 | 0 | 'æ' → +X | reached-output-unchanged | ['æ', [{ base: 'a', variant: true, compat: true }, { base: 'e', compat: true }]], |
| 1261 | 1181 | 22 | 1 | 'a' → +X | reached-output-unchanged | ['æ', [{ base: 'a', variant: true, compat: true }, { base: 'e', compat: true }]], |
| 1262 | 1181 | 22 | 2 | 'e' → +X | reached-output-unchanged | ['æ', [{ base: 'a', variant: true, compat: true }, { base: 'e', compat: true }]], |
| 1263 | 1182 | 22 | 0 | 'œ' → +X | reached-output-unchanged | ['œ', [{ base: 'o', variant: true, compat: true }, { base: 'e', compat: true }]], |
| 1264 | 1182 | 22 | 1 | 'o' → +X | reached-output-unchanged | ['œ', [{ base: 'o', variant: true, compat: true }, { base: 'e', compat: true }]], |
| 1265 | 1182 | 22 | 2 | 'e' → +X | reached-output-unchanged | ['œ', [{ base: 'o', variant: true, compat: true }, { base: 'e', compat: true }]], |
| 1266 | 1183 | 22 | 0 | 'ð' → +X | reached-output-unchanged | ['ð', [{ base: 'd', variant: true, compat: true }]], |
| 1267 | 1183 | 22 | 1 | 'd' → +X | reached-output-unchanged | ['ð', [{ base: 'd', variant: true, compat: true }]], |
| 1268 | 1184 | 22 | 0 | 'ſ' → +X | reached-output-unchanged | ['ſ', [{ base: 's', variant: true, compat: true }]], |
| 1269 | 1184 | 22 | 1 | 's' → +X | reached-output-unchanged | ['ſ', [{ base: 's', variant: true, compat: true }]], |
| 1270 | 1185 | 22 | 0 | 'ĳ' → +X | reached-output-unchanged | ['ĳ', [{ base: 'i', compat: true }, { base: 'j', compat: true }]], |
| 1271 | 1185 | 22 | 1 | 'i' → +X | reached-output-unchanged | ['ĳ', [{ base: 'i', compat: true }, { base: 'j', compat: true }]], |
| 1272 | 1185 | 22 | 2 | 'j' → +X | reached-output-unchanged | ['ĳ', [{ base: 'i', compat: true }, { base: 'j', compat: true }]], |
| 1273 | 1186 | 22 | 0 | 'ґ' → +X | reached-output-unchanged | ['ґ', [{ base: 'г', variant: true, compat: true }]], |
| 1274 | 1186 | 22 | 1 | 'г' → +X | reached-output-unchanged | ['ґ', [{ base: 'г', variant: true, compat: true }]], |
| 1275 | 1187 | 22 | 0 | 'й' → +X | reached-output-unchanged | ['й', [{ base: 'й' }]], |
| 1276 | 1187 | 22 | 1 | 'й' → +X | reached-output-unchanged | ['й', [{ base: 'й' }]], |
| 1277 | 1188 | 22 | 0 | 'đ' → +X | reached-output-unchanged | ['đ', [{ base: 'd', oblique: true }]], |
| 1278 | 1188 | 22 | 1 | 'd' → +X | reached-output-unchanged | ['đ', [{ base: 'd', oblique: true }]], |
| 1279 | 1189 | 22 | 0 | 'ħ' → +X | reached-output-unchanged | ['ħ', [{ base: 'h', oblique: true }]], |
| 1280 | 1189 | 22 | 1 | 'h' → +X | reached-output-unchanged | ['ħ', [{ base: 'h', oblique: true }]], |
| 1281 | 1190 | 22 | 0 | 'ł' → +X | reached-output-unchanged | ['ł', [{ base: 'l', oblique: true }]], |
| 1282 | 1190 | 22 | 1 | 'l' → +X | reached-output-unchanged | ['ł', [{ base: 'l', oblique: true }]], |
| 1283 | 1191 | 22 | 0 | 'ø' → +X | reached-output-unchanged | ['ø', [{ base: 'o', oblique: true }]], |
| 1284 | 1191 | 22 | 1 | 'o' → +X | reached-output-unchanged | ['ø', [{ base: 'o', oblique: true }]], |
| 1285 | 1192 | 22 | 0 | 'ς' → +X | reached-output-unchanged | ['ς', [{ base: 'σ', final: true }]], |
| 1286 | 1192 | 22 | 1 | 'σ' → +X | reached-output-unchanged | ['ς', [{ base: 'σ', final: true }]], |
| 1287 | 1197 | 0 | 0 | === → !== | unreached-by-corpus | const push = (base, upper, form) => units.push({ base, upper, accents: [], variant: form.variant === |
| 1288 | 1197 | 0 | 1 | === → !== | unreached-by-corpus | const push = (base, upper, form) => units.push({ base, upper, accents: [], variant: form.variant === |
| 1289 | 1197 | 0 | 2 | === → !== | unreached-by-corpus | const push = (base, upper, form) => units.push({ base, upper, accents: [], variant: form.variant === |
| 1290 | 1197 | 0 | 3 | === → !== | unreached-by-corpus | const push = (base, upper, form) => units.push({ base, upper, accents: [], variant: form.variant === |
| 1291 | 1202 | 1 | 0 | !== → === | unreached-by-corpus | for (const form of forms) push(form.base, raw !== rawLower, form); |
| 1292 | 1205 | 22 | 0 | 'NFD' → +X | unreached-by-corpus | for (const char of raw.normalize('NFD')) { |
| 1293 | 1211 | 1 | 0 | !== → === | unreached-by-corpus | push(lower, char !== lower, {}); |
| 1294 | 1221 | 0 | 0 | === → !== | unreached-by-corpus | return at === -1 ? COLLATION_PRIMARY.length + base.codePointAt(0) : at; |
| 1295 | 1221 | 6 | 0 |  +  →  -  | unreached-by-corpus | return at === -1 ? COLLATION_PRIMARY.length + base.codePointAt(0) : at; |
| 1296 | 1224 | 6 | 0 |  +  →  -  | unreached-by-corpus | const accentRank = (unit) => (unit.accents.length ? COLLATION_ACCENTS.indexOf(unit.accents[0]) + 1 : |
| 1297 | 1231 | 0 | 0 | === → !== | unreached-by-corpus | units.filter((unit) => /[\p{L}\p{N}]/u.test(unit.base) \|\| unit.base === '$').map((unit) => weight(un |
| 1298 | 1231 | 5 | 0 | \|\| → && | unreached-by-corpus | units.filter((unit) => /[\p{L}\p{N}]/u.test(unit.base) \|\| unit.base === '$').map((unit) => weight(un |
| 1299 | 1231 | 22 | 0 | '$' → +X | unreached-by-corpus | units.filter((unit) => /[\p{L}\p{N}]/u.test(unit.base) \|\| unit.base === '$').map((unit) => weight(un |
| 1300 | 1239 | 11 | 0 |  <  →  <=  | unreached-by-corpus | for (let i = 0; i < Math.min(left.length, right.length); i++) { |
| 1301 | 1240 | 1 | 0 | !== → === | unreached-by-corpus | if (left[i] !== right[i]) return left[i] - right[i]; |
| 1302 | 1240 | 7 | 0 |  -  →  +  | unreached-by-corpus | if (left[i] !== right[i]) return left[i] - right[i]; |
| 1303 | 1242 | 7 | 0 |  -  →  +  | unreached-by-corpus | return left.length - right.length; |
| 1304 | 1248 | 11 | 0 |  <  →  <=  | unreached-by-corpus | for (let level = 0; level < a.length; level++) { |
| 1305 | 1250 | 1 | 0 | !== → === | unreached-by-corpus | if (order !== 0) return order; |
| 1306 | 1252 | 11 | 0 |  <  →  <=  | unreached-by-corpus | return left < right ? -1 : left > right ? 1 : 0; |
| 1307 | 1252 | 13 | 0 |  >  →  >=  | unreached-by-corpus | return left < right ? -1 : left > right ? 1 : 0; |
| 1308 | 1260 | 22 | 0 | 'C' → +X | unreached-by-corpus | return { name: null, value: 'C' }; |
| 1309 | 1264 | 0 | 0 | === → !== | unreached-by-corpus | return mode === 'bytes' ? new TextEncoder().encode(char).length : 1; |
| 1310 | 1264 | 22 | 0 | 'bytes' → +X | unreached-by-corpus | return mode === 'bytes' ? new TextEncoder().encode(char).length : 1; |
| 1311 | 1268 | 6 | 0 |  +  →  -  | unreached-by-corpus | return Array.from(text).reduce((total, char) => total + characterWidth(char, mode), 0); |
| 1312 | 1273 | 1 | 0 | !== → === | unreached-by-corpus | const truthy = (value) => value !== '' && value !== '0'; |
| 1313 | 1273 | 1 | 1 | !== → === | unreached-by-corpus | const truthy = (value) => value !== '' && value !== '0'; |
| 1314 | 1273 | 4 | 0 | && → \|\| | unreached-by-corpus | const truthy = (value) => value !== '' && value !== '0'; |
| 1317 | 1275 | 0 | 0 | === → !== | unreached-by-corpus | if (argv.length === 1) return { code: truthy(argv[0]) ? 0 : 1, out: argv[0] + '\n', err: '' }; |
| 1318 | 1275 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (argv.length === 1) return { code: truthy(argv[0]) ? 0 : 1, out: argv[0] + '\n', err: '' }; |
| 1319 | 1275 | 22 | 0 | '\n' → +X | unreached-by-corpus | if (argv.length === 1) return { code: truthy(argv[0]) ? 0 : 1, out: argv[0] + '\n', err: '' }; |
| 1320 | 1281 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'"); |
| 1321 | 1281 | 6 | 1 |  +  →  -  | unreached-by-corpus | if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'"); |
| 1322 | 1281 | 7 | 0 |  -  →  +  | unreached-by-corpus | if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'"); |
| 1323 | 1281 | 14 | 0 |  >=  →  >  | unreached-by-corpus | if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'"); |
| 1324 | 1281 | 22 | 0 | '" + argv[pos - 1] + "' → +X | unreached-by-corpus | if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'"); |
| 1325 | 1285 | 5 | 0 | \|\| → && | unreached-by-corpus | if (!isInt(left) \|\| !isInt(right)) fail('non-integer argument'); |
| 1326 | 1285 | 22 | 0 | 'non-integer argument' → +X | unreached-by-corpus | if (!isInt(left) \|\| !isInt(right)) fail('non-integer argument'); |
| 1327 | 1288 | 0 | 0 | === → !== | unreached-by-corpus | if ((op === '/' \|\| op === '%') && b === 0) fail('division by zero'); |
| 1328 | 1288 | 0 | 1 | === → !== | unreached-by-corpus | if ((op === '/' \|\| op === '%') && b === 0) fail('division by zero'); |
| 1329 | 1288 | 0 | 2 | === → !== | unreached-by-corpus | if ((op === '/' \|\| op === '%') && b === 0) fail('division by zero'); |
| 1330 | 1288 | 4 | 0 | && → \|\| | unreached-by-corpus | if ((op === '/' \|\| op === '%') && b === 0) fail('division by zero'); |
| 1331 | 1288 | 5 | 0 | \|\| → && | unreached-by-corpus | if ((op === '/' \|\| op === '%') && b === 0) fail('division by zero'); |
| 1332 | 1288 | 22 | 0 | '/' → +X | unreached-by-corpus | if ((op === '/' \|\| op === '%') && b === 0) fail('division by zero'); |
| 1333 | 1288 | 22 | 1 | '%' → +X | unreached-by-corpus | if ((op === '/' \|\| op === '%') && b === 0) fail('division by zero'); |
| 1334 | 1288 | 22 | 2 | 'division by zero' → +X | unreached-by-corpus | if ((op === '/' \|\| op === '%') && b === 0) fail('division by zero'); |
| 1335 | 1289 | 0 | 0 | === → !== | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1336 | 1289 | 0 | 1 | === → !== | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1337 | 1289 | 0 | 2 | === → !== | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1338 | 1289 | 0 | 3 | === → !== | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1339 | 1289 | 6 | 0 |  +  →  -  | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1340 | 1289 | 7 | 0 |  -  →  +  | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1341 | 1289 | 8 | 0 |  *  →  /  | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1342 | 1289 | 9 | 0 |  /  →  *  | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1343 | 1289 | 10 | 0 |  %  →  *  | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1344 | 1289 | 22 | 0 | '+' → +X | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1345 | 1289 | 22 | 1 | '-' → +X | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1346 | 1289 | 22 | 2 | '*' → +X | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1347 | 1289 | 22 | 3 | '/' → +X | unreached-by-corpus | const value = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? Math.trunc |
| 1348 | 1293 | 4 | 0 | && → \|\| | unreached-by-corpus | const numeric = isInt(left) && isInt(right); |
| 1349 | 1296 | 0 | 0 | === → !== | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1350 | 1296 | 0 | 1 | === → !== | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1351 | 1296 | 0 | 2 | === → !== | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1352 | 1296 | 0 | 3 | === → !== | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1353 | 1296 | 0 | 4 | === → !== | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1354 | 1296 | 0 | 5 | === → !== | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1355 | 1296 | 1 | 0 | !== → === | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1356 | 1296 | 11 | 0 |  <  →  <=  | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1357 | 1296 | 12 | 0 |  <=  →  <  | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1358 | 1296 | 13 | 0 |  >  →  >=  | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1359 | 1296 | 14 | 0 |  >=  →  >  | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1360 | 1296 | 22 | 0 | '=' → +X | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1361 | 1296 | 22 | 1 | '!=' → +X | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1362 | 1296 | 22 | 2 | '<' → +X | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1363 | 1296 | 22 | 3 | '>' → +X | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1364 | 1296 | 22 | 4 | '<=' → +X | unreached-by-corpus | const holds = op === '=' ? x === y : op === '!=' ? x !== y : op === '<' ? x < y : op === '>' ? x > y |
| 1365 | 1297 | 22 | 0 | '1' → +X | unreached-by-corpus | return holds ? '1' : '0'; |
| 1366 | 1297 | 22 | 1 | '0' → +X | unreached-by-corpus | return holds ? '1' : '0'; |
| 1367 | 1300 | 22 | 0 | '0' → +X | unreached-by-corpus | if (!chars.length) return '0'; |
| 1368 | 1303 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (chars.includes(point)) return String(before + 1); |
| 1369 | 1306 | 22 | 0 | '0' → +X | unreached-by-corpus | return '0'; |
| 1370 | 1312 | 5 | 0 | \|\| → && | unreached-by-corpus | if (from < 1 \|\| from > points.length \|\| count <= 0) return ''; |
| 1371 | 1312 | 5 | 1 | \|\| → && | unreached-by-corpus | if (from < 1 \|\| from > points.length \|\| count <= 0) return ''; |
| 1372 | 1312 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (from < 1 \|\| from > points.length \|\| count <= 0) return ''; |
| 1373 | 1312 | 12 | 0 |  <=  →  <  | unreached-by-corpus | if (from < 1 \|\| from > points.length \|\| count <= 0) return ''; |
| 1374 | 1312 | 13 | 0 |  >  →  >=  | unreached-by-corpus | if (from < 1 \|\| from > points.length \|\| count <= 0) return ''; |
| 1375 | 1313 | 6 | 0 |  +  →  -  | unreached-by-corpus | return points.slice(from - 1, from - 1 + count).join(''); |
| 1376 | 1313 | 7 | 0 |  -  →  +  | unreached-by-corpus | return points.slice(from - 1, from - 1 + count).join(''); |
| 1377 | 1313 | 7 | 1 |  -  →  +  | unreached-by-corpus | return points.slice(from - 1, from - 1 + count).join(''); |
| 1378 | 1316 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'"); |
| 1379 | 1316 | 6 | 1 |  +  →  -  | unreached-by-corpus | if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'"); |
| 1380 | 1316 | 7 | 0 |  -  →  +  | unreached-by-corpus | if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'"); |
| 1381 | 1316 | 14 | 0 |  >=  →  >  | unreached-by-corpus | if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'"); |
| 1382 | 1316 | 22 | 0 | '" + argv[pos - 1] + "' → +X | unreached-by-corpus | if (pos >= argv.length) fail("syntax error: missing argument after '" + argv[pos - 1] + "'"); |
| 1383 | 1318 | 0 | 0 | === → !== | unreached-by-corpus | if (token === ')') fail("syntax error: unexpected argument ')'"); |
| 1384 | 1318 | 22 | 0 | ')' → +X | unreached-by-corpus | if (token === ')') fail("syntax error: unexpected argument ')'"); |
| 1385 | 1318 | 22 | 1 | ')' → +X | unreached-by-corpus | if (token === ')') fail("syntax error: unexpected argument ')'"); |
| 1386 | 1319 | 0 | 0 | === → !== | unreached-by-corpus | if (token === 'length') return String(characterCount(take(), mode)); |
| 1387 | 1319 | 22 | 0 | 'length' → +X | unreached-by-corpus | if (token === 'length') return String(characterCount(take(), mode)); |
| 1388 | 1320 | 0 | 0 | === → !== | unreached-by-corpus | if (token === 'index') { |
| 1389 | 1320 | 22 | 0 | 'index' → +X | unreached-by-corpus | if (token === 'index') { |
| 1390 | 1324 | 0 | 0 | === → !== | unreached-by-corpus | if (token === 'substr') { |
| 1391 | 1324 | 22 | 0 | 'substr' → +X | unreached-by-corpus | if (token === 'substr') { |
| 1392 | 1329 | 0 | 0 | === → !== | unreached-by-corpus | if (token === 'match') { |
| 1393 | 1329 | 22 | 0 | 'match' → +X | unreached-by-corpus | if (token === 'match') { |
| 1394 | 1333 | 1 | 0 | !== → === | unreached-by-corpus | if (token !== '(') return token; |
| 1395 | 1333 | 22 | 0 | '(' → +X | unreached-by-corpus | if (token !== '(') return token; |
| 1396 | 1335 | 1 | 0 | !== → === | unreached-by-corpus | if (argv[pos] !== ')') fail("syntax error: expecting ')' after '" + argv[pos - 1] + "'"); |
| 1397 | 1335 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (argv[pos] !== ')') fail("syntax error: expecting ')' after '" + argv[pos - 1] + "'"); |
| 1398 | 1335 | 6 | 1 |  +  →  -  | unreached-by-corpus | if (argv[pos] !== ')') fail("syntax error: expecting ')' after '" + argv[pos - 1] + "'"); |
| 1399 | 1335 | 7 | 0 |  -  →  +  | unreached-by-corpus | if (argv[pos] !== ')') fail("syntax error: expecting ')' after '" + argv[pos - 1] + "'"); |
| 1400 | 1335 | 22 | 0 | ')' → +X | unreached-by-corpus | if (argv[pos] !== ')') fail("syntax error: expecting ')' after '" + argv[pos - 1] + "'"); |
| 1401 | 1335 | 22 | 1 | ')' → +X | unreached-by-corpus | if (argv[pos] !== ')') fail("syntax error: expecting ')' after '" + argv[pos - 1] + "'"); |
| 1402 | 1335 | 22 | 2 | '" + argv[pos - 1] + "' → +X | unreached-by-corpus | if (argv[pos] !== ')') fail("syntax error: expecting ')' after '" + argv[pos - 1] + "'"); |
| 1403 | 1341 | 0 | 0 | === → !== | unreached-by-corpus | while (argv[pos] === ':') { |
| 1404 | 1341 | 22 | 0 | ':' → +X | unreached-by-corpus | while (argv[pos] === ':') { |
| 1405 | 1349 | 0 | 0 | === → !== | unreached-by-corpus | while (argv[pos] === '*' \|\| argv[pos] === '/' \|\| argv[pos] === '%') { |
| 1406 | 1349 | 0 | 1 | === → !== | unreached-by-corpus | while (argv[pos] === '*' \|\| argv[pos] === '/' \|\| argv[pos] === '%') { |
| 1407 | 1349 | 0 | 2 | === → !== | unreached-by-corpus | while (argv[pos] === '*' \|\| argv[pos] === '/' \|\| argv[pos] === '%') { |
| 1408 | 1349 | 5 | 0 | \|\| → && | unreached-by-corpus | while (argv[pos] === '*' \|\| argv[pos] === '/' \|\| argv[pos] === '%') { |
| 1409 | 1349 | 5 | 1 | \|\| → && | unreached-by-corpus | while (argv[pos] === '*' \|\| argv[pos] === '/' \|\| argv[pos] === '%') { |
| 1410 | 1349 | 22 | 0 | '*' → +X | unreached-by-corpus | while (argv[pos] === '*' \|\| argv[pos] === '/' \|\| argv[pos] === '%') { |
| 1411 | 1349 | 22 | 1 | '/' → +X | unreached-by-corpus | while (argv[pos] === '*' \|\| argv[pos] === '/' \|\| argv[pos] === '%') { |
| 1412 | 1349 | 22 | 2 | '%' → +X | unreached-by-corpus | while (argv[pos] === '*' \|\| argv[pos] === '/' \|\| argv[pos] === '%') { |
| 1413 | 1357 | 0 | 0 | === → !== | unreached-by-corpus | while (argv[pos] === '+' \|\| argv[pos] === '-') { |
| 1414 | 1357 | 0 | 1 | === → !== | unreached-by-corpus | while (argv[pos] === '+' \|\| argv[pos] === '-') { |
| 1415 | 1357 | 5 | 0 | \|\| → && | unreached-by-corpus | while (argv[pos] === '+' \|\| argv[pos] === '-') { |
| 1416 | 1357 | 22 | 0 | '+' → +X | unreached-by-corpus | while (argv[pos] === '+' \|\| argv[pos] === '-') { |
| 1417 | 1357 | 22 | 1 | '-' → +X | unreached-by-corpus | while (argv[pos] === '+' \|\| argv[pos] === '-') { |
| 1418 | 1365 | 22 | 0 | '=' → +X | unreached-by-corpus | while (['=', '!=', '<', '>', '<=', '>='].includes(argv[pos])) { |
| 1419 | 1365 | 22 | 1 | '!=' → +X | unreached-by-corpus | while (['=', '!=', '<', '>', '<=', '>='].includes(argv[pos])) { |
| 1420 | 1365 | 22 | 2 | '<' → +X | unreached-by-corpus | while (['=', '!=', '<', '>', '<=', '>='].includes(argv[pos])) { |
| 1421 | 1365 | 22 | 3 | '>' → +X | unreached-by-corpus | while (['=', '!=', '<', '>', '<=', '>='].includes(argv[pos])) { |
| 1422 | 1365 | 22 | 4 | '<=' → +X | unreached-by-corpus | while (['=', '!=', '<', '>', '<=', '>='].includes(argv[pos])) { |
| 1423 | 1365 | 22 | 5 | '>=' → +X | unreached-by-corpus | while (['=', '!=', '<', '>', '<=', '>='].includes(argv[pos])) { |
| 1424 | 1373 | 0 | 0 | === → !== | unreached-by-corpus | while (argv[pos] === '&') { |
| 1425 | 1373 | 22 | 0 | '&' → +X | unreached-by-corpus | while (argv[pos] === '&') { |
| 1426 | 1376 | 4 | 0 | && → \|\| | unreached-by-corpus | value = truthy(value) && truthy(right) ? value : '0'; |
| 1427 | 1376 | 22 | 0 | '0' → +X | unreached-by-corpus | value = truthy(value) && truthy(right) ? value : '0'; |
| 1428 | 1382 | 0 | 0 | === → !== | unreached-by-corpus | while (argv[pos] === '\|') { |
| 1429 | 1382 | 22 | 0 | '\|' → +X | unreached-by-corpus | while (argv[pos] === '\|') { |
| 1430 | 1385 | 22 | 0 | '0' → +X | unreached-by-corpus | value = truthy(value) ? value : truthy(right) ? right : '0'; |
| 1431 | 1391 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (pos < argv.length) fail("syntax error: unexpected argument '" + argv[pos] + "'"); |
| 1432 | 1391 | 6 | 1 |  +  →  -  | unreached-by-corpus | if (pos < argv.length) fail("syntax error: unexpected argument '" + argv[pos] + "'"); |
| 1433 | 1391 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (pos < argv.length) fail("syntax error: unexpected argument '" + argv[pos] + "'"); |
| 1434 | 1391 | 22 | 0 | '" + argv[pos] + "' → +X | unreached-by-corpus | if (pos < argv.length) fail("syntax error: unexpected argument '" + argv[pos] + "'"); |
| 1435 | 1392 | 6 | 0 |  +  →  -  | unreached-by-corpus | return { code: truthy(value) ? 0 : 1, out: value + '\n', err: '' }; |
| 1436 | 1392 | 22 | 0 | '\n' → +X | unreached-by-corpus | return { code: truthy(value) ? 0 : 1, out: value + '\n', err: '' }; |
| 1437 | 1394 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (error instanceof ExprFailure) return { code: 2, out: '', err: 'expr: ' + error.message + '\n' }; |
| 1438 | 1394 | 6 | 1 |  +  →  -  | unreached-by-corpus | if (error instanceof ExprFailure) return { code: 2, out: '', err: 'expr: ' + error.message + '\n' }; |
| 1441 | 1403 | 0 | 0 | === → !== | unreached-by-corpus | if (trimmed === '' && name.startsWith('/')) return '/'; |
| 1442 | 1403 | 4 | 0 | && → \|\| | unreached-by-corpus | if (trimmed === '' && name.startsWith('/')) return '/'; |
| 1445 | 1404 | 6 | 0 |  +  →  -  | unreached-by-corpus | return trimmed.slice(trimmed.lastIndexOf('/') + 1); |
| 1446 | 1404 | 22 | 0 | '/' → +X | unreached-by-corpus | return trimmed.slice(trimmed.lastIndexOf('/') + 1); |
| 1447 | 1408 | 1 | 0 | !== → === | unreached-by-corpus | return suffix && base !== suffix && base.endsWith(suffix) ? base.slice(0, -suffix.length) : base; |
| 1448 | 1408 | 4 | 0 | && → \|\| | unreached-by-corpus | return suffix && base !== suffix && base.endsWith(suffix) ? base.slice(0, -suffix.length) : base; |
| 1449 | 1408 | 4 | 1 | && → \|\| | unreached-by-corpus | return suffix && base !== suffix && base.endsWith(suffix) ? base.slice(0, -suffix.length) : base; |
| 1450 | 1413 | 0 | 0 | === → !== | unreached-by-corpus | if (trimmed === '') return name.startsWith('/') ? '/' : '.'; |
| 1454 | 1414 | 22 | 0 | '/' → +X | unreached-by-corpus | const slash = trimmed.lastIndexOf('/'); |
| 1455 | 1415 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (slash < 0) return '.'; |
| 1456 | 1415 | 22 | 0 | '.' → +X | unreached-by-corpus | if (slash < 0) return '.'; |
| 1457 | 1417 | 0 | 0 | === → !== | unreached-by-corpus | return head === '' ? '/' : head; |
| 1459 | 1422 | 22 | 0 | '/' → +X | unreached-by-corpus | for (const segment of path.split('/')) { |
| 1460 | 1423 | 0 | 0 | === → !== | unreached-by-corpus | if (!segment \|\| segment === '.') continue; |
| 1461 | 1423 | 5 | 0 | \|\| → && | unreached-by-corpus | if (!segment \|\| segment === '.') continue; |
| 1462 | 1423 | 22 | 0 | '.' → +X | unreached-by-corpus | if (!segment \|\| segment === '.') continue; |
| 1463 | 1424 | 0 | 0 | === → !== | unreached-by-corpus | if (segment === '..') parts.pop(); |
| 1464 | 1424 | 22 | 0 | '..' → +X | unreached-by-corpus | if (segment === '..') parts.pop(); |
| 1465 | 1427 | 6 | 0 |  +  →  -  | unreached-by-corpus | return '/' + parts.join('/'); |
| 1466 | 1427 | 22 | 0 | '/' → +X | unreached-by-corpus | return '/' + parts.join('/'); |
| 1467 | 1427 | 22 | 1 | '/' → +X | unreached-by-corpus | return '/' + parts.join('/'); |
| 1468 | 1432 | 11 | 0 |  <  →  <=  | unreached-by-corpus | for (let i = 0; i < text.length; i++) { |
| 1469 | 1433 | 0 | 0 | === → !== | unreached-by-corpus | if (text[i + 1] === '-' && i + 2 < text.length) { |
| 1470 | 1433 | 4 | 0 | && → \|\| | unreached-by-corpus | if (text[i + 1] === '-' && i + 2 < text.length) { |
| 1471 | 1433 | 6 | 0 |  +  →  -  | unreached-by-corpus | if (text[i + 1] === '-' && i + 2 < text.length) { |
| 1472 | 1433 | 6 | 1 |  +  →  -  | unreached-by-corpus | if (text[i + 1] === '-' && i + 2 < text.length) { |
| 1473 | 1433 | 11 | 0 |  <  →  <=  | unreached-by-corpus | if (text[i + 1] === '-' && i + 2 < text.length) { |
| 1474 | 1433 | 22 | 0 | '-' → +X | unreached-by-corpus | if (text[i + 1] === '-' && i + 2 < text.length) { |
| 1475 | 1434 | 6 | 0 |  +  →  -  | unreached-by-corpus | for (let c = text.charCodeAt(i); c <= text.charCodeAt(i + 2); c++) chars += String.fromCharCode(c); |
| 1476 | 1434 | 12 | 0 |  <=  →  <  | unreached-by-corpus | for (let c = text.charCodeAt(i); c <= text.charCodeAt(i + 2); c++) chars += String.fromCharCode(c); |
| 1477 | 1441 | 22 | 0 | 'allexport' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1478 | 1441 | 22 | 1 | 'braceexpand' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1479 | 1441 | 22 | 2 | 'emacs' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1480 | 1441 | 22 | 3 | 'errexit' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1481 | 1441 | 22 | 4 | 'errtrace' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1482 | 1441 | 22 | 5 | 'functrace' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1483 | 1441 | 22 | 6 | 'hashall' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1484 | 1441 | 22 | 7 | 'histexpand' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1485 | 1441 | 22 | 8 | 'history' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1486 | 1441 | 22 | 9 | 'ignoreeof' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1487 | 1441 | 22 | 10 | 'interactive-comments' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1488 | 1441 | 22 | 11 | 'keyword' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1489 | 1441 | 22 | 12 | 'monitor' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1490 | 1441 | 22 | 13 | 'noclobber' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1491 | 1441 | 22 | 14 | 'noexec' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1492 | 1441 | 22 | 15 | 'noglob' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1493 | 1441 | 22 | 16 | 'nolog' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1494 | 1441 | 22 | 17 | 'notify' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1495 | 1441 | 22 | 18 | 'nounset' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1496 | 1441 | 22 | 19 | 'onecmd' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1497 | 1441 | 22 | 20 | 'physical' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1498 | 1441 | 22 | 21 | 'pipefail' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1499 | 1441 | 22 | 22 | 'posix' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1500 | 1441 | 22 | 23 | 'privileged' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1501 | 1441 | 22 | 24 | 'verbose' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1502 | 1441 | 22 | 25 | 'vi' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1503 | 1441 | 22 | 26 | 'xtrace' → +X | reached-output-unchanged | const BASH_OPTION_NAMES = ['allexport', 'braceexpand', 'emacs', 'errexit', 'errtrace', 'functrace',  |
| 1504 | 1445 | 22 | 0 | ', to match the opening `[' → +X | reached-output-unchanged | "[": "[: [ arg... ]\n    Evaluate conditional expression.\n    \n    This is a synonym for the \"tes |
| 1505 | 1446 | 22 | 0 | ' prints the list of aliases in the reusable\n    form `alias NAME=VALUE' → +X | reached-output-unchanged | "alias": "alias: alias [-p] [name[=value] ... ]\n    Define or display aliases.\n    \n    Without a |
| 1506 | 1447 | 22 | 0 | '.  If JOB_SPEC is not present, the shell' → +X | reached-output-unchanged | "bg": "bg: bg [job_spec ...]\n    Move jobs to the background.\n    \n    Place the jobs identified  |
| 1507 | 1448 | 22 | 0 | '\"\\C-x\\C-r\": re-read-init-file' → +X | reached-output-unchanged | "bind": "bind: bind [-lpsvPSVX] [-m keymap] [-f filename] [-q name] [-u name] [-r keyseq] [-x keyseq |
| 1508 | 1452 | 22 | 0 | ' is set,\n    the word is assumed to be  a variable name.  If that variable has a value,\n    its value is used for DIR.\n    \n    Options:\n      -L\tforce symbolic links to be followed: resolve symbolic\n    \t\tlinks in DIR after processing instances of `..' → +X | reached-output-unchanged | "cd": "cd: cd [-L\|[-P [-e]]] [-@] [dir]\n    Change the shell working directory.\n    \n    Change t |
| 1509 | 1452 | 22 | 1 | '\n      -e\tif the -P option is supplied, and the current working\n    \t\tdirectory cannot be determined successfully, exit with\n    \t\ta non-zero status\n      -@\ton systems that support it, present a file with extended\n    \t\tattributes as a directory containing the file attributes\n    \n    The default is to follow symbolic links, as if `-L' → +X | reached-output-unchanged | "cd": "cd: cd [-L\|[-P [-e]]] [-@] [dir]\n    Change the shell working directory.\n    \n    Change t |
| 1510 | 1456 | 22 | 0 | ' instead of `-o' → +X | reached-output-unchanged | "compopt": "compopt: compopt [-o\|+o option] [-DEI] [name ...]\n    Modify or display completion opti |
| 1511 | 1458 | 22 | 0 | ' attribute\n      -l\tto convert the value of each NAME to lower case on assignment\n      -n\tmake NAME a reference to the variable named by its value\n      -r\tto make NAMEs readonly\n      -t\tto make NAMEs have the `trace' → +X | reached-output-unchanged | "declare": "declare: declare [-aAfFgiIlnrtux] [name[=value] ...] or declare -p [-aAfFilnrtux] [name  |
| 1512 | 1458 | 22 | 1 | ' instead of `-' → +X | reached-output-unchanged | "declare": "declare: declare [-aAfFgiIlnrtux] [name[=value] ...] or declare -p [-aAfFilnrtux] [name  |
| 1513 | 1458 | 22 | 2 | ' command) performed when the variable is assigned a value.\n    \n    When used in a function, `declare' → +X | reached-output-unchanged | "declare": "declare: declare [-aAfFgiIlnrtux] [name[=value] ...] or declare -p [-aAfFilnrtux] [name  |
| 1514 | 1458 | 22 | 3 | '\n    command.  The `-g' → +X | reached-output-unchanged | "declare": "declare: declare [-aAfFgiIlnrtux] [name[=value] ...] or declare -p [-aAfFilnrtux] [name  |
| 1515 | 1459 | 22 | 0 | ' command; you can get\n    back up through the list with the `popd' → +X | reached-output-unchanged | "dirs": "dirs: dirs [-clpv] [+N] [-N]\n    Display directory stack.\n    \n    Display the list of c |
| 1516 | 1460 | 18 | 0 |  \|  →  &  | reached-output-unchanged | "disown": "disown: disown [-h] [-ar] [jobspec ... \| pid ...]\n    Remove jobs from current shell.\n  |
| 1517 | 1462 | 22 | 0 | ' builtins\n    \n    Options controlling dynamic loading:\n      -f\tLoad builtin NAME from shared object FILENAME\n      -d\tRemove a builtin loaded with -f\n    \n    Without options, each NAME is enabled.\n    \n    On systems with dynamic loading, the shell variable BASH_LOADABLES_PATH\n    defines a search path for the directory containing FILENAMEs that do\n    not contain a slash. It may include \".\" to force a search of the current\n    directory.\n    \n    To use the `test' → +X | reached-output-unchanged | "enable": "enable: enable [-a] [-dnps] [-f filename] [name ...]\n    Enable and disable shell builti |
| 1518 | 1468 | 22 | 0 | ' format, COMMAND is\n    re-executed after the substitution OLD=NEW is performed.\n    \n    A useful alias to use with this is r=' → +X | reached-output-unchanged | "fc": "fc: fc [-e ename] [-lnr] [first] [last] or fc -s [pat=rep] [command]\n    Display or execute  |
| 1519 | 1468 | 22 | 1 | ', so that typing `r cc' → +X | reached-output-unchanged | "fc": "fc: fc [-e ename] [-lnr] [first] [last] or fc -s [pat=rep] [command]\n    Display or execute  |
| 1520 | 1468 | 22 | 2 | ' and typing `r' → +X | reached-output-unchanged | "fc": "fc: fc [-e ename] [-lnr] [first] [last] or fc -s [pat=rep] [command]\n    Display or execute  |
| 1521 | 1470 | 22 | 0 | ':' → +X | reached-output-unchanged | "getopts": "getopts: getopts optstring name [arg ...]\n    Parse option arguments.\n    \n    Getopt |
| 1522 | 1470 | 22 | 1 | '?' → +X | reached-output-unchanged | "getopts": "getopts: getopts optstring name [arg ...]\n    Parse option arguments.\n    \n    Getopt |
| 1523 | 1470 | 22 | 2 | '?' → +X | reached-output-unchanged | "getopts": "getopts: getopts optstring name [arg ...]\n    Parse option arguments.\n    \n    Getopt |
| 1524 | 1475 | 18 | 0 |  \|  →  &  | reached-output-unchanged | "kill": "kill: kill [-s sigspec \| -n signum \| -sigspec] pid \| jobspec ... or kill -l [sigspec]\n     |
| 1525 | 1475 | 18 | 1 |  \|  →  &  | reached-output-unchanged | "kill": "kill: kill [-s sigspec \| -n signum \| -sigspec] pid \| jobspec ... or kill -l [sigspec]\n     |
| 1526 | 1475 | 18 | 2 |  \|  →  &  | reached-output-unchanged | "kill": "kill: kill [-s sigspec \| -n signum \| -sigspec] pid \| jobspec ... or kill -l [sigspec]\n     |
| 1527 | 1476 | 4 | 0 | && → \|\| | reached-output-unchanged | "let": "let: let arg [arg ...]\n    Evaluate arithmetic expressions.\n    \n    Evaluate each ARG as |
| 1528 | 1476 | 5 | 0 | \|\| → && | reached-output-unchanged | "let": "let: let arg [arg ...]\n    Evaluate arithmetic expressions.\n    \n    Evaluate each ARG as |
| 1529 | 1480 | 18 | 0 |  \|  →  &  | reached-output-unchanged | "popd": "popd: popd [-n] [+N \| -N]\n    Remove directories from stack.\n    \n    Removes entries fr |
| 1530 | 1480 | 22 | 0 | ', starting with zero.  For example: `popd +0' → +X | reached-output-unchanged | "popd": "popd: popd [-n] [+N \| -N]\n    Remove directories from stack.\n    \n    Removes entries fr |
| 1531 | 1480 | 22 | 1 | ' the second.\n    \n      -N\tRemoves the Nth entry counting from the right of the list\n    \t\tshown by `dirs' → +X | reached-output-unchanged | "popd": "popd: popd [-n] [+N \| -N]\n    Remove directories from stack.\n    \n    Removes entries fr |
| 1532 | 1480 | 22 | 2 | '\n    \t\tremoves the last directory, `popd -1' → +X | reached-output-unchanged | "popd": "popd: popd [-n] [+N \| -N]\n    Remove directories from stack.\n    \n    Removes entries fr |
| 1533 | 1482 | 18 | 0 |  \|  →  &  | reached-output-unchanged | "pushd": "pushd: pushd [-n] [+N \| -N \| dir]\n    Add directories to stack.\n    \n    Adds a directo |
| 1534 | 1482 | 18 | 1 |  \|  →  &  | reached-output-unchanged | "pushd": "pushd: pushd [-n] [+N \| -N \| dir]\n    Add directories to stack.\n    \n    Adds a directo |
| 1535 | 1482 | 22 | 0 | ', starting with\n    \t\tzero) is at the top.\n    \n      -N\tRotates the stack so that the Nth directory (counting\n    \t\tfrom the right of the list shown by `dirs' → +X | reached-output-unchanged | "pushd": "pushd: pushd [-n] [+N \| -N \| dir]\n    Add directories to stack.\n    \n    Adds a directo |
| 1536 | 1483 | 22 | 0 | ' behaves as if `-L' → +X | reached-output-unchanged | "pwd": "pwd: pwd [-LP]\n    Print the name of the current working directory.\n    \n    Options:\n   |
| 1537 | 1484 | 22 | 0 | 's default completion\n      -i text\tuse TEXT as the initial text for Readline\n      -n nchars\treturn after reading NCHARS characters rather than waiting\n    \t\tfor a newline, but honor a delimiter if fewer than\n    \t\tNCHARS characters are read before the delimiter\n      -N nchars\treturn only after reading exactly NCHARS characters, unless\n    \t\tEOF is encountered or read times out, ignoring any\n    \t\tdelimiter\n      -p prompt\toutput the string PROMPT without a trailing newline before\n    \t\tattempting to read\n      -r\tdo not allow backslashes to escape any characters\n      -s\tdo not echo input coming from a terminal\n      -t timeout\ttime out and return failure if a complete line of\n    \t\tinput is not read within TIMEOUT seconds.  The value of the\n    \t\tTMOUT variable is the default timeout.  TIMEOUT may be a\n    \t\tfractional number.  If TIMEOUT is 0, read returns\n    \t\timmediately, without trying to read any data, returning\n    \t\tsuccess only if input is available on the specified\n    \t\tfile descriptor.  The exit status is greater than 128\n    \t\tif the timeout is exceeded\n      -u fd\tread from file descriptor FD instead of the standard input\n    \n    Exit Status:\n    The return code is zero, unless end-of-file is encountered, read times out\n    (in which case it' → +X | reached-output-unchanged | "read": "read: read [-Eers] [-a array] [-d delim] [-i text] [-n nchars] [-N nchars] [-p prompt] [-t  |
| 1538 | 1488 | 6 | 0 |  +  →  -  | reached-output-unchanged | "set": "set: set [-abefhkmnptuvxBCEHPT] [-o option-name] [--] [-] [arg ...]\n    Set or unset values |
| 1539 | 1488 | 7 | 0 |  -  →  +  | reached-output-unchanged | "set": "set: set [-abefhkmnptuvxBCEHPT] [-o option-name] [--] [-] [arg ...]\n    Set or unset values |
| 1540 | 1488 | 7 | 1 |  -  →  +  | reached-output-unchanged | "set": "set: set [-abefhkmnptuvxBCEHPT] [-o option-name] [--] [-] [arg ...]\n    Set or unset values |
| 1541 | 1493 | 3 | 0 |  !=  →  ==  | reached-output-unchanged | "test": "test: test [expr]\n    Evaluate conditional expression.\n    \n    Exits with a status of 0 |
| 1542 | 1493 | 11 | 0 |  <  →  <=  | reached-output-unchanged | "test": "test: test [expr]\n    Evaluate conditional expression.\n    \n    Exits with a status of 0 |
| 1543 | 1493 | 13 | 0 |  >  →  >=  | reached-output-unchanged | "test": "test: test [expr]\n    Evaluate conditional expression.\n    \n    Exits with a status of 0 |
| 1544 | 1495 | 22 | 0 | ', each specified signal is reset to its original\n    value.  If ACTION is the null string each SIGNAL_SPEC is ignored by the\n    shell and by the commands it invokes.\n    \n    If a SIGNAL_SPEC is EXIT (0) ACTION is executed on exit from the shell.\n    If a SIGNAL_SPEC is DEBUG, ACTION is executed before every simple command\n    and selected other commands. If a SIGNAL_SPEC is RETURN, ACTION is\n    executed each time a shell function or a script run by the . or source\n    builtins finishes executing.  A SIGNAL_SPEC of ERR means to execute ACTION\n    each time a command' → +X | reached-output-unchanged | "trap": "trap: trap [-Plp] [[action] signal_spec ...]\n    Trap signals and other events.\n    \n    |
| 1545 | 1497 | 22 | 0 | ' option is not also used\n      -f\tsuppress shell function lookup\n      -P\tforce a PATH search for each NAME, even if it is an alias,\n    \t\tbuiltin, or function, and returns the name of the disk file\n    \t\tthat would be executed\n      -p\treturns either the name of the disk file that would be executed,\n    \t\tor nothing if `type -t NAME' → +X | reached-output-unchanged | "type": "type: type [-afptP] name [name ...]\n    Display information about command type.\n    \n    |
| 1546 | 1497 | 22 | 1 | '\n      -t\toutput a single word which is one of `alias' → +X | reached-output-unchanged | "type": "type: type [-afptP] name [name ...]\n    Display information about command type.\n    \n    |
| 1547 | 1497 | 22 | 2 | ',\n    \t\t`function' → +X | reached-output-unchanged | "type": "type: type [-afptP] name [name ...]\n    Display information about command type.\n    \n    |
| 1548 | 1497 | 22 | 3 | ', `file' → +X | reached-output-unchanged | "type": "type: type [-afptP] name [name ...]\n    Display information about command type.\n    \n    |
| 1549 | 1498 | 22 | 0 | '.  See `help declare' → +X | reached-output-unchanged | "typeset": "typeset: typeset [-aAfFgiIlnrtux] name[=value] ... or typeset -p [-aAfFilnrtux] [name .. |
| 1550 | 1499 | 22 | 0 | ' resource limit\n      -H\tuse the `hard' → +X | reached-output-unchanged | "ulimit": "ulimit: ulimit [-SHabcdefiklmnpqrstuvxPRT] [limit]\n    Modify shell resource limits.\n   |
| 1551 | 1499 | 22 | 1 | 's data segment\n      -e\tthe maximum scheduling priority (`nice' → +X | reached-output-unchanged | "ulimit": "ulimit: ulimit [-SHabcdefiklmnpqrstuvxPRT] [limit]\n    Modify shell resource limits.\n   |
| 1552 | 1499 | 22 | 2 | ', `hard' → +X | reached-output-unchanged | "ulimit": "ulimit: ulimit [-SHabcdefiklmnpqrstuvxPRT] [limit]\n    Modify shell resource limits.\n   |
| 1553 | 1685 | 1 | 0 | !== → === | unreached-by-corpus | const text = format.replace(/\\(?:([0-7]{1,3})\|(.))/g, (match, octal, ch) => (octal !== undefined ?  |
| 1554 | 1687 | 0 | 0 | === → !== | unreached-by-corpus | if (spec === '%') return '%'; |
| 1555 | 1687 | 22 | 0 | '%' → +X | unreached-by-corpus | if (spec === '%') return '%'; |
| 1556 | 1687 | 22 | 1 | '%' → +X | unreached-by-corpus | if (spec === '%') return '%'; |
| 1557 | 1689 | 0 | 0 | === → !== | unreached-by-corpus | if (spec === 'q') return value === '' ? "''" : value.replace(/[^\w@%+=:,./-]/g, '\\$&'); |
| 1558 | 1689 | 0 | 1 | === → !== | unreached-by-corpus | if (spec === 'q') return value === '' ? "''" : value.replace(/[^\w@%+=:,./-]/g, '\\$&'); |
| 1559 | 1689 | 22 | 0 | 'q' → +X | unreached-by-corpus | if (spec === 'q') return value === '' ? "''" : value.replace(/[^\w@%+=:,./-]/g, '\\$&'); |
| 1560 | 1689 | 22 | 1 | ' ? "' → +X | unreached-by-corpus | if (spec === 'q') return value === '' ? "''" : value.replace(/[^\w@%+=:,./-]/g, '\\$&'); |
| 1562 | 1690 | 0 | 0 | === → !== | unreached-by-corpus | return spec === 'd' ? String(parseInt(value, 10) \|\| 0) : value; |
| 1563 | 1690 | 5 | 0 | \|\| → && | unreached-by-corpus | return spec === 'd' ? String(parseInt(value, 10) \|\| 0) : value; |
| 1564 | 1690 | 22 | 0 | 'd' → +X | unreached-by-corpus | return spec === 'd' ? String(parseInt(value, 10) \|\| 0) : value; |
| 1565 | 1697 | 13 | 0 |  >  →  >=  | unreached-by-corpus | used = index > before; |
| 1566 | 1698 | 4 | 0 | && → \|\| | unreached-by-corpus | } while (used && index < args.length); |
| 1567 | 1698 | 11 | 0 |  <  →  <=  | unreached-by-corpus | } while (used && index < args.length); |

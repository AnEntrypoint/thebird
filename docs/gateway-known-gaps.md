# Known gaps: thebird gateway and shell witnesses

## Queue item 6: the nine surviving parser and splitter mutants (not recoverable)

The queue asks for checks for "the nine surviving parser and splitter mutants (scripts/reds.json)". They could not be named, so no check was added for them.

What was searched, and what each holds:

- scripts/reds.json: 34 parser and splitter entries (shell-split-0..13, shell-parse-0..19). All 34 are caught on the current tree (window thebird-reds-parser), so none is a surviving red in that file.
- docs/shell-parse-survivors.md and the first sweep's record (1,150 survivors, of which 538 are reached-but-unchanged and 612 unreached by the corpus), and the pruned re-sweep (447 survivors, 284 reached-unchanged). Ids and causes are listed; none is marked as one of nine.
- The ledger's 96 still-surviving reached mutants (by rule: 58 string literals, 11 arithmetic, 9 other comparisons, 8 logical, 4 equalities, 6 loop bounds). It is a count by rule, not a set of nine.
- Scratch survivor-sweep records under the thebird tmp that refer to web/shell-core.js (lines 806 to 4311, with MISSED and TIMEOUT lines). That file is no longer in the tree, so those line numbers do not map to the current parser or splitter.

Cause: the list of nine was not written down with its ids in the repo or in the scratch records that survive, so there is no id to check against. The mutation logs that would hold the ids are not under thebird's tmp.

Closure: item 6's other rows are witnessed on the current tree: the removal grep rule holds (git grep -i for the removed runtime's name, excluding the ledger's historical records, is empty); job-table 15 of 15, loops 3 of 3 and nested 4 of 4 pass (the gate windows ending in rows3 and rows2 of the item 6 stretch, ledger entry for queue item 6). The nine survivors are recorded here by this gap, not by name.

To reopen: give the nine ids (or the mutation log that holds them). Each id maps to a scripts/reds.json entry with a command, and the entry runs through the gate.

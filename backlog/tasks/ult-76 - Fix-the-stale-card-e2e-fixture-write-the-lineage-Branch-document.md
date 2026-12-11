---
id: ULT-76
title: 'Fix the stale-card e2e fixture: write the lineage Branch document'
status: Done
assignee: []
created_date: '2026-12-09T03:03:55Z'
updated_date: '2026-12-09T03:10:20Z'
labels: []
milestone: m-1
dependencies: []
type: bug
ordinal: 91000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words in conversation #45452: "create a task for this, add the details that you found and important on the files, specify that this is only for the end to end test."

Found by branch #74755 while investigating the failing end-to-end tests. The work is **only** in the end-to-end test fixture: no product code changes.

## Problem

Five tests in `extensions/workspaces/test/e2e/workspaces-integration.test.ts` fail with `Error: Timed out` from `test/until.ts:11` after about 31 seconds. They are the stale-card tests: "places a user input to a branch with an open stale card…", "places a agent_message to a branch with an open stale card…", "concludes a branch with an open stale card through the Conclude action", "concludes a branch on a Yes to its stale card…", and "lands a branch with an open stale card…". They have been red since `dfdee71d2` (ULT-64.2) landed on Dec 8 at 01:39.

## Cause

The fixture makes a branch-shaped conversation without the document that now marks a branch.

1. `extensions/watchdog/quiet.ts:279` records `branch: !!(await tx.doc(Branch, id)).branch` in the quiet watch.
2. `quiet.ts:316` returns the task terminal when that flag is false, so the sleep that leads to `phase: 'stale'` at `:320` never runs and no card is written. The test then waits for a card that cannot come.
3. The fixture `concluding()` at `workspaces-integration.test.ts:1254` creates the conversation through the workspaces action and writes only `Started.by` (line 1262). It writes no lineage `Branch` document.
4. A real branch always has it: the only writer is `startBranch` in `extensions/lineage/server.ts:842`, in the forking commit.

The predicate changed in `a475a5909` (ULT-64.2); the fixture last changed on Dec 2 in `afd60a09b`. The fixture carried the old assumption that `Started.by` marks a branch. `extensions/watchdog/README.md:20-22` states the current rule: the lineage `Branch` document marks a branch, not its starter record.

## Evidence

On a copy of the file, with a dump on failure: for the timed-out conversation, the quiet task is `terminal` with outcome `completed`, its receipt holds `{generation, task}` and no `card` key, `lineage.branch` is `{}`, and the root's Messages document is empty. The starter wake did run, so the task died exactly at `quiet.ts:316`.

Writing the document fixes it: `(await tx.doc(Branch, id)).branch = { from: ROOT_CONVERSATION_ID, at: 0, intent: 'test' }` in `concluding()` gives 5 of 5 in 0.9 to 1.5 seconds each and the whole file 131 of 131. The same write inside `staleCard()` only also gives 5 of 5.

## What to change, and what not to change

- `extensions/workspaces/test/e2e/workspaces-integration.test.ts`: write the `Branch` document in `concluding()`, next to the `Started.by` write, with a comment saying why. `at: 0` is a synthetic entry id; `extensions/watchdog/test/watchdog.test.ts` uses the same shape, and none of the five tests reads `at`.
- The same file: a short guard in `staleCard()` that asserts the conversation carries the `Branch` document before it waits, so a future predicate change fails at the fixture with a message instead of a 30-second timeout.
- Do not change `extensions/watchdog/quiet.ts`, `extensions/lineage/` or any product code. Returning the predicate to `starter !== undefined` would reopen what ULT-64.2 fixed: a branch with no starter must still get the card.

## Why it matters

These five are the only reason the Workspaces e2e set cannot join `lander.checks` in `/repo/src`, where only `vp check`, the deps script and the Pi marker script run today.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The fixture `concluding()` in `extensions/workspaces/test/e2e/workspaces-integration.test.ts` writes the lineage `Branch` document, so the five stale-card tests pass. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts -t "stale card"` passes 5 of 5.
- [x] #2 The whole file still passes. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` passes 131 of 131.
- [x] #3 No product code changes: only the e2e test file changes. Check: `git diff --name-only` names only `extensions/workspaces/test/e2e/workspaces-integration.test.ts`.
- [x] #4 A predicate change fails at the fixture, not as a timeout. Check: the guard in `staleCard()` names the missing `Branch` document when the conversation carries none.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation evidence, commit 47b5230f (only `extensions/workspaces/test/e2e/workspaces-integration.test.ts` changes).

- Criterion 1: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts -t "stale card"` before the fix: 5 failed, `Error: Timed out` at `test/until.ts:11`. After the fix: 5 passed, 0.9 to 1.2 s each.
- Criterion 2: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts`: 131 passed.
- Criterion 4 probe, reverted before the commit: set `(await tx.doc(Branch, id)).branch = undefined` in `concluding()` and run `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts -t "places a user input to a branch with an open stale card"`. It fails in 1.6 s with `AssertionError: the fixture conversation needs the lineage Branch document, or no stale card is written: expected undefined to be defined` at the guard in `staleCard()`, not as a timeout.
- `pnpm check`: pass, `Found no warnings, lint errors, or type errors in 1003 files`.
- No product code changes: `extensions/watchdog/quiet.ts` and `extensions/lineage/` are untouched.

The write in `concluding()` is `{ from: ROOT_CONVERSATION_ID, at: 0, intent: 'test' }`, the same shape `extensions/watchdog/test/watchdog.test.ts` uses.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `48fb37c8` on `ulti-agent-main` in `/repo/src` (merge of `47b5230` from #75133). Not pushed.

**What changed:** one test file, `extensions/workspaces/test/e2e/workspaces-integration.test.ts`, 12 lines.
- `concluding()` writes the lineage `Branch` document next to its `Started.by` write, with a comment saying why.
- `staleCard()` guards the wait: it names the missing `Branch` document instead of timing out when a future predicate change drops it.

No product code changed. `extensions/watchdog/quiet.ts` and `extensions/lineage/` are untouched, because ULT-64.2's rule stands: the lineage `Branch` document marks a branch, not its starter record.

**Evidence on the landed tree:**
- `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts`: 131 of 131 passed in 23.7 seconds, the five stale-card tests included. Before the change, from the same command, 5 failed at 31 seconds each.
- `git diff --name-only`: this task's ledger record and the e2e test file only.
- Criterion 4: the guard is in `staleCard()` and names the document.

**Divergence:** none.

**Follow-up, outside this task:** these five were the only reason the Workspaces e2e set stayed out of `lander.checks`. The first landing after I wired one check for `/repo/src` failed with exit 127 because the lander's own checkout had no `node_modules`; the branch ran the configured setup there, and the check then passed at the merged tip. The folder entry needs `isolates.worktree.setup` so a fresh lander checkout installs by itself.
<!-- SECTION:FINAL_SUMMARY:END -->

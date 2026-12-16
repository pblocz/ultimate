---
id: ULT-129
title: Show live output of a running script automation in the Automations panel
status: To refine
assignee: []
created_date: '2026-12-14T19:05:40Z'
updated_date: '2026-12-16T22:02:14Z'
labels: []
dependencies: []
ordinal: 161000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words in conversation #221342: "It seems that is also a bad precedent that the output of the script is only captured at the end. It should be captured, it should be basically stream live. Right now I can see there is actually no live output on the task itself."

Follow-up to ULT-128 (A server restart breaks a running script automation), which makes the command write its output straight to `output.log` during the run. This task adds the live view: the Automations panel reads the tail of `output.log` while a run is running and refreshes it, so a running run shows output before it ends. Split from ULT-128 by user decision.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #263217

User decision (message 2592): while a script run is running, its run row in the Automations panel shows its Output open and live. The panel refreshes the tail of `output.log` about each second while the output view is open, and the output folds when the run ends. The user can fold it. The user chose this over an Output disclosure that stays folded until clicked (the approved look is mock option A).

Facts found in the code: ULT-128 makes the command write straight to `output.log`, but the run record gets `output` only at settle. The panel renders `run.output`, so a running script run shows no Output disclosure. A polled `output` action is the pattern for a read that runs while a surface shows it (docs/architecture/patterns.md, docs/extensions/actions.md). The processes card already shows live output through `AnsiOutput` and a caret, reading a polled `output` action each second.

Refinement in progress, #263217

User decision (message 2599): include the stopped/no-exit output fix in ULT-129. The task now also keeps the tail of `output.log` in a run's `output` when the run settles failed as `stopped` or with `the command ended without an exit code`, so the finished row shows it. Reason: the runner's stop and no-exit paths settle without calling `outcomeOf`, so they record no output today although the log stays on disk.

Criterion presentation accepted by the user in the playback (message 2598): one polled `output` action, marked polled; the tail bound stays last 2000 lines / 256 KiB; live and finished output use the process card's output block with ANSI colours and a live caret; only script runs have a log to read; the read stops while folded and when the run ends; a finished row shows its recorded output folded.

Refinement in progress, #263217

Refinement review findings resolved (draft fixes, not user decisions). The review was independent (refinement-review subagent, 2026-12-16) and reported 8 minor evidence/gap findings and 2 too-much findings; none required a user decision.

1. Criterion 3 claimed an unchanged base run with the new read: fixed. Criterion 3 now checks only the folded markup of a finished run and can run unchanged on base; the "no read when ended" assertion moved to criterion 2.
2. No criterion checked the polled action: fixed. Criterion 9 checks that `pollActions` holds the output action name and the server registers it.
3. Criterion 8 path-like run id: fixed. Criterion 8's test calls a path-like id such as `../x` too.
4. Criterion 2 could not drive fold/unfold with the static harness: fixed. Criterion 2 extends the web mock to record `enabled` and `every` and renders the open, folded and ended states.
5. Behaviors with no assertion: fixed. Criterion 1 adds the empty-log state; criterion 4 asserts ANSI escapes render as colours for live and finished output; criterion 2 asserts the Output is closed after a run ends unless toggled.
6. "Process card's output block" was not a shareable component: fixed. Choices and Approach name the core `AnsiOutput` renderer with a local caret; no shared component.
7. Output action behavior for non-running runs and missing logs: fixed in Choices. It returns the tail whatever the run state, empty text when the log is missing, and refuses only an automation or run the ledger does not hold.
8. Criterion 11 omitted the live-command no-exit path: fixed. Criterion 11 covers a live command whose shell ends without a code, a gone process at recovery, and an adopted process that disappears.
9. Criterion 10 phone screenshot had no approved mock: fixed. Added a 390 px mock of option A, and criterion 12 compares screenshots at desktop and 390 px to both approved mocks.
10. Choices bullet on reading only the end of the file: removed as internal mechanism; criterion 7 proves the bound.

Documentation check: no lasting decision beyond the extension behavior. `extensions/automations/README.md` is in the Files list and criterion 13 checks its UI and Commands sections. No architecture document changes.
<!-- SECTION:NOTES:END -->

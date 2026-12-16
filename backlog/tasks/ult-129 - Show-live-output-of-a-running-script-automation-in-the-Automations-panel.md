---
id: ULT-129
title: Show live output of a running script automation in the Automations panel
status: To refine
assignee: []
created_date: '2026-12-14T19:05:40Z'
updated_date: '2026-12-16T21:57:38Z'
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
<!-- SECTION:NOTES:END -->

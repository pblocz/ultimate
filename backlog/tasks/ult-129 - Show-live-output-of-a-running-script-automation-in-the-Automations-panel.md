---
id: ULT-129
title: Show live output of a running script automation in the Automations panel
status: Done
assignee: []
created_date: '2026-12-14T19:05:40Z'
updated_date: '2026-12-17T04:44:35Z'
labels: []
milestone: m-7
dependencies: []
ordinal: 161000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words in conversation #221342: "It seems that is also a bad precedent that the output of the script is only captured at the end. It should be captured, it should be basically stream live. Right now I can see there is actually no live output on the task itself."

Follow-up to ULT-128 (A server restart breaks a running script automation), which makes the command write its output straight to `output.log` during the run. This task adds the live view: the Automations panel reads the tail of `output.log` while a run is running and refreshes it, so a running run shows output before it ends. Split from ULT-128 by user decision.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 While a script run is running and its automation's runs are shown, the run row shows its Output open with the tail read from its log; with an empty log it shows no empty Output block. Check: one fast web test in extensions/automations/ renders the panel with an expanded automation whose script run is running; with an empty mocked read no Output block appears, and with lines the lines appear in an open Output block. The test with lines fails before the change, where a running run renders no Output.
- [x] #2 While the output block is open and its script run is running, the panel reads the tail about each second; folding stops the read, unfolding starts it again, and the end of the run stops it and folds the block unless the user toggled it. Check: one fast web test in extensions/automations/ extends the web mock to record enabled and every, and renders the states open and running, folded and running, and ended; it asserts enabled with a 1000 ms period while open and running, disabled while folded or ended, and the Output closed after the run ends.
- [x] #3 A finished script run still shows its recorded output folded. Check: a regression fast web test in extensions/automations/ renders a done script run with output; the text is in the markup inside a closed Output block. The test passes after the change and before it when it runs unchanged on the base revision.
- [x] #4 Live and finished output render ANSI colour codes as colours, not as raw escape text. Check: one fast web test in extensions/automations/ renders a running script run and a finished script run whose output contains \u001b[32mgreen\u001b[39m; the markup holds green and no raw escape code.
- [x] #5 A running conversation action's run shows no Output block and starts no live read. Check: one fast web test in extensions/automations/ renders a running conversation run; no Output block appears and no live read is enabled.
- [x] #6 The live read returns the current tail of output.log while the run is still running, and a later read returns lines added after it. Check: one fast test in extensions/automations/ stores a running script run and its log, calls the read with no exit file, then appends a line and calls it again; the second result includes the new line.
- [x] #7 The live read keeps the recorded output bound: the last 2000 lines or 256 KiB. Check: one fast test in extensions/automations/ uses a log of more than 2000 lines and one larger than 256 KiB; each read stays within the bound and keeps the last line.
- [x] #8 The live read refuses an automation or run the ledger does not hold, including a path-like run id such as ../x, and reads no other path. Check: one fast test in extensions/automations/ calls the live read with a missing automation, a run id not in its runs, and a path-like id; each call rejects.
- [x] #9 The live read is a polled action, so its one-second reads count as polls in the call trace. Check: one fast test in extensions/automations/ asserts the exported pollActions holds the output action name and the server registers that action.
- [x] #10 A run stopped by pause keeps the tail of its output.log in its record with outcome failed and reason stopped, for a command this server started and for one it adopted. Check: one fast test in extensions/automations/ covers a live command and an adopted run, gives each log output, pauses, and asserts the settled run holds that output, reason stopped and no exit code.
- [x] #11 A run that ends without an exit code settles failed with the reason the command ended without an exit code and the tail of its output.log in its record. Check: one fast test in extensions/automations/ covers a live command whose shell ends without a code, a gone process at recovery, and a running adopted process that disappears, with log output; each settled result holds the reason and the output.
- [x] #12 The look matches the approved mock: the running script run's Output is open below the run line, in the same terminal block, with ANSI colours and a pulsing caret; finished runs keep their Output folded. Check: screenshots of the built Automations panel at desktop width and at 390 px, next to ../assets/ULT-129/live-output.png and ../assets/ULT-129/live-output-phone.png.
- [x] #13 The README states the rules: the UI section says a running script run shows the live tail of output.log and stops when the output is folded or the run ends; the Commands section says a stopped run and a run without an exit code keep the tail of output.log in the record. Check: read extensions/automations/README.md; the sections state these rules and no line says a running script run has no output.
- [x] #14 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

A script automation writes its command's stdout and stderr straight to the run's `output.log` from the start (ULT-128). The Automations panel draws a run row from the run record, and the record gets `output` only when the run settles. A running script run therefore shows its state line and nothing else until it ends, so a 30-minute command gives no sign of progress in the panel.

Two settle paths also leave the record without output: a run stopped by `pause`, and a run that ends without an exit code. Their `output.log` stays on disk, but the finished row shows no Output.

**Why:** "It seems that is also a bad precedent that the output of the script is only captured at the end. It should be captured, it should be basically stream live. Right now I can see there is actually no live output on the task itself." Success: a running script automation shows its output in the Automations panel before it ends, and an ended failed run keeps the output it printed.

### Outcome

A running script run in the Automations panel shows the live tail of its `output.log` and folds when it ends. A run stopped by `pause` or ended without an exit code keeps the tail of its output in its record.

### Approach

The automations extension adds a polled `output` action that reads the tail of a run's `output.log` while the run is running. It keeps the bound of the recorded output: the last 2000 lines or 256 KiB. It refuses an automation or run that the ledger does not hold. `output` is a polled action, so the one-second reads count as polls in the call trace.

A running script run's row shows its Output open with the process card's look: the output passes through the core `AnsiOutput` renderer, and a pulsing caret marks the live end. While the block is open and the run is running, the panel reads the tail each second. Folding the block or the end of the run stops the read. When the run ends, the row shows its finished Output folded as today, through the same renderer.

The runner keeps output in the record for the failed endings too: a run stopped by `pause`, whether this server started it or adopted it, and a run that ends without an exit code settle with the tail of `output.log` in `output`. A run keeps its first end result. `delete` still removes the automation record and its runs.

Approved look: ![Automations panel with a running script run's output open](../assets/ULT-129/live-output.png) (desktop; option A on the left is the chosen look). At 390 px: ![Automations panel at phone width](../assets/ULT-129/live-output-phone.png).

### Scope

**Size:** one branch, `extensions/automations`.

**Non-goals:**
- Do not show live output in the automation's summary row or in transcript cards; the live view stays in the run row of the Automations panel.
- Do not add live output for other action kinds; a running conversation run shows no Output.
- Do not change the `automation` tool, the `AutomationsApi` service or the `processes` extension.
- Do not change how `delete` removes the record: it still removes the automation and its runs.
- Do not change the run row's state line, run counts or enable switch.

**Files:**
- `extensions/automations/`: the polled output read, the runner's settled output, the run row's live output, the README and the tests.

### Decisions

1. While a script run is running, its run row shows Output open and live; it folds when the run ends, and the user can fold it. [user] Chosen over a folded Output disclosure that opens on click.
2. The missing output on the stopped and no-exit paths belongs in this task, not in a follow-up task. [user]

### Choices I made

- The live and finished output use the core `AnsiOutput` renderer that the process card uses, and a local pulsing caret. No shared component is added. Finished script logs therefore render ANSI escape codes as colours instead of raw text, and both views match.
- The live read is one polled `output` action, marked as a polled action, so the one-second reads do not fill the call trace.
- The read returns the tail of whatever `output.log` holds, or empty text when the file is missing. It works for any run the ledger holds and refuses only an automation or run it does not hold.
- The read keeps the bound of the recorded output, the last 2000 lines or 256 KiB. A running run with an empty log shows no empty Output block until output arrives.
- Folding the output stops the read; unfolding starts it again. The read also stops when the run ends or the panel closes. A run that ends folds its Output unless the user already toggled it.
- The settle patch carries output only when the log has text, as the existing done path does. A run deleted with its automation is removed before settle, so `delete` keeps no output.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-17 in #263217 (message 2615).

Rejected: a folded Output disclosure that opens on click, because the user chose a running script run's Output open and live, folding at the run's end.
Rejected: a follow-up task for the stopped/no-exit output fix, because the user chose to include that fix in ULT-129.
Rejected: leaving the stopped/no-exit output gap out, because the user chose to include it in ULT-129.

Milestone set to m-7 v2 refactor, as proposed on the approval card.

Refinement review report shown with the approved draft (independent refinement-review subagent, 2026-12-16):
1. Criterion 3 claimed an unchanged base run that needed the new read action: fixed. Criterion 3 now checks only the folded markup of a finished run, so it can run unchanged on base. The no-read-when-ended assertion moved to criterion 2.
2. Nothing checked that the new read is marked as polled: fixed. Criterion 9 checks `pollActions` holds the output action name and the server registers it.
3. Criterion 8 spoke of a path-like run id but did not test one: fixed. Criterion 8 calls `../x` too.
4. Criterion 2 could not drive fold and unfold with the static web mock: fixed. Criterion 2 extends the mock to record `enabled` and `every`, and renders the open, folded and ended states.
5. Empty log, ANSI colours and folding at the end had no assertion: fixed. Criterion 1 adds the empty-log state, criterion 4 asserts ANSI codes render as colours for live and finished output, and criterion 2 asserts the Output closes after a run ends unless toggled.
6. "The process card's output block" named no shareable component: fixed. The draft names the core `AnsiOutput` renderer and a local caret. No shared component is added.
7. The read's result for a settled run or a missing log was open: fixed in Choices. It returns the tail whatever the run state, empty text when the log is missing, and refuses only an automation or run the ledger does not hold.
8. Criterion 11 omitted the live command that ends without an exit code: fixed. Criterion 11 covers that path, a gone process at recovery and an adopted process that disappears.
9. The 390 px screenshot had no approved mock: fixed. A phone mock of the chosen look is added, and criterion 12 compares screenshots at desktop and 390 px to both mocks.
10. A Choices bullet decided that the read loads only the end of the file: removed as an internal mechanism. Criterion 7 proves the output bound.

Documentation check: no lasting rule beyond the extension's own behavior. `extensions/automations/README.md` is in the Files list and criterion 13 checks its UI and Commands sections. No architecture document becomes false.

Approved mocks attached: `../assets/ULT-129/live-output.png` and `../assets/ULT-129/live-output-phone.png`.

## Implementation 2026-12-17

Commits `c46a60085` (live output, settled output tails, README) and `d63c69899` (full pollActions assertion), branch `ultimate/2d418b-269583`, base `639be44db`.

- Criterion 1: `extensions/automations/test/web/automations-panel.test.ts` > `shows the live tail of a running script run and hides an empty Output block`. Expands a running script automation; with an empty mocked read the markup has no Output summary, and with lines it has an open details block with the summary Output and the lines. Fails on base 639be44db (no Output rendered for a running run).
- Criterion 2: same file > `reads the live tail each second while open and running, and stops while folded or ended`. The SDK mock records `enabled` and `every` and the summary click drives fold and unfold. Open and running: enabled true, every 1000. Folded and running: enabled false and details closed; unfolding enables it again. Ended with the user toggle still open: enabled false and block stays open; fresh ended render: enabled false and details closed.
- Criterion 3: same file > `keeps a finished script run output inside a closed Output block`. Unchanged test passed on base 639be44db and passes after the change; asserts the output text is inside a closed details block with summary Output.
- Criterion 4: same file > `renders ANSI colour codes as colours in live and finished script output`. Running and finished script outputs with `\u001b[32mgreen\u001b[39m` render green with no raw `\u001b` in the markup. Fails on base (running showed no output; finished showed raw escape text). The built preview also showed green text in the terminal block.
- Criterion 5: same file > `shows no Output block and enables no live read for a running conversation run`. No Output block and no enabled output read. Passed on base as required for unchanged behavior.
- Criterion 6: `extensions/automations/test/output.test.ts` > `reads the current tail of a running log and sees lines added after it`. Stores a running script run with output.log, asserts empty text while missing or empty, reads `first line\n` with no exit file, appends `second line\n`, and asserts the second read is exactly both lines.
- Criterion 7: same file > `bounds the read to the last 2000 lines and 256 KiB and keeps the last line`. A 2001-line log without and with a trailing newline returns exactly the last 2000 lines (0002..2001) and keeps the newline; a log over 256 KiB returns exactly 262144 bytes ending `last line\n`.
- Criterion 8: same file > `refuses an automation or run the ledger does not hold, including a path-like run id`. Missing automation, missing id and run, and `../x` reject with the exact Unknown automation/Unknown run messages, including when a file exists at the traversal path.
- Criterion 9: same file > `marks the output read as polled and registers its server action`. Asserts exported `pollActions` equals `['list', 'kinds', 'output']` and `actions.output.ref` is the automations output action.
- Criterion 10: same file > `keeps the tail of output.log when pause stops a live command or an adopted one`. Pauses a live script command and an adopted running run, each with log output; each settles failed, reason stopped, output tail, no exit code.
- Criterion 11: same file > `keeps the tail of output.log when a command ends without an exit code`. Covers a live command whose shell ends without a code, a gone process at recovery, and a running adopted process that disappears, each with log output; each settles failed with reason `the command ended without an exit code`, the output tail and no exit code.
- Criterion 12: built Automations panel on a scratch preview of the branch at `http://127.0.0.1:4799`, dark theme. Desktop 1280x800 ![built desktop](../assets/ULT-129/live-output-built.png) and 390x844 ![built phone](../assets/ULT-129/live-output-built-phone.png), compared with the approved mocks `live-output.png` and `live-output-phone.png`: a running script run shows Output open below the run line in the terminal block with ANSI colours and a pulsing caret; finished runs show Output folded. No browser console errors. Fold and unfold in the running panel closed and reopened the block.
- Criterion 13: `extensions/automations/README.md` UI section now states that a running script run shows the live tail of output.log, refreshed about each second while open, stops when folded or ended, folds at the end unless toggled, finished output shows folded, and ANSI output renders as colours; Commands section states pause-stopped and no-exit runs keep the tail of output.log in the record (stopped with no exit code).
- Criterion 14: pending code review.

Drift: `trimLog` previously kept 2001 lines when a log had no trailing newline. Criterion 7 requires the last 2000 lines, so it now counts lines with the trailing newline excluded and keeps the last 2000, preserving a trailing newline.

Checks: `pnpm exec vp check --no-fmt extensions/automations` passed. `pnpm test --run extensions/automations/` passed 71 tests at final source. Base run of the new tests on 639be44db failed 8 of 20 (live Output, live read, ANSI web tests and server output action/settled output tests) while the criterion 3 and 5 regression tests passed.

Mutation: `pnpm test:mutation --mutate <changed ranges of 639be44db..c46a60085> --testFiles extensions/automations/test/output.test.ts,extensions/automations/test/web/automations-panel.test.ts,extensions/automations/test/runner.test.ts,extensions/automations/test/restart.test.ts,extensions/automations/test/live-command.test.ts` ran 117 mutants: 110 killed, 1 survived, 0 no coverage, 6 static ignored. The survived mutant is equivalent: `extensions/automations/runner.ts:248:20` ObjectLiteral replaces the stopped finish settle object with `{}`; applying that exact mutant by hand passed all 37 tests in output, live-command, runner and restart suites because stopCommand settles the same stopped record when the finish write leaves the run running. Ignored static mutants on changed lines: `refs.ts:49` extension and name strings are asserted by `actions.output.ref` in `marks the output read as polled and registers its server action`; `server.ts:115` pollActions ArrayDeclaration and the three literals are asserted by the full array equality in the same test.

Review, #273791, range 639be44db..d63c69899: APPROVED
- [P3] Caret after a trailing newline sits on its own line, extensions/automations/panel.tsx:154: no change: a log that ends in a newline puts the caret on the next line; the phone mock also shows it there, and criterion 12 does not require inline placement.
- [P3] 256 KiB cut can start in the middle of a multi-byte character, extensions/automations/runner.ts:103: no change: the previous code did the same; cutting at a line start would be a scope change.
- [P3] Mutation survivor at runner.ts:248 (settle({}) on the stopped finish path): no change: the author's equivalent-mutant proof is correct, because stopCommand settles the same record when the finish write leaves the run running; the reviewer agrees.
Decisions: none
Criterion 14: met by Review, #273791, range 639be44db..d63c69899: APPROVED.

Review follow-up, #273791, range d63c69899..46eca3cb0: APPROVED (whole range 639be44db..46eca3cb0)
- Formatting commit 46eca3cb0 after the lander pnpm check reported vp fmt issues; the reviewer confirms every hunk only rewraps or joins lines and no earlier P3 finding was touched. No new findings. Decisions: none.
Checks after 46eca3cb0: pnpm exec vp check --no-fmt extensions/automations passed, pnpm exec vp fmt --check on the four formatted files passed, pnpm test --run extensions/automations/ passed 71 tests.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T04:28:41Z

---

Landing audit #273894 checked d63c698: passed.
- Criterion 1: met. `extensions/automations/test/web/automations-panel.test.ts` has `shows the live tail of a running script run and hides an empty Output block`, which checks no Output summary with an empty read and an open details block with the lines. The notes record the base run failed this test.
- Criterion 2: met. `reads the live tail each second while open and running, and stops while folded or ended` asserts `enabled: true, every: 1000` while open and running, `enabled: false` while folded and after the end, enabled again after unfold, and the block closed after the end unless toggled.
- Criterion 3: met. `keeps a finished script run output inside a closed Output block` asserts the done run's output inside closed details. The notes record this test passed unchanged on base 639be44db and after the change.
- Criterion 4: met. `renders ANSI colour codes as colours in live and finished script output` covers a running and a finished run with `\u001b[32mgreen\u001b[39m` and asserts `green` with no `\u001b` in the markup. The notes record the base failure.
- Criterion 5: met. `shows no Output block and enables no live read for a running conversation run` asserts no Output summary, no live text and no enabled read. The notes record it passed on base.
- Criterion 6: met. `extensions/automations/test/output.test.ts` has `reads the current tail of a running log and sees lines added after it`, which reads with no exit file and finds the appended line in the second read.
- Criterion 7: met. `bounds the read to the last 2000 lines and 256 KiB and keeps the last line` covers a 2001-line log and a log over 256 KiB, asserts 2000 lines and exactly 262144 bytes with the last line kept.
- Criterion 8: met. `refuses an automation or run the ledger does not hold, including a path-like run id` rejects a missing automation, a missing run and `../x`, with a file at the traversal path that is never read.
- Criterion 9: met. `marks the output read as polled and registers its server action` asserts `pollActions` equals `['list', 'kinds', 'output']` and `actions.output.ref` is the automations output action. `server.ts` adds `output` to `pollActions`.
- Criterion 10: met. `keeps the tail of output.log when pause stops a live command or an adopted one` covers a live command and an adopted run, each settling failed with reason `stopped`, the output tail and no exit code.
- Criterion 11: met. `keeps the tail of output.log when a command ends without an exit code` covers a live shell that ends without a code, a process gone at recovery and an adopted process that disappears, each settling failed with `NO_EXIT`, the tail and no exit code.
- Criterion 12: met. The task notes link the built screenshots `../assets/ULT-129/live-output-built.png` and `live-output-built-phone.png`, both present in the ledger assets folder, and record the comparison with the approved mocks of the open Output block, ANSI colours and pulsing caret.
- Criterion 13: met. The README diff states the live-tail rule in the UI section and the kept-tail rule for stopped and exit-less runs in the Commands section. A search finds no line that says a running script run has no output.
- Criterion 14: met. `Review, #273791, range 639be44db..d63c69899: APPROVED` ends at the submitted tip. The three findings are P3, each with a `no change:` reason.

---

author: landing-audit
created: 2026-12-17T04:30:28Z

---

Landing audit #273894 checked 46eca3c: passed.
- Criterion 1: met. Audit #273894 checked commit d63c698. The commit since it only rewraps lines in `extensions/automations/test/web/automations-panel.test.ts` and changes no assertion, so the live-tail test and the recorded base failure still prove this.
- Criterion 2: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 only joins two lines in the SDK mock of the panel test and changes no assertion on `enabled`, `every` or the folded and ended states.
- Criterion 3: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 changes no line of the finished-run test, and the notes still record it passing unchanged on base 639be44db.
- Criterion 4: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 changes only the type cast line in the panel test mock and no ANSI assertion.
- Criterion 5: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 changes no line of the conversation-run test.
- Criterion 6: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 changes only `engine.ts` export wrapping and no `tail` logic that this test exercises.
- Criterion 7: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 only rewraps the `Array.from` call that builds the 2001-line log in this test; the same values and assertions remain.
- Criterion 8: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 changes no line of the refusal test and no id check in `engine.ts`.
- Criterion 9: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 changes no line of `server.ts` and no assertion on `pollActions`.
- Criterion 10: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 changes no line of this test and no settle code in `runner.ts`.
- Criterion 11: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 changes no line of this test and no settle code in `runner.ts`.
- Criterion 12: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 only joins the JSX attributes of `RunRow` in `panel.tsx` and adds no visual change. The notes still link the built screenshots `../assets/ULT-129/live-output-built.png` and `live-output-built-phone.png`.
- Criterion 13: met. Audit #273894 checked commit d63c698. Commit 46eca3cb0 changes no line of `extensions/automations/README.md`.
- Criterion 14: met. Review, #273791, range 639be44db..d63c69899: APPROVED, and Review follow-up, #273791, range d63c69899..46eca3cb0: APPROVED (whole range 639be44db..46eca3cb0). The reviewed range ends at the submitted tip. All findings are P3 with a `no change:` reason and none was touched.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as f4c31680c6780ba8c6e619f9e2ca8e6fa7cd2274 on ulti-agent-main (#24069), 4 commits.

The branch adds a polled `output` action that reads the tail of a run's `output.log` under the last 2000 lines and 256 KiB bound, shows that tail open and live in a running script run's row, and keeps the tail in the record when pause stops a run or a run ends without an exit code. The commit since the last pass only reformats four files with `vp fmt`. Fast tests cover the live view, the one-second read and its stop on fold or end, ANSI colours, the refused ids, and the settled tails. The task notes hold the built screenshots at desktop and phone width and the README states the new rules. A recorded code review with a follow-up covers the tip `46eca3cb0` with only P3 findings. The landing and its full checks remain.
<!-- SECTION:FINAL_SUMMARY:END -->

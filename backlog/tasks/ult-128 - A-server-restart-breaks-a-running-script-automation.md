---
id: ULT-128
title: A server restart breaks a running script automation
status: To refine
assignee: []
created_date: '2026-12-14T17:24:26Z'
updated_date: '2026-12-14T18:50:18Z'
labels: []
milestone: m-7
dependencies: []
type: bug
ordinal: 160000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user said that this is an issue with the automations extension and the script action.

Found on 2026-12-14 in conversation #216429, with the nightly mutation automation A5, run R7 (a 30-minute run). The Ultimate server restarted at 17:11 UTC while R7 ran.

1. The run record says `failed`, exit 128, "stopped when the server restarted". The command was not stopped: `timeout`, Stryker and its test runners still ran after the restart. The README says that a run still going when the server starts again is stopped.
2. The command's stdout and stderr go through a pipe to the server process that started it (`extensions/automations/runner.ts`). After the restart, nobody reads that pipe. The run's `output.log` got nothing more after the restart. When `timeout` stopped Stryker at 17:19, Stryker saved no results and the script's exit trap did not run. The probable cause is a write to the broken pipe; this is not proved.

The mutation script now writes its own log file in the state folder, so it does not depend on the pipe.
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
Refinement in progress, #221342

User decision: a script run that is still going when the server restarts does not stop. The command continues, the new server adopts the run, and the run records its real end. Reason: automations serve long-running work, and Hermes Agent has this precedent (a pid start-time check, an output log file and an exit file). This replaces the rule in `extensions/automations/README.md` and the approach of ULT-95.4 that a restart stops a running command.

Cause found: GNU `timeout` starts its command in a new process group, so `stopGroup` on the wrapper's pid stopped only the wrapper shell. `pause` and `delete` have the same defect. Two settle paths also wrote to the same run with `Object.assign`, so the run kept exit 128 from the old path beside the `failed` outcome and restart reason from `recover`. The output pipe to the server breaks when the server dies, so a later write can end the command.

Refinement in progress, #221342

User decision: live output in the Automations panel goes to a follow-up task. Durable output stays in this task: the command writes straight to `output.log`, so the output is on disk while the run goes and survives a server restart. The follow-up task is "Show live output of a running script automation in the Automations panel".

Refinement in progress, #221342

Refinement review findings and draft fixes (draft fixes, not user decisions):

1. Criterion 2, explicit `exit` and reopen twice: fixed. Approach now says the command's shell writes the exit code on every end, including a command that ends the shell with `exit`. Criterion 2 reopens the extension twice and asserts that nothing starts or stops the command. The plan adds an extra e2e integration check with a real server process and an `exit 5` command, because `fauxServer()` shares the OS process.
2. Criteria 2 and 4, exit written during recovery: fixed. Criterion 4 now reads `exit` again after the liveness check, and tests a gone pid and a pid with a different start time separately. Without an `exit` file, nothing is signalled and the reason is `the command ended without an exit code`.
3. Criterion 1, fake launcher: fixed. Criterion 1 uses a fake process launcher that receives `output.log` as stdout and stderr and asserts both streams reach the file before the child ends. The real file output is checked by the extra e2e integration check.
4. Criterion 5, late exit code: fixed. Criterion 5 settles `failed` with `stopped` and no exit code first, then settles `done` with exit code 4, and asserts that neither the outcome nor the absent code changes.
5. Criterion 6, tree stop: fixed. Criterion 6 uses a fake process table and clock, with a grandchild in group 12 and an unrelated group 20, and asserts groups 10, 11 and 12 are signalled, group 20 is not, and the stop returns after the target groups are gone.
6. Criterion 9, document reasons: fixed. Criterion 9 requires the README to state why: direct `output.log` writes do not depend on the old server, and adoption preserves long-running work.
7. Criteria 7 and 8, `delete` and the run record: fixed from `extensions/automations/engine.ts`, which removes the record before it stops the command. This keeps the current behavior, so no user decision is needed. Criterion 7 checks `failed` `stopped` after `pause` and process stop plus record removal after `delete`. Criterion 8 checks the same rules for a command this server started, as a regression test that passes on the base revision.
8. Approach too long: fixed. The draft removes the Hermes function name, the file-watch sequence and the `settleRun` mechanics. It keeps the precedent, direct `output.log` writes and the rule that the first end result stands.
<!-- SECTION:NOTES:END -->

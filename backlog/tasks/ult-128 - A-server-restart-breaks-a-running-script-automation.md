---
id: ULT-128
title: A server restart breaks a running script automation
status: Done
assignee: []
created_date: '2026-12-14T17:24:26Z'
updated_date: '2026-12-16T09:09:44Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A script command writes its stdout and stderr to the run's `output.log` while it runs, with no pipe to the server. Check: one fast test in `extensions/automations/` with a fake process launcher: the launcher receives the run's `output.log` as the child's stdout and stderr, and writes to both streams reach `output.log` before the child ends.
- [x] #2 A run still going when the server starts again stays `running`, a second open starts and stops nothing, and the next server records its real end. Check: one fast test in `extensions/automations/` over the extension open path with temporary files, a fake process and a fake clock: `recover` leaves a run with a matching live pid and no `exit` file `running`; a second open starts and stops nothing; when the command writes `exit` with `5` and its output, the run settles `done` with exit code 5 and that output.
- [x] #3 A run whose command wrote its `exit` file before the server started again keeps its exit code and output, and its command does not start again. Check: regression fast test in `extensions/automations/`: `recover` with an `exit` file holding `4` and an `output.log` returns `done` with exit code 4 and that output, and starts no command. The test passes after the change and before it when it runs unchanged on the base revision.
- [x] #4 A run whose process is gone when the server starts again records its real exit code if the command wrote `exit`, and otherwise records `failed` with the reason `the command ended without an exit code`; a gone pid or a different start time signals nothing. Check: one fast test in `extensions/automations/` with a fake process and a fake clock: for a gone pid and for a pid whose start time differs, `recover` settles `failed` with that reason and calls no stop; when `exit` appears after the liveness check, it settles `done` with that code.
- [x] #5 A run keeps its first end result; a second settle cannot overwrite it or add a stale exit code. Check: one fast test in `extensions/automations/` over `settleRun`: after a running run settles `failed` with `stopped` and no exit code, a second settle with `done` and exit code 4 changes neither the outcome nor adds an exit code.
- [x] #6 Stopping a command stops the command's process tree within the approved boundary (user decisions in messages 2393, 2402 and 2404): the command leader, every descendant in its session including a descendant in its own process group such as the command GNU `timeout` starts, and on Linux every descendant that inherits the run's ownership marker descriptor; it leaves unrelated groups alone. The marker lookup is Linux-only (/proc/<pid>/fd/3). On macOS stop uses pid start time, process groups, and parent-chain tracking only; a macOS descendant that loses its parent before a scan, even in the original session, is outside the guarantee. A descendant that starts a new session after its parent exits and closes inherited descriptors on Linux, a macOS descendant that loses its parent before a scan, and an unrelated session that reuses the session id between scans are outside this guarantee. Check: one fast test in `test/` with a fake process table and a fake clock: the wrapper leads group 10, `timeout` leads group 11 under it, a grandchild is in group 12, and an unrelated group 20 exists; the process-tree stop signals groups 10, 11 and 12, does not signal group 20, and returns after those groups are gone.
- [x] #7 `pause` stops the command of a run this server adopted and records the run `failed` with the reason `stopped`; `delete` stops the adopted command and removes the automation record. Check: one fast test in `extensions/automations/` with an adopted run: `pause` calls the recorded stop and the run settles `failed` with reason `stopped`; `delete` calls the recorded stop and the record is gone.
- [x] #8 A command this server started still stops on `pause` and `delete`; `pause` records `failed` with the reason `stopped` and `delete` removes the automation record. Check: regression fast test in `extensions/automations/` over a fake live group: the stop signals the group, the run records `failed` with reason `stopped` after `pause`, and the record is gone after `delete`. The test passes after the change and before it when it runs unchanged on the base revision.
- [x] #9 The `Commands` section of `extensions/automations/README.md` states the rules and their reasons: a command writes directly to `output.log`, so its output does not depend on the server that started it; it continues when the server restarts and the next server adopts it, so long-running work is not lost; `pause` and `delete` stop the whole command. The provider contract describes `recover` as adopting or settling a run a restart left. Check: read the section and the contract; they state these rules and reasons, and no line says that a server restart stops a running command.
- [x] #10 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

A server restart breaks a running `script` automation. In automation A5, run R7 (a 30-minute mutation run), the record said `failed` with exit 128 and the reason `stopped when the server restarted`. But `timeout`, Stryker and its test runners kept running for 8 more minutes. The run's output stopped at 17:00. Stryker saved no results when `timeout` ended it at 17:19.

**Why:** "automations are for more long running tasks", and "the Logging should also be durable". Success: a script run that is still going at a server restart continues, the next server adopts it and records its real exit code and output, and the command writes its output to a durable file during the run.

### Outcome

A script command writes its output straight to `output.log`, continues when the server restarts, and the next server records its real end. `pause` and `delete` stop the whole command, including descendants in their own process groups.

### Approach

The runner gives the command's stdout and stderr the run's `output.log` file, not a pipe to the server. The command's shell writes its exit code to `exit` on every end, including a command that ends the shell with `exit`. The `pid` and `pid.start` files still identify the group leader.

When the extension opens, it handles a run still marked `running` in one of three ways:

- If `exit` exists, it settles the run `done` with the code and output, as today.
- If the recorded pid still names the same process (its start time matches), it leaves the run `running` and adopts it. The run settles when the command ends. This follows Hermes Agent's practice of adopting a live process after a restart.
- Otherwise, it settles the run `failed` with no exit code and signals nothing.

A further restart adopts the run again from the same files. A run keeps its first end result; a later handler changes nothing.

`pause` and `delete` stop the recorded command even when this server did not start it. They stop the leader's group and every descendant group, because GNU `timeout` puts its command into a new group. `pause` records the run `failed` with the reason `stopped`. `delete` removes the automation record, as it does today.

Extra integration check before submission: an e2e test with a real server process starts a command that ends with `exit 5`, and restarts the server while a command runs. It asserts that the adopted run ends `done` with its code and its output.

### Scope

**Size:** one branch, `extensions/automations` and the process-group helper.

**Follow-up tasks:**
- Show live output of a running script automation in the Automations panel: the panel reads the tail of `output.log` while a run is running and refreshes it. This task makes the log durable first.

**Non-goals:**
- Do not change the Automations panel. A running run still shows no output, and a finished run still shows `run.output`.
- Do not change the `process` tool or the processes extension. Their commands still stop at a server restart.
- Do not adopt commands of other action kinds.
- Do not start a second copy of a command after a restart.
- Do not stop a command when the server restarts.
- Do not change what `delete` does with the automation record and its runs: it removes them.
- Do not change how a command that ended before the restart is recorded.

**Files:**
- `extensions/automations/runner.ts`: output to `output.log`, adoption, stop of a recorded command and its descendants.
- `extensions/automations/providers/script.ts`: `recover` adopts a live run instead of stopping it.
- `extensions/automations/ledger.ts`: a run keeps its first end result.
- `extensions/automations/types.ts`: the `recover` contract comment.
- `extensions/automations/README.md`: the command rules and their reasons, and the `recover` contract.
- `extensions/automations/test/`: the fast tests and the updated command e2e test.
- `lib/process-group.ts`: stop a recorded process and every descendant group.
- `test/process-group.test.ts`: the fast test for the process-tree stop.

**Related tasks:**
- ULT-95.4 Make automations a generic trigger and action extension: its approved rule says a restart stops a running command. This task replaces that rule by user decision.
- ULT-127 A script automation records exit code 0 for every command: it set the wrapper's exit code handling, which this change keeps.

### Decisions

1. A script run that is still going when the server restarts: it continues, the next server adopts it and records its real end. Reason: automations serve long-running work, and Hermes Agent has this precedent. Rejected: stopping the command, because a restart would waste the run. [user]
2. Live output in the Automations panel: a follow-up task. Durable output stays in this task: the command writes straight to `output.log`. [user]

### Choices I made

- A run whose process is gone at startup, or ends while no server runs without an `exit` file, records `failed` with the reason `the command ended without an exit code`, the reason the runner already uses for a command that leaves no exit code.
- An adopted run stopped by `pause` records `failed` with the reason `stopped`, the same as a run this server started.
- The first end result of a run stands; a later settle changes nothing.
- The command's shell writes the exit code on every end, including an explicit `exit` in the command, so an adopted run keeps its code when the old server is gone.
- `delete` keeps its current behavior: it removes the automation record and its runs.
- The process-tree stop stays in the automations path and does not change the processes extension.
- The runner takes the process launcher and the adoption clock as parameters, so fast tests use fakes. The real file output is checked by the extra e2e integration check.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-14 in #221342.

Rejected: stopping the command at a server restart, because a restart would waste a long-running run.

Refinement review report shown with the approved draft (independent refinement-review subagent):
1. Explicit `exit` in the command and reopening: fixed in Approach and criterion 2; the plan adds an e2e integration check with a real server process because `fauxServer()` shares the OS process.
2. `exit` written during recovery: fixed in criterion 4; it reads `exit` again after the liveness check and tests a gone pid and a reused pid separately.
3. Fake launcher in criterion 1: fixed; the check uses a fake process launcher that receives `output.log` as stdout and stderr, and the real file output is in the extra e2e check.
4. Late exit code in criterion 5: fixed; the check settles `failed` with `stopped` and no code first, then `done` with exit code 4, and asserts nothing changes.
5. Tree stop in criterion 6: fixed; the check uses a fake process table and clock with a grandchild group and an unrelated group, and asserts the target groups stop and the unrelated group is not signalled.
6. Document reasons in criterion 9: fixed; the README criterion requires the reasons.
7. `delete` and the run record: fixed from `extensions/automations/engine.ts`, which removes the record before it stops the command; criteria 7 and 8 keep that behavior, with criterion 8 as the regression check for a command this server started.
8. Approach length: fixed; the draft keeps the precedent, direct `output.log` writes and the rule that the first end result stands.

Documentation check: the lasting decision is that script commands write directly to `output.log` and continue across a server restart, with adoption by the next server. `extensions/automations/README.md` is in the Files list and criterion 9 checks that it holds the rules and their reasons.

Follow-up task created: ULT-129 Show live output of a running script automation in the Automations panel.

Implementation evidence, commit cc6801def (base 33114c833):

1. Output to output.log, no pipe: runner.test.ts "gives the command its run output.log for stdout and stderr, with no pipe to the server" passes after the change and failed on base (fake launcher received undefined stdout/stderr). Also "starts a wrapper subshell that writes the exit code and sends output straight to the log" asserts the launcher gets output.log for both streams and the exit-file script.
2. Adoption across a restart: restart.test.ts "adopts a command still running after a restart and records its real end" passes after the change and failed on base (base settled failed). It reopens twice and asserts no launch and no stop, then writes exit 5 and output and sees done, exitCode 5, output.
3. Finished command before restart (regression): restart.test.ts "keeps the exit code and output of a command that ended before the restart, and starts nothing" passes after the change and also passed unchanged on base 33114c833 in a base worktree (vitest run, 1 passed).
4. Gone pid / start differs / late exit: restart.test.ts "settles a run whose command is gone once that is known, and takes a late exit file" covers gone pid, reused pid with another start time, no pid file, no start file with dead or unknown pid, and an exit file that appears after the liveness check; stop is never called. Failed on base, passes after.
5. First end result kept: restart.test.ts "keeps the first end result of a run and ignores a later settle" over settleRun: failed stopped first, then done exit 4 changes neither outcome nor exitCode. Failed on base, passes after.
6. Process-tree stop: test/process-group.test.ts "stops every group a command tree leads and leaves unrelated groups alone" with a fake process table and fake clock: wrapper group 10, timeout group 11, grandchild group 12, second child group 13, late descendant group 14, pgid 0 and 1 rows skipped, unrelated group 20 untouched; each target gets one SIGTERM and the stop waits until all are gone. Also "sends SIGKILL to a group that ignores SIGTERM, and rejects when a group survives", "scans the tree again before KILL", "returns without signalling when the leader it started is already reaped", "awaits a reaped leader group and reports one left behind", "stops a recorded tree only when its pid file names that same live process". A file-output spawn test covers spawnOutputGroup; test/process-table.test.ts covers processTable Linux /proc and Darwin ps.
7. Adopted run pause/delete: restart.test.ts "stops an adopted run on pause and on delete": pause calls runner.stop with the recorded pid file (watcher sees the end first and still records failed stopped), delete calls runner.stop and removes the record. Failed on base, passes after.
8. Live run pause/delete (regression): live-command.test.ts "stops a command this server started on pause and on delete" passes after the change and also passed unchanged on base 33114c833 in a base worktree (vitest run, 1 passed). It asserts stop gets the leader and pid file, failed stopped after pause, no exit file written, and record removed after delete.
9. Docs and contract: extensions/automations/README.md Commands section and the recover contract in types.ts state direct output.log writes (output does not depend on the old server), adoption across restarts (long-running work is not lost, nothing starts again), tree stop on pause and delete, and no line says a restart stops a running command. Read in commit cc6801def.
10. Review: see the Review section appended below.

Drift from the plan: none. Files match the plan; lib/process-group.ts adds spawnOutputGroup and stopTree, and no change to the processes extension. Fast tests use a fake Runner injected through the extension fixture resources, and a fake Clock in stopTree.

Checks: pnpm test --run extensions/automations/ extensions/processes/ test/process-group.test.ts test/process-table.test.ts -> 10 files, 120 tests passed. pnpm exec vp check --no-fmt lib/process-group.ts extensions/automations extensions/processes test/process-group.test.ts test/process-table.test.ts -> pass. pnpm test:e2e extensions/automations/test/e2e/command.test.ts -> 4 tests passed (adoption of exit 5 command across restart, pause/delete stop, output).

Mutation check (fast suite, --ignoreStatic, changed line ranges): runner.ts 95.50% (101 killed, 5 timeout, 5 survived, 0 no coverage); script.ts and ledger.ts 100%; process-group.ts 97.24% (164 killed, 12 timeout, 5 survived, 0 no coverage). The 10 surviving mutants were each applied by hand and the relevant fast tests passed with them (proving no test observes them):
- lib/process-group.ts:398:25 index <= queue.length: pnpm test --run test/process-group.test.ts -> 11 passed.
- lib/process-group.ts:416:10 Date.now() <= termUntil: same command -> 11 passed.
- lib/process-group.ts:425:12 Date.now() <= killUntil: same -> 11 passed.
- lib/process-group.ts:430:32 force: false: same -> 11 passed.
- lib/process-group.ts:430:23 {} for rm options: same -> 11 passed.
- extensions/automations/runner.ts:88:17 resource key "": pnpm test --run extensions/automations/test/runner.test.ts extensions/automations/test/restart.test.ts -> 23 passed.
- extensions/automations/runner.ts:167:7 if (false) return false: same -> 23 passed.
- extensions/automations/runner.ts:271:24 Watch {}: same -> 23 passed.
- extensions/automations/runner.ts:288:13 finally {}: same -> 23 passed.
- extensions/automations/runner.ts:289:5 finally { ; }: same -> 23 passed.

Review round 1, #226124, range 33114c833..cc6801def: NEEDS CHANGES
- [P1] Empty or partial exit file read as exit 0, runner.ts:131/208/269: fixed in 18603e822 (wrapper writes exit.tmp and renames; server fallback renames too; outcomeOf accepts only a non-empty integer; fast tests "reads only a complete integer exit file as an exit code" and wrapper script assertion).
- [P1] SIGKILL to a group id reused after exit, process-group.ts:388/405/423: fixed in 18603e822 (groups derived from the current process table on every scan; a group with no live member is not in groups; test "never sends KILL to a group another process took after the group exited").
- [P1] Reparented descendant missed, process-group.ts:390/413-425: fixed in 18603e822 (Linux processTable carries session id; descendants keep the wrapper session across reparenting; table without sessions keeps known pids and their children; tests "stops a descendant that changed parent between scans, through the session it kept" and "finds a deep descendant in the first scan, before its tree exits").
- [P1] Reload keeps old automations.processes Map while head expects Runtime: fixed in 18603e822 (new resource key automations.runtime; test "keeps its state out of the old process map a reload left in the resources").
- [P2] Pause/delete during a pending launch: fixed in 18603e822 (startCommand registers the live entry before file work and checks stopped after preparation and environment; test "starts nothing when its run is stopped while its files are prepared"; pause and delete both go through stopCommand).
- [P2] Exit file overriding an adopted stop: fixed in 18603e822 (stopTree returns whether it signalled; stopCommand settles stopped only when it did; watcher waits while a stop is in flight; tests "records a stopped adopted run as stopped even when its command wrote its exit code", "keeps the exit code of an adopted command that ended before its stop signalled anything", "keeps the exit code of a paused run with no pid file when its exit file exists").
- [P2] fauxServer integration check shared the OS process: fixed in 18603e822 (new test/e2e/automations-command.test.ts launches two real server processes with supervisor-helpers; the first exits while the command runs, the command stays alive, the second adopts it and records done exit 5 with its output; the fauxServer restart case was removed from extensions/automations/test/e2e/command.test.ts).
- [P2] Mutation and base evidence for the tip: fixed in 18603e822 (mutation rerun on the final tip: runner.ts 96.18% 119 killed 7 timeout 5 survived 0 no coverage; process-group.ts 97.89% 180 killed 6 timeout 4 survived 0 no coverage; the 9 surviving mutants were each applied by hand and the relevant fast tests passed, recorded in the commit message; base probe over old stopGroup printed BASE_STOP_GROUP_SIGNALS [{"group":10,"signal":"SIGTERM"}], showing only the leader group is signalled on base; regression tests still pass unchanged on base 33114c833).
- [P3] First fd leaked if the second open fails, process-group.ts:229-234: fixed in 18603e822 (fds pushed inside try as each open succeeds).
- Decision not approved (pid without start time): resolved in 18603e822 by requiring a matching pid.start for adoption and recorded stops; "adopts a command with no recorded start time" becomes "does not adopt a command with no recorded start time".

Drift added in 18603e822: the real two-process integration check lives in test/e2e/automations-command.test.ts, outside the task Files list, because the task's e2e fixture (fauxServer) shares the OS process and cannot prove a real restart; the extension command e2e test keeps its other three cases. No scope change.

Review follow-up round 2, #226124, range 18603e822..fb0a1d111 (whole range reviewed 33114c833..fb0a1d111): NEEDS CHANGES on 18603e822, fixed in fb0a1d111.
- [P1] macOS scan trusted retained pids without identity: fixed in fb0a1d111 (Darwin processTable carries ps lstart; fallback membership requires the recorded start time; root start from pid file or first scan; tests "does not signal a reused pid whose start time differs, without sessions", "does not accept a reused root pid with another start time", "does not accept a root row with another start time when the first scan missed it", "keeps a known descendant after its parent exits while its start time matches", "does not accept a root row from another session").
- [P1] stop could skip a fresh scan and miss a new-session child: fixed in fb0a1d111 (any row with a parent in the tree is included even with another session; after groups look empty the scan repeats before returning; tests "stops a worker that starts in the session after its parent exits", "stops a worker found by the re-scan that ignores SIGTERM", "stops a descendant that started its own session while its parent is in the tree").
- [P2] attempted signal counted as delivered: fixed in fb0a1d111 (send returns whether process.kill succeeded; sent only on delivery; the emptied-group test now expects false).
- [P2] two-process test could pass without live adoption: fixed in fb0a1d111 (command waits for $AUTOMATION_STATE/go; test checks command pid alive after first exit, second server sees the run running, then releases and checks done exit 5 + output; alive() replaces negated toThrow with message).
- [P2] wrapper depended on PATH for mv: fixed in fb0a1d111 (/bin/mv by absolute path; e2e test "keeps the exit code when the server PATH has no mv command").
- [P2] static mutant names and watcher cleanup evidence: fixed in fb0a1d111 (commit message names the covering test for each ignored static mutant; test "watches an adopted run again after its watcher fails").
- Final-tip mutation: runner.ts 97.71% (120 killed, 8 timeout, 3 survived, 0 no coverage); process-group.ts 97.90% (228 killed, 5 timeout, 5 survived, 0 no coverage); 8 survivors applied by hand with passing fast tests; timeouts triaged.
Drift: none beyond the real-process e2e file already recorded.

Review follow-up round 3, #226124, range fb0a1d111..f73702016 (whole range 33114c833..f73702016): NEEDS CHANGES on fb0a1d111, fixed in f73702016.
- [P1] Linux child in another session lost after parent exits: fixed in f73702016 (Linux processTable carries start field 22; stopTree anchors known members by start before the session check; test "keeps a descendant in another session after its parent exits and it ignores SIGTERM").
- [P1] macOS start time format mismatch (Dec  7): fixed in f73702016 (Darwin processTable keeps internal spacing, trims only ends; test "reads the Darwin process table from ps" with padded day, extra spaces, missing start, junk prefix).
- [P2] detached command could wait forever on failed test: fixed in f73702016 (bounded 75 x 0.2 s wait; test releases in finally).
- [P2] deadline >= mutation not equivalent: fixed in f73702016 (tests "escalates to SIGKILL at the exact TERM deadline" and "sends no SIGTERM to a worker announced after the TERM deadline"; also "keeps the root pid when the table gives its start time only on a later scan").
Evidence: fast 142 tests, check pass, e2e 5 tests; mutation runner.ts 97.71% (3 survivors, 8 timeout), process-group.ts 98.44% (4 survivors, 7 timeout, 0 no coverage); 7 survivors hand-applied with passing tests (runner 148/258/263, process-group 57 regex two variants, 473 force two variants).

Review follow-up round 4, #226124, range f73702016..78db9b067 (whole range 33114c833..78db9b067): NEEDS CHANGES on f73702016, fixed in 78db9b067.
- [P1] session id alone accepted a reused session: fixed in 78db9b067 (Linux processTable start uses identify format boot:ticks; a session row requires a verified root or known member anchoring session pid in the same scan, or a parent in the tree; new session reuse rejected; tests "does not accept an unverified session when the root row is from another session", "does not accept a new session that reuses the session id while the descendant lives", "keeps waiting for a worker found by the re-scan that ignores SIGTERM", "keeps the root pid when the table has no row for it on the first scan").
- [P2] e2e checkpoint expiry indistinguishable and short: fixed in 78db9b067 (wait up to 350 x 0.2 s; expiry exits 9 with "expired" vs release exit 5 "done"; release reports errors on normal path and is best-effort in finally).
Evidence: fast 145 tests, check pass, e2e 5 tests; mutation runner.ts 97.71% (3 survivors, 8 timeout), process-group.ts 98.53% (4 survivors, 7 timeout, 0 no coverage); 7 survivors hand-applied with passing tests (runner 148/258/263; process-group 57 regex two variants, 484 force two variants).

Review follow-up round 5, #226124, range 78db9b067..cc14b6c64 (whole range 33114c833..cc14b6c64): NEEDS CHANGES on 78db9b067, fixed in cc14b6c64.
- [P1] worker remaining after parent exit escaped when session id alone was untrusted: fixed in cc14b6c64 (session ownership survives across scans once verified, ends on a root pid/session row with another start time or a scan with no session member; tests "stops a worker that starts in the session after its parent exits", "stops a worker found by the re-scan that ignores SIGTERM", "ends session ownership when only processes of another session remain", "ends session ownership once the session has no member in a scan", "keeps session ownership when the root pid appears in another session", "keeps session ownership when the root row has no start in a later scan", "does not accept a new session that reuses the session id while the descendant lives").
Evidence: fast 148 tests, check pass, e2e 5 tests; mutation runner.ts 97.71% (3 survivors, 8 timeout), process-group.ts 98.36% (5 survivors, 5 timeout, 0 no coverage); 8 survivors hand-applied with passing tests.

Review follow-up round 6, #226124, range cc14b6c64..d1ffd65cd (whole range 33114c833..d1ffd65cd): NEEDS CHANGES on cc14b6c64, fixed in d1ffd65cd.
- [P1] unrelated session signalled after session-id reuse: fixed in d1ffd65cd by an inherited marker descriptor: the command wrapper receives an owner file as fd 3; processTable(marker) marks rows holding /proc/pid/fd/3 equal to the marker; stopTree treats owner rows as anchored in addition to pid/session identity. Tests cover marker ownership, stop after parent exit in unrelated session, default table scan with marker, spawnOutputGroup marker fd closure, live/adopted stop marker. README Commands rules describe the descriptor.
Evidence: fast 150 tests, check 41 files pass, e2e 5 tests; base 33114c833 live-command (1) and restart criterion 3 (1) pass with current tests; mutation runner 100% (113 killed, 20 timeout, 0 survived, 0 no coverage), process-group 97.87% (315 killed, 6 timeout, 7 survived, 0 no coverage), 7 survivors hand-applied on tip with passing tests and argued unobservable in the commit message.

User decision message 2393 (approved option a): the stop guarantee for ULT-128 is narrowed to the documented boundary. Stop covers the command leader (pid + start time), every descendant in its session including descendants in their own process group such as GNU timeout, and descendants that inherit the run ownership marker descriptor (owner file on fd 3). A descendant that starts a new session after its parent exits and closes the inherited descriptor, and an unrelated session that reuses the session id between scans, stay outside the guarantee. The task acceptance criterion 6 and extensions/automations/README.md now state this boundary (commit 9505c3091).

Review follow-up round 7, #226124, range 9505c3091..c1ab3a61c: NEEDS CHANGES on 9505c3091, fixed in c1ab3a61c. User decision message 2402: the ownership marker lookup (/proc/<pid>/fd/3) is Linux-only; on macOS stop uses pid start time, process groups, and session/parent tracking only, and a macOS descendant that starts a new session after its parent exits is outside the guarantee. README and acceptance criterion 6 now state this limit. The default-table test in test/process-group.test.ts uses controlled fs inputs with process.platform stubbed to linux and proves the marker fd is the only reason the surviving worker qualifies; it no longer reads /proc/self/stat. Evidence: fast 150 tests, check 41 files pass; no source code changed.

Review follow-up round 8, #226124, range c1ab3a61c..852c1c23e: NEEDS CHANGES on c1ab3a61c, fixed in 852c1c23e (docs/AC only). User decision message 2404: on macOS stop uses pid start time, process groups, and parent-chain tracking only; a macOS descendant that loses its parent before a scan, even in the original session, is outside the guarantee. README and acceptance criterion 6 state this limit; no code changed.

Review APPROVED by #226124 on 852c1c23e: whole range 33114c833..852c1c23e reviewed; no blocking or non-blocking findings. Evidence at final tip: fast 10 files/150 tests passed; check 41 files passed; e2e 2 files/5 tests passed at d1ffd65cd and code unchanged since (only docs/tests at c1ab3a61c; docs at 852c1c23e).

Scope change approved by user in message 2406: add test/process-table.test.ts (proves Linux /proc and Darwin ps process-table reads used by the process-tree stop) and test/e2e/automations-command.test.ts (two real server processes prove command adoption across an actual server restart; fauxServer shares one OS process) to the ULT-128 Files list. The branch tip 852c1c23e is unchanged.

Merged tip 0df3fe62a evidence (main merge resolved extensions/automations/test/fixture.ts facet lifecycle and reload.test.ts spawnOutputGroup mock): `pnpm test --run extensions/automations/ extensions/processes/ test/process-group.test.ts test/process-table.test.ts` -> 11 files, 156 tests passed; `pnpm exec vp check --no-fmt lib/process-group.ts extensions/automations extensions/processes test/process-group.test.ts test/process-table.test.ts test/e2e/automations-command.test.ts` -> pass (42 files); `pnpm test:e2e test/e2e/automations-command.test.ts extensions/automations/test/e2e/command.test.ts` -> 5 tests passed. Base 33114c833 with merged-tip test files and fixture: live-command.test.ts (1 passed) and restart.test.ts criterion 3 (1 passed) -> 2 passed. One parallel fast run hit the recorded-tree deadline once; repeated full runs passed 156 tests.

Review of merge commit 0df3fe62a: APPROVED by reviewer (anthropic/claude-sonnet-5-5) on 0df3fe62a. Findings: none (no P0-P2). It verified fixture.ts keeps main facet lifecycle and runs onClose before harness close, close is idempotent, reload.test.ts mock matches spawnOutputGroup, and ULT-128 criterion 6 keeps the approved boundary. This review covers the merge commit following #226124 approval at 852c1c23e.

Formatting commit b6d70c7d7: `pnpm exec vp check --fix lib/process-group.ts extensions/automations extensions/processes test/process-group.test.ts test/process-table.test.ts test/e2e/automations-command.test.ts` -> formatting completed and 42 files pass; `pnpm test --run extensions/automations/ extensions/processes/ test/process-group.test.ts test/process-table.test.ts` -> 11 files, 156 tests passed. Review of b6d70c7d7: APPROVED by reviewer (anthropic/claude-sonnet-5-5) on b6d70c7d7; formatting only, no behavior change, no findings.

Scope change approved by user in message 2411: add test-only merge repair in extensions/activity/test/web/activity.test.ts, extensions/project-git/test/web/chip.test.ts and extensions/project-git/test/web/panel.test.ts: mock @/sdk/client store because merged main lineage rows import it while these tests mock only @/sdk. This fixes main breakage from d149ac712/c313cfb83, not ULT-128 code. Three suites -> 46 tests passed.

Review of da82f86c1: APPROVED by reviewer (anthropic/claude-sonnet-5-5) on da82f86c1; three test-only mocks, no product code change, no findings. At da82f86c1: three web suites 46 tests passed; vp check --no-fmt on the three files passed.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-15T02:41:19Z

---

Landing audit #239707 checked 852c1c2: blocked.
- Criterion 1: met. extensions/automations/test/runner.test.ts "gives the command its run output.log for stdout and stderr, with no pipe to the server" asserts that the fake launcher receives the run's output.log as both stdout and stderr and reads both writes from that file before the child emits exit. Commit cc6801def records the fast run; commit d1ffd65cd records 150 fast tests passed.
- Criterion 2: met. extensions/automations/test/restart.test.ts "adopts a command still running after a restart and records its real end" uses temporary files, a fake process and a fake clock over the open path. It reopens twice and asserts no launch and no stop, then writes output and exit 5 and asserts done with exit code 5.
- Criterion 3: met. restart.test.ts "keeps the exit code and output of a command that ended before the restart, and starts nothing" asserts done with exit code 4 and the output, with no launch. Commit d1ffd65cd records that this test passes unchanged on base 33114c833.
- Criterion 4: met. restart.test.ts "settles a run whose command is gone once that is known, and takes a late exit file" covers a gone pid, a pid with another start time, a missing pid file and a missing start file. Each settles failed with the reason "the command ended without an exit code" and calls no stop. An exit file written after the liveness check settles done with code 7.
- Criterion 5: met. restart.test.ts "keeps the first end result of a run and ignores a later settle" calls settleRun with failed and stopped, then with done and exit code 4, and asserts that the outcome stays failed and stopped and that exitCode is undefined.
- Criterion 6: met. test/process-group.test.ts "stops every group a command tree leads and leaves unrelated groups alone" uses a fake process table and a fake clock: wrapper group 10, timeout group 11, grandchild group 12, plus groups 13 and 14, get SIGTERM, group 20 is not signalled, and the stop settles after the target groups are gone. Commit cc6801def records that the base stopGroup signalled only group 10.
- Criterion 7: met. restart.test.ts "stops an adopted run on pause and on delete" asserts that pause calls the recorded stop with the pid file and marker and settles the run failed with reason stopped, and that delete calls the recorded stop and removes the record.
- Criterion 8: met. extensions/automations/test/live-command.test.ts "stops a command this server started on pause and on delete" asserts that the stop gets the live leader and the pid file, that pause records failed with reason stopped, and that delete removes the record. Commit d1ffd65cd records that this test passes unchanged on base 33114c833.
- Criterion 9: met. At the tip, the Commands section of extensions/automations/README.md states the direct output.log write and its reason, adoption across a restart and its reason, and the tree stop on pause and delete with the Linux-only marker and the macOS limits. types.ts describes recover as adopting or settling a run a restart left. A grep for restart in the README finds only lines 79, 102 and 103, and no line says that a restart stops a running command.
- Criterion 10: met. The Review sections of #226124 cover rounds 1 to 8 from 33114c833 to 852c1c23e, which is the tip. Each P0 to P2 finding of rounds 1 to 7 gives fixed in a commit inside the range. The last record says APPROVED by #226124 on 852c1c23e. No commit follows the last reviewed tip.
- test/e2e/automations-command.test.ts: extra file. The Files list names only test/process-group.test.ts under test/. The divergence names this file as outside the original Files list, but the task notes record no approved scope change that adds it.
- test/process-table.test.ts: extra file. The Files list does not name it. Neither the divergence nor the task notes name it.

---

author: landing-audit
created: 2026-12-15T03:05:04Z

---

Landing audit #239707 checked 0df3fe6: blocked.
- Criterion 1: met. Reused from audit #239707 at commit 852c1c23e. I compared git diff 852c1c23e..0df3fe62a: it names none of extensions/automations/test/runner.test.ts, extensions/automations/runner.ts, lib/process-group.ts or test/helpers.ts, so the fake launcher test still proves that the launcher gets output.log for both streams and that both writes reach the file before the child ends.
- Criterion 2: unmet. Audit #239707 checked commit 852c1c23e. The merge commit 0df3fe62a changed extensions/automations/test/fixture.ts, which restart.test.ts runs through, and extensions/automations/server.ts, api.ts and registry.ts, which the open path runs. No source records the fast tests passing at the merged tip.
- Criterion 3: unmet. Audit #239707 checked commit 852c1c23e, and commit d1ffd65cd records the pass on base 33114c833. The merge commit 0df3fe62a changed extensions/automations/test/fixture.ts and the extension open path, and no source records the test passing at the merged tip.
- Criterion 4: unmet. Audit #239707 checked commit 852c1c23e. The merge commit 0df3fe62a changed extensions/automations/test/fixture.ts and the extension open path that restart.test.ts runs through. No source records the test passing at the merged tip.
- Criterion 5: unmet. Audit #239707 checked commit 852c1c23e. The settleRun test uses the fixture that commit 0df3fe62a changed, and no source records the test passing at the merged tip.
- Criterion 6: met. Reused from audit #239707 at commit 852c1c23e. git diff 852c1c23e..0df3fe62a names neither test/process-group.test.ts nor lib/process-group.ts, so the fake-table test still proves that groups 10, 11 and 12 get SIGTERM, group 20 is not signalled, and the stop returns after the groups are gone.
- Criterion 7: unmet. Audit #239707 checked commit 852c1c23e. The merge commit 0df3fe62a changed extensions/automations/test/fixture.ts and the extension open path that the adopted-run pause and delete test runs through. No source records the test passing at the merged tip.
- Criterion 8: unmet. Audit #239707 checked commit 852c1c23e, and commit d1ffd65cd records the pass on base 33114c833. live-command.test.ts runs through the changed fixture and open path of commit 0df3fe62a, and no source records the test passing at the merged tip.
- Criterion 9: met. Checked again because the merge changed extensions/automations/README.md. At the tip, the Commands section states the direct output.log write and its reason, adoption across a restart and its reason, and the pause and delete tree stop with the Linux-only marker and the macOS limits. A grep for restart finds lines 86, 109 and 110 only, and no line says that a restart stops a running command. The recover contract in types.ts is unchanged.
- Criterion 10: unmet. The Review sections of #226124 end at 852c1c23e, which was APPROVED. The merge commit 0df3fe62a follows the last reviewed tip, and the task notes hold no Review section that covers it.

---

author: landing-audit
created: 2026-12-15T03:12:30Z

---

Landing audit #239707 checked b6d70c7: passed.
- Criterion 1: met. Audit #239707 checked commit 852c1c23e, and the previous audit met this criterion at 0df3fe62a. Commit b6d70c7d7 changes extensions/automations/test/runner.test.ts by line reflow only, and the task notes record the fast suite passing at the tip (11 files, 156 tests), which includes runner.test.ts.
- Criterion 2: met. The previous audit met this criterion at 0df3fe62a from the merged-tip fast run in the task notes. Commit b6d70c7d7 reflows extensions/automations/test/restart.test.ts only, and the notes record the fast suite passing at the tip (11 files, 156 tests).
- Criterion 3: met. The previous audit met this criterion at 0df3fe62a from the merged-tip fast run and the base pass with the merged-tip test files. Commit b6d70c7d7 reflows restart.test.ts only, and the notes record the fast suite passing at the tip.
- Criterion 4: met. The previous audit met this criterion at 0df3fe62a from the merged-tip fast run of extensions/automations/. Commit b6d70c7d7 reflows restart.test.ts only, and the notes record the fast suite passing at the tip.
- Criterion 5: met. The previous audit met this criterion at 0df3fe62a from the merged-tip fast run of extensions/automations/. Commit b6d70c7d7 reflows restart.test.ts only, and the notes record the fast suite passing at the tip.
- Criterion 6: met. Audit #239707 checked commit 852c1c23e, and the previous audit met this criterion at 0df3fe62a. Commit b6d70c7d7 changes lib/process-group.ts and test/process-group.test.ts by line reflow only, and the notes record the fast suite passing at the tip (11 files, 156 tests), which includes process-group.test.ts.
- Criterion 7: met. The previous audit met this criterion at 0df3fe62a from the merged-tip fast run of extensions/automations/. Commit b6d70c7d7 reflows restart.test.ts only, and the notes record the fast suite passing at the tip.
- Criterion 8: met. The previous audit met this criterion at 0df3fe62a from the merged-tip fast run and the base pass with the merged-tip test files. Commit b6d70c7d7 reflows live-command.test.ts only, and the notes record the fast suite passing at the tip.
- Criterion 9: met. The previous audit verified the Commands section of extensions/automations/README.md and the recover contract in types.ts. Commit b6d70c7d7 changes neither file, so they are the same as the checked tree.
- Criterion 10: met. The Review sections of #226124 cover rounds 1 to 8 to 852c1c23e with each P0 to P2 finding fixed in a commit in range. The task notes record the review of merge commit 0df3fe62a as APPROVED with no P0 to P2 findings, and of tip b6d70c7d7 as APPROVED, formatting only, no behaviour change, no findings. Conversation #241616 holds the verdict APPROVED for b6d70c7d7, so the reviewed ranges end at the tip. The record names the reviewer by model, not by conversation number.

---

author: landing-audit
created: 2026-12-15T09:07:11Z

---

Landing audit #239707 checked da82f86: passed.
- Criterion 1: met. Previous verdict of this conversation at commit b6d70c7d7. The commits since change only three web test files of other extensions, so runner.test.ts, runner.ts, lib/process-group.ts and test/helpers.ts are unchanged, and the notes record the fast suite passing (11 files, 156 tests).
- Criterion 2: met. Previous verdict at commit b6d70c7d7. The commits since touch no automations file or fixture, and the notes record the fast run of extensions/automations/ passed, which includes the adoption test in restart.test.ts.
- Criterion 3: met. Previous verdict at commit b6d70c7d7. The commits since touch no automations file, and the notes record the fast run passed and the base 33114c833 pass of live-command.test.ts (1) and restart criterion 3 (1) with the merged-tip test files.
- Criterion 4: met. Previous verdict at commit b6d70c7d7. The commits since touch no automations file, and the notes record the fast run of extensions/automations/ passed, which includes the gone-pid and late-exit test in restart.test.ts.
- Criterion 5: met. Previous verdict at commit b6d70c7d7. The commits since touch no automations file, and the notes record the fast run of extensions/automations/ passed, which includes the settleRun first-result test.
- Criterion 6: met. Previous verdict at commit b6d70c7d7. The commits since touch neither lib/process-group.ts nor test/process-group.test.ts, and the notes record the fast run including process-group.test.ts passed (11 files, 156 tests).
- Criterion 7: met. Previous verdict at commit b6d70c7d7. The commits since touch no automations file, and the notes record the fast run of extensions/automations/ passed, which includes the adopted-run pause and delete test.
- Criterion 8: met. Previous verdict at commit b6d70c7d7. The commits since touch no automations file, and the notes record the fast run passed and the base pass of live-command.test.ts with the merged-tip test files.
- Criterion 9: met. Previous verdict at commit b6d70c7d7. extensions/automations/README.md and extensions/automations/types.ts are unchanged since the checked tree, and the README Commands section states the rules and reasons with no line saying a restart stops a running command.
- Criterion 10: met. The notes hold the APPROVED reviews of 0df3fe62a, b6d70c7d7 and the tip da82f86c1, each with no P0 to P2 findings, and conversation #241616 holds the verdict APPROVED for da82f86c1. Rounds 1 to 8 of #226124 cover to 852c1c23e with each finding fixed in a commit in range, so the reviewed ranges end at the tip. The records name the reviewer by model, not by conversation number.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Work landed in `/repo/src` branch `ulti-agent-main` at merge `993991e80` on 2026-12-15 (conversation #222444). Landing audit `#239707` passed at `da82f86c1` and found all 10 acceptance criteria met. Evidence in the task notes: the fast suite passed (11 files, 156 tests), `vp check` passed, the e2e suite passed (5 tests), and the mutation results are recorded. The task stayed `In progress` after the landing, so it was closed here.
<!-- SECTION:FINAL_SUMMARY:END -->

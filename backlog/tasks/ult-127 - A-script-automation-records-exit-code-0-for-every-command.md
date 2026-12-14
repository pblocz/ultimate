---
id: ULT-127
title: A script automation records exit code 0 for every command
status: Done
assignee: []
created_date: '2026-12-14T15:48:03Z'
updated_date: '2026-12-14T17:11:07Z'
labels: []
milestone: m-7
dependencies: []
type: bug
ordinal: 159000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asked to raise a bug: a `script` automation records exit code 0 whatever its command returns, so a failed run shows as a success.

Found on 2026-12-14 in conversation #216429, with the nightly mutation automation A5. Its script exited 124 (stopped by `timeout`), and the run was recorded `done exit 0`. A probe automation with the command `false` was also recorded `done exit 0`.

Cause, in `extensions/automations/runner.ts`: the wrapper shell runs the command, then `code=$?` and `printf '%s' "$code" > <run>/exit`, so the shell writes the real code. When the shell ends, `finish(code)` writes the shell's own exit code to the same `exit` file. That code is the `printf`'s, which is 0, so it replaces the real code. The README says "A non-zero exit is recorded as `done` with its code".
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A command that ends with a non-zero code after its wrapper wrote that code is recorded `done` with that code. Check: one fast test in `extensions/automations/` that starts a command over a fake process group: the group writes `124` to the run's `exit` file and ends with code 0; the run settles `done` with exit code 124, and the `exit` file holds `124`.
- [x] #2 A command that ends its shell before the wrapper writes the file keeps the shell's code. Check: one fast test in `extensions/automations/` over a fake process group that ends with code 3 and writes no `exit` file: the run settles `done` with exit code 3, and the `exit` file holds `3`.
- [x] #3 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A `script` automation records `done exit 0` for a command that failed. The mutation automation A5 was stopped by `timeout` with exit code 124, and its run showed `done exit 0`. A probe automation with the command `false` also showed `done exit 0`.

**Why:** the README says that a non-zero exit is recorded as `done` with its code. Success: a failed command's run shows the code that its command returned.

### Outcome

A `script` automation records the exit code of its own command: `false` shows `done exit 1`, and a command stopped by `timeout` shows `done exit 124`.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change what an outcome means. A non-zero exit stays `done`, as the README says.
- Do not change the record of a run that `pause` or `delete` stops, or of a run that a restart interrupts.
- Do not change how a command's output is kept.
- Do not change how a shell that a signal ends is recorded.

**Files:**
- `extensions/automations/runner.ts`: the exit code that a run records.
- `extensions/automations/test/`: the new fast test.

### Choices I made

- The test uses a fake process group in place of a real shell process. This keeps the check a fast test with no spawned process.
- No document changes: the README already says that the wrapper writes the exit code and that a non-zero exit is recorded as `done` with its code. The fix makes the code agree with the document.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #219002

Independent refinement review ran on the draft (subagent refinement-review). Two minor evidence gaps, both resolved with draft fixes:

1. Criterion 1 (a command with a non-zero code after its wrapper wrote it): the reviewer asked to use the reported timeout code 124, not only the common failure code 1. Draft fix: the test now writes 124 to the exit file and expects done exit 124, so it checks the exact code of the reported case. Source: the bug report in ULT-127 names exit 124.
2. Criterion 2 (a command that ends its shell before the wrapper writes the file): the reviewer asked to also check the exit file content, because a run a restart recovers reads its code from that file. Draft fix: the test now asserts that the exit file holds 3, beside the run record done exit 3. Source: extensions/automations/README.md, the restart recovery keeps the exit file.

The reviewer found no post-landing check, no documentation gap, and no user decision.

Approved by the user on 2026-12-14 in #219002.

Rejected: changing the wrapper shell to end with the command's code (`exit "$code"`) instead of giving the `exit` file the authority: the README says the process writes the file itself, and the criterion checks the file holds the command's code.

Refinement review report, shown with the approved draft:

Independent review (`refinement-review` subagent): two minor findings, both fixed as draft fixes. No finding is a user decision.
- Finding 1, fixed: criterion 1 used only the common failure code 1; the reviewer asked to use the reported timeout code 124. Criterion 1 now writes 124 and expects `done exit 124`.
- Finding 2, fixed: criterion 2 did not check the `exit` file that a restart reads. Criterion 2 now also expects the `exit` file to hold 3.
- The reviewer found no post-landing check, no documentation gap and no extra scope.

Criteria check: Criterion 1 fails on the base revision, because the runner writes the shell's code 0 over the file, and passes after the fix. Criterion 2 is the regression check and passes on the base revision too. Criterion 3 is the standard review criterion. Every check runs before submission; there are no post-landing checks.

Documentation check: the two README lines about the wrapper and the non-zero exit stay true, and the fix makes the second line true. No document becomes false, and no lasting decision goes outside this task.

Implementation, #220380, commit 0b957f93da1896f2f23c3c648827d826945684ab (range c840b87ba..0b957f93d).

Acceptance evidence:
- Criterion 1: `extensions/automations/test/runner.test.ts`, case "keeps the code the wrapper wrote when the shell itself ends with 0". A fake process group writes `124` to the run's `exit` file and ends with code 0. The test asserts the settled patch has `outcome: 'done', exitCode: 124`, and the `exit` file holds `124`. Failing run on base c840b87 with the new test: `pnpm test --run extensions/automations/test/runner.test.ts` gave 1 failed / 2 passed; the case got `exitCode: 0`. Passing run after the fix (commit 0b957f93d): 3 passed.
- Criterion 2: same file, case "keeps the shell code when the shell ends before the wrapper writes the exit file". A fake process group ends with code 3 and writes no `exit` file. The test asserts the settled patch has `outcome: 'done', exitCode: 3`, and the `exit` file holds `3`. Regression check: passed on base c840b87 (in the same run) and after the fix.
- Criterion 3: pending review.

Drift from the approved plan: added one more fast test in the same file, "records a command whose process did not start as failed, with no exit file". It covers the `code === null` path that shares the changed line, so the `code !== null` mutant dies. It passes on base and after the fix. No other drift.

Checks on commit 0b957f93d:
- `pnpm test --run extensions/automations/test/runner.test.ts`: 3 passed.
- `pnpm test --run extensions/automations/`: 25 passed (3 files).
- `pnpm test:e2e --run extensions/automations/test/e2e/command.test.ts`: 4 passed (real shell, extra integration check).
- `pnpm exec vp lint extensions/automations/runner.ts extensions/automations/test/runner.test.ts`: 0 errors.
- `pnpm exec vp check --no-fmt extensions/automations/runner.ts extensions/automations/test/runner.test.ts`: pass.
- Mutation: `pnpm test:mutation --mutate extensions/automations/runner.ts:139-142 --testFiles extensions/automations/test/runner.test.ts --ignoreStatic`: 9 mutants, 8 killed, 1 timeout, 0 survived, 0 no coverage. The timeout is the `'exit'` string literal on line 141 replaced by `""`: `readFile` of the run folder throws EISDIR, `finish` rejects into the swallowed catch, and the test waits on `settle` until vitest's 30 s test timeout detects it. The mutant causes the timeout.

Docs: no document change. The README lines about the wrapper writing the exit file and a non-zero exit being recorded `done` with its code stay true.

Follow-up, #220380, commit 66baa8b8b927f71177391360562c9a9053e7398a (branch tip; range c840b87ba..66baa8b8b).

Fix for the review finding: `startCommand` takes the signal from the exit event. A shell a signal ends writes 128 to the `exit` file, as on the base revision; the wrapper's file wins only when the shell ends with its own code.

Acceptance evidence on tip 66baa8b8b:
- Criterion 1: `extensions/automations/test/runner.test.ts`, "keeps the code the wrapper wrote when the shell itself ends with 0" (fake group writes `124` to `exit`, ends with code 0; asserts `outcome: 'done', exitCode: 124` and the file holds `124`). Failed on base c840b87 (got `exitCode: 0`); passed on tip 66baa8b8b: `pnpm test --run extensions/automations/test/runner.test.ts` gave 4 passed.
- Criterion 2: same file, "keeps the shell code when the shell ends before the wrapper writes the exit file" (fake group ends with code 3, writes no `exit` file; asserts `outcome: 'done', exitCode: 3` and the file holds `3`). Regression check: passed on base c840b87 and on tip 66baa8b8b.
- Criterion 3: review recorded below.

Drift from the approved plan: two added fast tests in the same file, beyond the two criteria. "records 128 when a signal ends the shell, over a code its wrapper wrote" keeps the base behavior of a signal-ended shell (non-goal: do not change it) and passes on base and on the tip. "records a command whose process did not start as failed, with no exit file" covers the `code === null` path that shares the changed line. No other drift.

Checks on tip 66baa8b8b:
- `pnpm test --run extensions/automations/test/runner.test.ts`: 4 passed.
- `pnpm test --run extensions/automations/`: 26 passed (3 files).
- `pnpm test:e2e --run extensions/automations/test/e2e/command.test.ts`: 4 passed on 0b957f93d (real shell, extra integration check; runner.ts changed only in the signal path after that).
- `pnpm exec vp lint extensions/automations/runner.ts extensions/automations/test/runner.test.ts`: 0 errors.
- `pnpm exec vp check --no-fmt extensions/automations/runner.ts extensions/automations/test/runner.test.ts`: pass.
- Mutation on the branch's changed lines vs base (runner.ts:131-131, 139-145, 156-156) with `extensions/automations/test/runner.test.ts` and `--ignoreStatic`: 15 mutants, 15 killed, 0 survived, 0 timeout, 0 no coverage.

Review, #220573, range c840b87ba81a6f68234e7d278c96f4e58a293a16..0b957f93da1896f2f23c3c648827d826945684ab: NEEDS CHANGES
- [P2] Signal-ended shell recorded the wrapper's file code instead of 128, extensions/automations/runner.ts:141-142: fixed in 66baa8b8b
Decisions: none

Review follow-up, #220573, range 0b957f93da1896f2f23c3c648827d826945684ab..66baa8b8b927f71177391360562c9a9053e7398a: APPROVED
- [P2] Signal-ended shell records 128 again, runner.ts:142-145: fixed in 66baa8b8b, with the new signal test checking the record and the `exit` file
Decisions: none
Whole range covered by the reviews: c840b87ba81a6f68234e7d278c96f4e58a293a16..66baa8b8b927f71177391360562c9a9053e7398a
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-14T17:04:25Z

---

Landing audit #220765 checked 66baa8b: passed.
- Criterion 1: met. The task notes record the test 'keeps the code the wrapper wrote when the shell itself ends with 0' in extensions/automations/test/runner.test.ts: it writes 124 to the run's exit file over a fake process group that ends with code 0, and asserts `done` with exitCode 124 and the file holding '124'. The notes record that it failed on base c840b87 (got exitCode 0) and `pnpm test --run extensions/automations/` passed 26 tests on tip 66baa8b8b.
- Criterion 2: met. The task notes record the test 'keeps the shell code when the shell ends before the wrapper writes the exit file' in the same file: the fake group ends with code 3 and writes no exit file, and the test asserts `done` with exitCode 3 and the file holding '3'. It passed on base c840b87 and on tip 66baa8b8b.
- Criterion 3: met. The Review section, #220573, range c840b87ba..0b957f93d, and the Review follow-up, #220573, range 0b957f93d..66baa8b8b, together end at the tip 66baa8b8b. The single P2 finding is `fixed in 66baa8b8b`, a commit in the range from the target to the tip.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as de935816ea2949b83aed96e1f8f3a02369f8c899 on ulti-agent-main (#24069), 3 commits.

The runner now keeps the exit code that the command's wrapper wrote to the run's `exit` file when the shell ends with its own code, and falls back to the shell's code when the file is missing. A shell ended by a signal still records 128. The task notes record failing-then-passing fast tests for both criteria on the fake process group, and the review records cover the full range to the tip with the P2 finding fixed. The change is ready to land; the landing checks run after this audit.
<!-- SECTION:FINAL_SUMMARY:END -->

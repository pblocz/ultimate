---
id: ULT-127
title: A script automation records exit code 0 for every command
status: To implement
assignee: []
created_date: '2026-12-14T15:48:03Z'
updated_date: '2026-12-14T16:11:47Z'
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
- [ ] #1 A command that ends with a non-zero code after its wrapper wrote that code is recorded `done` with that code. Check: one fast test in `extensions/automations/` that starts a command over a fake process group: the group writes `124` to the run's `exit` file and ends with code 0; the run settles `done` with exit code 124, and the `exit` file holds `124`.
- [ ] #2 A command that ends its shell before the wrapper writes the file keeps the shell's code. Check: one fast test in `extensions/automations/` over a fake process group that ends with code 3 and writes no `exit` file: the run settles `done` with exit code 3, and the `exit` file holds `3`.
- [ ] #3 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
<!-- SECTION:NOTES:END -->

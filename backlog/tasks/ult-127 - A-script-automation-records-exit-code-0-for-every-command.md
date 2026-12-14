---
id: ULT-127
title: A script automation records exit code 0 for every command
status: To refine
assignee: []
created_date: '2026-12-14T15:48:03Z'
updated_date: '2026-12-14T16:08:20Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #219002

Independent refinement review ran on the draft (subagent refinement-review). Two minor evidence gaps, both resolved with draft fixes:

1. Criterion 1 (a command with a non-zero code after its wrapper wrote it): the reviewer asked to use the reported timeout code 124, not only the common failure code 1. Draft fix: the test now writes 124 to the exit file and expects done exit 124, so it checks the exact code of the reported case. Source: the bug report in ULT-127 names exit 124.
2. Criterion 2 (a command that ends its shell before the wrapper writes the file): the reviewer asked to also check the exit file content, because a run a restart recovers reads its code from that file. Draft fix: the test now asserts that the exit file holds 3, beside the run record done exit 3. Source: extensions/automations/README.md, the restart recovery keeps the exit file.

The reviewer found no post-landing check, no documentation gap, and no user decision.
<!-- SECTION:NOTES:END -->

---
id: ULT-127
title: A script automation records exit code 0 for every command
status: To refine
assignee: []
created_date: '2026-12-14T15:48:03Z'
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

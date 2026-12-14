---
id: ULT-128
title: A server restart breaks a running script automation
status: To refine
assignee: []
created_date: '2026-12-14T17:24:26Z'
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

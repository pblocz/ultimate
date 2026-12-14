---
id: ULT-131
title: A script automation still records exit code 0 after the ULT-127 fix
status: To refine
assignee: []
created_date: '2026-12-14T19:43:54Z'
updated_date: '2026-12-14T19:44:00Z'
labels: []
milestone: m-7
dependencies: []
type: bug
ordinal: 163000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asked for a task for the exit-code issue that still persists after ULT-127 (A script automation records exit code 0 for every command, Done).

Found in conversation #216429 on 2026-12-14. The ULT-127 fix landed at 17:02 UTC (66baa8b8b, 0b957f93d), and `/opt/ultimate/extensions/automations/runner.ts` holds it: `finish` reads the `exit` file that the wrapper wrote and keeps it. The running server still records 0:
- A probe automation with the command `bash -c 'exit 7'` ran at about 18:35 UTC (run R10) and again at about 20:10 UTC (run R13). Both runs show `done exit 0`, and the run's `exit` file holds `0`.
- The nightly mutation runs R8, R9 and R12 of automation A5 recorded exit 0. Their script exits with 124 when `timeout` stops it, and a direct run of the script under `sh -c` returns 124.

Not known yet: whether the running server still uses the code from before the fix (the extension reloaded, but a reload-stable resource or the server may keep the old `startCommand`), or whether the fix does not cover the wrapper as the server runs it.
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
Correction to the description: the two probe runs were at about 18:30 UTC (R10, automation A7) and 19:43 UTC (R13, automation A8), not 18:35 and 20:10. Both probe automations are deleted.
<!-- SECTION:NOTES:END -->

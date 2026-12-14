---
id: ULT-131
title: A script automation still records exit code 0 after the ULT-127 fix
status: To refine
assignee: []
created_date: '2026-12-14T19:43:54Z'
updated_date: '2026-12-14T20:08:37Z'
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

Refinement in progress, #223751

Finding: the kinds registry in `extensions/automations` survives a reload of the extension (`host.resource('automations.kinds')`). On each open, `builtins()` adds a built-in kind only when its name is not in the map (`extensions/automations/server.ts`). So a reload of the automations extension keeps the providers of the previous instance, and the old `script` provider still calls the `runner.ts` of that instance.

Evidence:
- The lander fast-forwarded the checkout to de935816e at 17:11:05 UTC (reflog; `runner.ts` mtime 17:11:05.599).
- Run R7 of A5 was running then. Its record is `failed` exit 128, reason `stopped when the server restarted`, and its folder has no `pid` or `pid.start` file (stopGroup removes both). Only the recovery in `open()` writes that reason. Its `exit` file holds 128 and was written at 17:11:05.789.
- The server did not swap again until 19:47:11 UTC (supervisor.log).
- Runs R8, R9, R10, R11, R12 and R13 recorded 0, and each `exit` file holds 0. The fixed `runner.ts` keeps the code that the wrapper writes (124 from nightly.sh, 7 from `bash -c 'exit 7'`), so the old `runner.ts` ran.
- The server swapped at 19:47:11 UTC. The current server therefore holds the built-in providers of the fixed code. The defect remains for the next reload of the automations extension, which again keeps the previous providers until a server swap.

Refinement in progress, #223751

Decision (user, card 2331, answer 1c): ULT-131 covers two changes.
1. A reload of the automations extension must use the built-in kinds of the new code. The registry keeps the kinds that other extensions registered through the service.
2. The public registration contract of kinds and its text change: the registering extension calls the returned function in its own `onClose`, so its reload registers the kind again.
<!-- SECTION:NOTES:END -->

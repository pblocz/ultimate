---
id: ULT-34.1
title: Change the ledger statuses to To refine, To implement, In progress, Done
status: To Do
assignee: []
created_date: '2026-12-06T14:04:20Z'
updated_date: '2026-12-06T14:10:43Z'
labels:
  - workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: high
type: chore
ordinal: 35000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decisions 1, 2 and 8).

Outcome: the ledger uses the statuses `To refine`, `To implement`, `In progress` and `Done`.

Known scope:
- `backlog/config.yml`: the new statuses, and the Definition of Done item "Scope map clean, or each scope change approved".
- Move every open `To Do` task to `To refine`. `Done` tasks stay as they are.
- Check the board (`extensions/backlog/server.ts` reads the statuses from the config) and the `backlog` tool's `close`, which moves a task to the last configured status.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
`backlog config set` refuses every list key: statuses, labels, types, priorities, projects, milestones and definitionOfDone (seen in the Backlog.md 1.57.4 binary). Change the statuses and the Definition of Done in `backlog/config.yml` directly, or with the interactive `backlog config` or the web UI Settings. The `epic` type was added the same way in 354181c3 (#17425).
<!-- SECTION:NOTES:END -->

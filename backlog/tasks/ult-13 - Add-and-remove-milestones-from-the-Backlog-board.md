---
id: ULT-13
title: Add and remove milestones from the Backlog board
status: In Progress
assignee:
  - '@ultimate'
created_date: '2026-12-05T20:34:32Z'
updated_date: '2026-12-06T02:16:26Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 13000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: another one for milestones.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Started on 2026-12-06 with ULT-12 in one branch, because both write from the same board surface and share the write plumbing. The CLI route is `backlog milestone add <name>` and `backlog milestone remove <name> --task-handling clear|keep|reassign`, so the removal asks what happens to the tasks in the milestone. The branch assesses the UI and the semantics first.

Decision from the user: removing a milestone keeps its tasks as orphans. CLI: `backlog milestone remove <name> --task-handling keep`, which archives the milestone file and leaves each task's milestone value as it is. The board renders such a task without an error and drops the removed milestone from the milestones list. The confirm step says that the tasks stay and become orphans.
<!-- SECTION:NOTES:END -->

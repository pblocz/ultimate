---
id: ULT-12
title: Add and remove tasks from the Backlog board
status: In Progress
assignee:
  - '@ultimate'
created_date: '2026-12-05T20:34:32Z'
updated_date: '2026-12-06T02:16:23Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 12000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: create tasks for adding and removing tasks from the backlog board.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Started on 2026-12-06 with ULT-13 in one branch, because both write from the same board surface and share the write plumbing. Brief is with the branch; it assesses first and writes its acceptance criteria after the research.

Decision from the user: removing a task on the board means archive (`backlog task archive <taskId>`), which is reversible and keeps the ID and the links. The board offers no permanent delete. The UI controls follow the app's existing patterns, and the branch reports the choice instead of asking.
<!-- SECTION:NOTES:END -->

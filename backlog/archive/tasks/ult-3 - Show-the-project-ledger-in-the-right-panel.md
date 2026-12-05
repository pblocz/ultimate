---
id: ULT-3
title: Show the project ledger in the right panel
status: To Do
assignee: []
created_date: '2026-12-05T18:37:23Z'
updated_date: '2026-12-05T18:54:42Z'
labels:
  - ui
  - ledger
dependencies: []
priority: low
type: feature
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The ledger is markdown in /repo/src/backlog, so reading it today means watching files. The browser board is unauthenticated and must not be exposed on the tailnet. A read-only panel that reads the same files is the view that works on a phone.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A panel lists the tasks in /repo/src/backlog grouped by status, with id, title, labels and priority
- [ ] #2 Opening a task shows its description, acceptance criteria, plan and notes
- [ ] #3 The panel writes nothing
- [ ] #4 The panel follows the files on change without a restart
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Rejected by the user: they never asked for a side panel for the ledger. The browser board stays unexposed because it is unauthenticated, and a panel is not wanted. Archived so it leaves the board while the reason stays.

Correction: a side panel is one option again. The user now asks for an exploration of the best way to visualize the backlog, a side panel or a full surface. What was wrong with this task was creating it without being asked, not the panel itself. See ULT-5.
<!-- SECTION:NOTES:END -->

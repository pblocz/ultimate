---
id: ULT-36
title: Show dependency and subtask IDs as links in a task
status: To refine
assignee: []
created_date: '2026-12-06T14:10:38Z'
updated_date: '2026-12-06T16:29:36Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 44000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Open a task from its dependencies and subtasks. The user's words: "fix the display of dependencies, I can see Dependencies ULT-34.5, ULT-34.7 as text in one task, without links".

The detail view joins the IDs of the dependencies into one paragraph, and the same for the subtasks. Each ID should open that task, the way a task ID in a message does today.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each dependency ID in a task detail view is a link that opens that task.
- [ ] #2 Each subtask ID in a task detail view is a link that opens that task.
- [ ] #3 An ID the ledger does not hold stays plain text and says the ledger does not list it.
- [ ] #4 Back from a task opened by a link returns to the task you came from.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

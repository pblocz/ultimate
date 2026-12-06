---
id: ULT-26
title: Start a refinement or implementation branch for a task from the board
status: To Do
assignee: []
created_date: '2026-12-06T02:29:12Z'
updated_date: '2026-12-06T14:15:58Z'
labels:
  - ui
  - ledger
  - coding-workflow
milestone: m-0
dependencies:
  - ULT-34.3
  - ULT-34.5
priority: medium
ordinal: 26000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "add a button in the backlog surface on each on the card overview of the card details on a task to create a branch for that task. Basically the workflow I want is instead of having to ask or write a task, I will go to the board and just select one of the tasks and say start branch and that will shoot the start branch pointing to that card."

Rescoped in the scoped task workflow (ULT-34, branch #17425): "Later when we pick the automated flow for backlog and the button to start agent, it should bring this to a new branch and refine it there."

The button is on the task, in the card overview and in the detail view. It starts the branch that the task's status needs:
- a `To refine` task starts a refinement branch;
- a `To implement` task starts an implementation branch.

The branch carries the task as its `task` parameter (ULT-34.5). A refinement branch uses the refinement skill (ULT-34.3).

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
Rescoped in #17425: part of ULT-34. Cannot become a child, because backlog task edit has no --parent option.

Archived in #17425: replaced by ULT-34.10, a child of ULT-34 with the same content.
<!-- SECTION:NOTES:END -->

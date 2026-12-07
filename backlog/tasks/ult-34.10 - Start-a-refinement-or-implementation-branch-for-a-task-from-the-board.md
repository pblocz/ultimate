---
id: ULT-34.10
title: Start a refinement or implementation branch for a task from the board
status: To refine
assignee: []
created_date: '2026-12-06T14:15:57Z'
updated_date: '2026-12-07T18:05:09Z'
labels:
  - ui
  - ledger
  - coding-workflow
milestone: m-0
dependencies:
  - ULT-34.3
  - ULT-34.5
  - ULT-46
  - ULT-64
parent_task_id: ULT-34
priority: medium
ordinal: 47000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (ULT-34). Replaces ULT-26, which is archived, so that the task is a child of ULT-34.

The user's words: "add a button in the backlog surface on each on the card overview of the card details on a task to create a branch for that task. Basically the workflow I want is instead of having to ask or write a task, I will go to the board and just select one of the tasks and say start branch and that will shoot the start branch pointing to that card."

From branch #17425: "Later when we pick the automated flow for backlog and the button to start agent, it should bring this to a new branch and refine it there."

The button is on the task, in the card overview and in the detail view. It starts the branch that the task's status needs:
- a `To refine` task starts a refinement branch;
- a `To implement` task starts an implementation branch.

The branch carries the task as its `task` parameter (ULT-34.5). A refinement branch uses the refinement skill (ULT-34.3).

A branch that the board starts gets its folder through `startBranch`'s `path`, and the board can list the folders with the `branchFolders` action (ULT-46). Which folder a task maps to is a question for this task's refinement. Added in #39793 with the user's approval (messages 560, 564).

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

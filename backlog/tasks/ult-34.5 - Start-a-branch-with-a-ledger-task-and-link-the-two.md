---
id: ULT-34.5
title: Start a branch with a ledger task and link the two
status: To refine
assignee: []
created_date: '2026-12-06T14:04:21Z'
updated_date: '2026-12-06T22:27:40Z'
labels:
  - workflow
milestone: m-0
dependencies:
  - ULT-34.1
  - ULT-34.4
parent_task_id: ULT-34
priority: medium
type: feature
ordinal: 39000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decision 6).

Outcome: a branch can start with `task: ULT-n`. The backlog extension checks the task's status, moves a `To implement` task to `In progress`, and records the link on the branch and in the task.

Known scope:
- Uses the branch parameter point from ULT-34.4.
- A refinement branch starts from a `To refine` task, and an implementation branch starts from a `To implement` task.
- The landing gate (ULT-34.7) and ULT-34.9 read this link to find the task that a submission lands.
- This takes over the "lander names the task" part of the archived ULT-4.

Refine this task before implementation.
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
Constraint from ULT-34.4 (approved 2026-12-06, #35301): `coding-workflow` records the parsed settings in the fork transaction, then emits `coding-workflow.branch-started`. A backlog write that links a branch to a task must run in a reactor on that event, not in `parse` or `apply`. `parse` runs once for each call.
<!-- SECTION:NOTES:END -->

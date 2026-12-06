---
id: ULT-34.2
title: Rewrite the ledger skill for the refine, implement and audit flow
status: To Do
assignee: []
created_date: '2026-12-06T14:04:20Z'
updated_date: '2026-12-06T14:25:24Z'
labels:
  - workflow
milestone: m-0
dependencies:
  - ULT-34.1
  - ULT-34.3
parent_task_id: ULT-34
priority: high
type: docs
ordinal: 36000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decisions 2 to 7 and 12).

Outcome: the `ledger` skill describes the new flow, and agents follow it.

Known scope:
- The flow from idea to `Done`, with the role of each status.
- The Definition of Ready (decision 5) as the task format.
- Scope changes during the work go to the user as asks, and the answer is recorded in the task.
- Where decisions go: one task's decisions in that task, lasting decisions in `docs/` and `AGENTS.md`.
- Write the format at about 80% of ASD-STE100: one requirement in each criterion, one name for each thing, non-goals as commands.

ULT-31 moves this skill into the backlog extension after this task.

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
Depends on ULT-34.3 (#17425): the ledger skill refers to the refinement skill for the task format instead of repeating it.
<!-- SECTION:NOTES:END -->

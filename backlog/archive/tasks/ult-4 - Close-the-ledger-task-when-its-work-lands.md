---
id: ULT-4
title: Close the ledger task when its work lands
status: To Do
assignee: []
created_date: '2026-12-05T18:37:23Z'
updated_date: '2026-12-06T14:15:58Z'
labels:
  - coding-workflow
  - ledger
  - workflow
milestone: m-0
dependencies:
  - ULT-34.5
  - ULT-34.7
priority: low
type: enhancement
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A landing is the moment the durable record must match the code. Nothing checks the ledger today, so a task can stay In Progress after its work lands and the record rots.

Rescoped in the scoped task workflow (ULT-34, branch #17425). The branch-task link (ULT-34.5) and the landing gate (ULT-34.7) already name the task that a submission lands. This task keeps the rest: when the work lands, the task closes with its evidence, and the ledger and the code agree.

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
The user's words: another task can be the landing integration, so there is an automated process when landing something on the task. But that is really not necessary, as the project has no automated landing today.

Rescoped in #17425: part of ULT-34. Cannot become a child, because backlog task edit has no --parent option.

Archived in #17425: replaced by ULT-34.9, a child of ULT-34 with the same content.
<!-- SECTION:NOTES:END -->

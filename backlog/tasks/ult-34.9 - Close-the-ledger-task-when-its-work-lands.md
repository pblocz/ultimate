---
id: ULT-34.9
title: Close the ledger task when its work lands
status: To refine
assignee: []
created_date: '2026-12-06T14:15:57Z'
updated_date: '2026-12-06T16:29:36Z'
labels:
  - coding-workflow
  - ledger
  - workflow
milestone: m-0
dependencies:
  - ULT-34.5
  - ULT-34.7
parent_task_id: ULT-34
priority: low
type: enhancement
ordinal: 46000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (ULT-34). Replaces ULT-4, which is archived, so that the task is a child of ULT-34.

A landing is the moment the durable record must match the code. Nothing checks the ledger today, so a task can stay In Progress after its work lands and the record rots.

The branch-task link (ULT-34.5) and the landing gate (ULT-34.7) already name the task that a submission lands. This task keeps the rest: when the work lands, the task closes with its evidence, and the ledger and the code agree.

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
From ULT-4. The user's words: another task can be the landing integration, so there is an automated process when landing something on the task. But that is really not necessary, as the project has no automated landing today.
<!-- SECTION:NOTES:END -->

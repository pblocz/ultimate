---
id: ULT-4
title: Make a landing report the ledger task
status: To Do
assignee: []
created_date: '2026-12-05T18:37:23Z'
updated_date: '2026-12-05T18:54:47Z'
labels:
  - coding-workflow
  - ledger
milestone: m-0
dependencies: []
priority: low
type: enhancement
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A landing is the moment the durable record must match the code. Nothing checks the ledger today, so a task can stay In Progress after its work lands and the record rots. The lander should name the task it lands and what state it is in.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A landing report names the ledger task id and status, or says the work has no task
- [ ] #2 A landing warns when its task is still In Progress
- [ ] #3 A landing outside /repo/src is unaffected
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The user raised this idea independently: an automated process when landing something on the task. They also said it is not really necessary, because the project has no automated landing today. The acceptance criteria above came from an earlier report, not from the user; confirm or reset them when the task is taken.
<!-- SECTION:NOTES:END -->

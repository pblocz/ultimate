---
id: ULT-4
title: Make a landing report the ledger task
status: To Do
assignee: []
created_date: '2026-12-05T18:37:23Z'
labels:
  - coding-workflow
  - ledger
dependencies: []
priority: medium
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

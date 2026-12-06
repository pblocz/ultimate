---
id: ULT-34.3
title: Add a refinement skill that ends with an approval ask
status: To Do
assignee: []
created_date: '2026-12-06T14:04:20Z'
updated_date: '2026-12-06T14:25:24Z'
labels:
  - workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: high
type: feature
ordinal: 37000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decisions 3 to 5).

The user's words: "the workflow I was thinking is to have a dedicated skill later for refinement, so I can start a dedicated refinement conversation." And: "The conclusion of this branch should be the movement from refinement to to implement. This can be just an ask so the user just needs to click a button."

Outcome: a refinement skill turns a `To refine` task into a task that meets the Definition of Ready. It ends with an ask card, and the user's click moves the task to `To implement`.

Known scope:
- The refinement conversation reads the system and writes no code.
- It splits a task that does not fit the size into separate tasks or children, with the user's approval.
- ULT-20 (Plannotator plan review) may later give a better approval surface.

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
Decided in #17425: build this skill first, with skill-creator. The skill carries the refined-task format (ULT-34 decision 5). Test cases are real ideas: ULT-34.1, ULT-34.2 and one older idea; the user's review of each refined task is both its approval and the skill's evaluation. Until ULT-34.1 lands, the approval ask records the approval in the task, because the To implement status does not exist yet.
<!-- SECTION:NOTES:END -->

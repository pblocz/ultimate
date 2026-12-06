---
id: ULT-35
title: Mark subtasks and dependencies on a Backlog card
status: To refine
assignee: []
created_date: '2026-12-06T14:10:33Z'
updated_date: '2026-12-06T16:29:36Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 43000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Show on a card that its task has subtasks or dependencies. The user's words: "As a follow up task I would like to add to the cards to show if it has subtasks or dependencies."

Today a card shows the task ID, the priority, the title, the labels, the acceptance criteria count and the milestone. Nothing on the card says that the task is a parent or that it waits on another task. The task read behind the board already returns both lists, `subtasks` and `dependencies`, so the board holds the data it needs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A card whose task has subtasks shows a mark with the number of subtasks.
- [ ] #2 A card whose task has dependencies shows a mark with the number of dependencies.
- [ ] #3 A task with neither shows no mark.
- [ ] #4 A screen reader reads each mark as text that names what it counts.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

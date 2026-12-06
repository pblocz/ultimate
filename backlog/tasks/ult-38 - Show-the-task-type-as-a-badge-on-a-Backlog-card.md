---
id: ULT-38
title: Show the task type as a badge on a Backlog card
status: To refine
assignee: []
created_date: '2026-12-06T14:26:14Z'
updated_date: '2026-12-06T16:29:37Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 48000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Show the type of a task on its card. The user's words: "add a task also for showing the type of card on the board, right now there is no badge for that".

The ledger keeps a type for each task: bug, feature, enhancement, task, chore, docs, spike or epic. A card shows the ID, the priority, the title, the labels, the acceptance criteria count and the milestone. It shows no type. The board read returns no type either, so the field does not reach the card today.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A card shows the type of its task as a badge.
- [ ] #2 A card whose task has no type shows no badge.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

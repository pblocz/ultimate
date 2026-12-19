---
id: ULT-175
title: Sort the Backlog board newest first by default
status: To refine
assignee: []
created_date: '2026-12-19T16:00:15Z'
updated_date: '2026-12-19T16:13:07Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
type: feature
ordinal: 210000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "switch the sort of the board and make it sort by newest by default. Right now it is sorted in old to new and with the backlog growing it is hard to find the latest done tasks".

The board shows the tasks in the ledger's order, as `backlog task list --json` returns them (`extensions/backlog/server.ts`, the board read; `matchingTasks` in `extensions/backlog/web.tsx`). There is no sort control today. The list runs old to new, so the latest Done tasks sit at the bottom of a growing column.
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
Refinement in progress, #322419

Decision 1 (user, answered message 3159): a task's "newest" order is its last change date (`updatedAt` in `backlog task list --json`), with the most recently changed task first. The user chose this over the creation date and over the task ID. So the task changed or closed most recently sits at the top of its column, Done included. The board read passes the last change date through to the board task; a task whose ledger has no last change date falls back to its creation date. The creation date stays out of the order, except as that fallback.
<!-- SECTION:NOTES:END -->

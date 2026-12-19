---
id: ULT-176
title: The Subtasks section of a task detail shows [object Object]
status: To refine
assignee: []
created_date: '2026-12-19T16:01:11Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
type: bug
ordinal: 211000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "Create a bug for the subtask section of the board". Screenshot on a phone: the task details of ULT-151, "Clean up unused code and features", show `[object Object], [object Object], [object Object]` under the heading "Subtasks".

Cause: `backlog task view --json` returns each subtask as an object `{id, title}`. `extensions/backlog/refs.ts` declares `TaskDetail.subtasks` as `string[]`, and `extensions/backlog/web.tsx` line 1197 renders `task.subtasks.join(', ')`. Joining the objects gives one `[object Object]` for each subtask. ULT-151 has three subtasks: ULT-151.1, ULT-151.2 and ULT-151.3.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

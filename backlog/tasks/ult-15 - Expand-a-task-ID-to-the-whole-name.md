---
id: ULT-15
title: Expand a task ID to the whole name
status: To Do
assignee: []
created_date: '2026-12-05T21:10:53Z'
updated_date: '2026-12-05T21:34:14Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 15000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: add a task to expand a task ID to the whole name.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every place in the Backlog surface that shows a task ID also gives that task's title: the card, the detail header, the dependency list and the subtask list.
- [ ] #2 The title comes from the board data the surface already holds, so an expansion makes no extra CLI call.
- [ ] #3 A task ID that the ledger does not hold shows the ID alone, with no invented title.
- [ ] #4 The ID stays readable as an ID. No place replaces the ID with the title.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Decide the trigger for the expansion, from the three options: the title shows inline, on hover, or on click. The card and the detail header already show the ID and the title together, so this step covers the lists that show bare IDs.
2. Read the task titles from the board data that the surface already holds, so an expansion makes no extra CLI call.
3. Show the title in the dependency list and the subtask list of the task detail. Keep the ID readable in each row.
4. Keep the ID alone where the ledger holds no such task, and add no fallback title.
5. Verify in the running board: a task with a dependency and a subtask shows both titles, and the card and the detail header still match.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Research for the criteria (conversation #8512): the card shows the ID and the title (extensions/backlog/web.tsx:171-176), and the detail header shows the ID and then the title (web.tsx:325-336). The task detail renders the dependency list and the subtask list as bare IDs joined with commas (web.tsx:404-412). Those two rows are the place where a person sees an ID and no name.

Open design question, not decided: what triggers the expansion. Inline title, hover, or click. The plan decides it in step 1.
<!-- SECTION:NOTES:END -->

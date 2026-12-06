---
id: ULT-27
title: Add swim lanes to the Backlog board
status: To Do
assignee: []
created_date: '2026-12-06T11:42:57Z'
updated_date: '2026-12-06T14:10:53Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 27000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Group the board tasks into lanes by milestone. The user's words: "I agree as a start on swimlanes by milestones with a toggle to show all or grouped for now."

Today the board shows one grid of status columns. This work adds a second view with one lane for each milestone, and a switch between the two views.

## Non-goals

- Do not make a lane from a label, a priority, an assignee, a task type or a project.
- Do not nest lane groupings.
- Do not change how a task gets its milestone.

## Decisions

1. The lane comes from the milestone, because the board already reads the milestones and the ledger uses m-0 to m-3.
2. The board offers two views, "All tasks" and "Milestone", as the Backlog.md board does.
3. A task without a milestone goes into a lane named "Tasks without milestone".

The follow-ups are ULT-35, a mark on a card that says its task has subtasks or dependencies, and ULT-36, dependency and subtask IDs as links.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The board offers a view switch with two choices, All tasks and Milestone.
- [ ] #2 In the Milestone view each lane is one milestone of the ledger, in the ledger order.
- [ ] #3 A task without a milestone appears in one lane named Tasks without milestone.
- [ ] #4 Each lane shows the status columns with the number of cards in each column for that lane.
- [ ] #5 A task whose milestone the ledger no longer lists sits in a lane for that ID, marked as a reference the ledger does not list.
- [ ] #6 The board keeps the chosen view while the surface is open, and writes nothing to the ledger when the view changes.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

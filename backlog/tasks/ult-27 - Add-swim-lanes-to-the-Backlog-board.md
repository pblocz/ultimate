---
id: ULT-27
title: Add swim lanes to the Backlog board
status: To refine
assignee: []
created_date: '2026-12-06T11:42:57Z'
updated_date: '2026-12-06T16:29:33Z'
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
Group the board columns into swimlanes by milestone. The user's words: "I agree as a start on swimlanes by milestones with a toggle to show all or grouped for now."

Today the board shows one grid of status columns, with the Milestones list below it. The Milestones list below the board stays as it is. This work adds a toggle to the board. Off, the board shows the tasks as it does today. On, the columns split into swimlanes, one for each milestone.

## Lanes

- One lane for each milestone of the ledger, in the order of the Milestones list below the board.
- One lane named "Tasks without milestone".
- One lane named "Stale milestones", for the tasks whose milestone the ledger does not list.

## Decisions

1. The lane comes from the milestone. Grouping by label, priority, assignee, type or project is not part of this work. A later grouping adds its own lane source.
2. The toggle sits on the board, and the surface keeps its choice while it is open.
3. The Milestones list below the board does not change.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The board has a toggle that turns the milestone grouping on and off.
- [ ] #2 With the toggle off, the board shows the tasks as it does today.
- [ ] #3 With the toggle on, the columns split into one lane for each milestone of the ledger, in the order of the Milestones list below the board.
- [ ] #4 A task without a milestone sits in a lane named Tasks without milestone.
- [ ] #5 A task whose milestone the ledger does not list sits in a lane named Stale milestones.
- [ ] #6 Each lane shows the four status columns with the number of cards in each column of that lane.
- [ ] #7 The Milestones list below the board is unchanged, in both states of the toggle.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

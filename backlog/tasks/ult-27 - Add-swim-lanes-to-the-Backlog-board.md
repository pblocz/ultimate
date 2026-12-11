---
id: ULT-27
title: Add swim lanes to the Backlog board
status: To refine
assignee: []
created_date: '2026-12-06T11:42:57Z'
updated_date: '2026-12-09T19:37:13Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 27000
complexity: 2
effort: 3
uncertainty: 3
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 39a72a86

Origin: #16463, "Add a task to add swim lanes to the backlog board", and #18269, "ok, lets refine the swim lane one. I agree as a start on swimlnaes by milestones with a toggle to show all or grouped for now." Created in b552689c2. Siblings: none.

Record: type feature; refinement updates the existing criteria, and there is no plan; no open points in the task.

Estimate: complexity 2, effort 3, uncertainty 3; one branch.
- The change stays in `extensions/backlog/`: `web.tsx`, one new test under `test/web/`, and the extension `README.md`. The description already settles the grouping source and the three lane kinds; the toggle's first state is open.

Claims tested:
- "Today the board shows one grid of status columns, with the Milestones list below it.": holds. Evidence: `sed -n '342,390p' extensions/backlog/web.tsx` prints the `statuses.map` column sections, then `<Milestones items={milestones} …>` at line 388.
- "This work adds a toggle to the board.": holds. Evidence: `grep -nE 'toggle|Toggle|Switch' extensions/backlog/web.tsx` exits 1 with no output, and `web/src/components/ui/switch.tsx:36` exports `Switch`, which the extension does not import.
- "The Milestones list below the board stays as it is.": holds. Evidence: `grep -n 'function Milestones' extensions/backlog/web.tsx` prints `116:function Milestones(`.
- "in the order of the Milestones list below the board": holds. Evidence: the list and the columns read one array, `board.milestones`, filled at `extensions/backlog/server.ts:436` from `backlog milestone list --show-completed --plain` at line 423.
- "A task whose milestone the ledger does not list": holds. Evidence: `milestoneOf` at `extensions/backlog/web.tsx:110` returns `missing: true` for an ID that the list does not hold.
- "Each lane shows the four status columns": holds today. Evidence: `backlog/config.yml` lists four statuses and `grep -rh '^status:' backlog/tasks/*.md` prints only `To refine` and `Done`; `extensions/backlog/server.ts:431` adds to the four every status a task holds, so a task in an unlisted status makes a fifth column.
- Title: claims more than the description, because "swim lanes" names no grouping and the description limits the lanes to the milestone.

Paths checked: `extensions/backlog/web.tsx`, `extensions/backlog/server.ts`, `extensions/backlog/refs.ts`.

Context:
- Today: the board renders one row of status columns, each with a count badge and its task cards, then the Milestones section with a progress row per milestone. The surface keeps the open task ID across a close and an open with `useExtensionUiState('selected')` at `extensions/backlog/web.tsx:611`.
- related: ULT-14, the same `extensions/backlog/web.tsx` board work, with a different outcome (edit a task from the board).
- related: ULT-12, the same board columns and cards in `extensions/backlog/web.tsx` and `extensions/backlog/server.ts`, with a different outcome (add and remove tasks from the board).
- Milestone: m-0; it fits, because ULT-14 and ULT-12 in it share the owner folder `extensions/backlog` and the board subject.

Questions for the user:
- Which state does the board start in when the surface opens, grouped or ungrouped? Decision 2 says only that the surface keeps its choice while it is open, and `useExtensionUiState` keeps a surface choice past a close, so the facts do not settle the first state.

Not checked: the lanes' rendering and the toggle's behaviour, because a test needs a rendered board, and `test/web` renders the surface to a string without a DOM.
<!-- SECTION:NOTES:END -->

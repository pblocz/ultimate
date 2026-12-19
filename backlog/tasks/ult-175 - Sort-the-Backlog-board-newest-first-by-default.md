---
id: ULT-175
title: Sort the Backlog board newest first by default
status: To refine
assignee: []
created_date: '2026-12-19T16:00:15Z'
updated_date: '2026-12-19T16:21:53Z'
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

Refinement in progress, #322419

Decision 2 (user, answered message 3171): the user approved the mock and the behavior of the sort control. The board gets a `Sort tasks` choice in the filter row, after the `Milestone filter` and before the task count. It reuses the native select that the milestone filter uses, with two options, `Newest first` (initial) and `Oldest first`. The choice sorts every status column, and on a phone the column of the chosen tab. The chosen direction stays after the surface closes, like the chosen tab and the folded columns; the first open reads `Newest first`. The mock files are `/home/node/refine/ULT-175/mock.html` and the two screenshots `ULT-175-mock-desktop.png` and `ULT-175-mock-phone.png`.

Refinement in progress, #322419

Refinement review of Draft 1 (independent `refinement-review` subagent, read-only) resolved. Findings and results:
- Evidence gap 1: criterion 5 could not tell a passed-through date from a fixed one. Fixed: the criterion (now 6) names a scripted list of two tasks, one changed and one with a null last change date.
- Evidence gap 2: criteria 3 and 7 did not name a fixture order different from the sort orders, and criterion 7 checked the counts, which the change does not alter. Fixed: criteria 3 and 8 now name a board whose task dates differ from the ledger order; criterion 8 drops the count clause.
- Evidence gap 3: the choice to keep an expanded column expanded had no check. Fixed: new criterion 4 checks that an expanded column stays expanded when the sort changes.
- Evidence gap 4: criterion 6 did not say what a reopen keeps. Fixed: criterion 7 names a new render with empty component state and the kept stored UI state.
- Evidence gap 5: mock file names differed between the draft and the notes, and the images are not attached yet. Fixed: both use `board-sort-desktop.png` and `board-sort-phone.png`; the images are attached under those names after approval, as `ledger-write.md` requires.
- Documentation gap: the README paragraph on the `board` action lists what a task carries and omits the new dates. Fixed: criterion 10 now names the description of a board task and the two dates.
- Gap 1 (tasks with equal dates): answered as a sensible choice. The sort is stable, so equal dates keep the ledger order in both directions; one clause in Choices I made.
- Gap 2 (phone column): answered. Decision 2 covers the phone column, which uses the same column render. No change.
- Too much 1 (call order in Approach): Fixed, removed.
- Too much 2 (class names in Approach): Fixed, removed; the mock fixes the look.
- Too much 3 (internal layering choice): Fixed, removed; criterion 6 fixes the contract.
- Too much 4 (equal dates): Fixed, kept as one clause in Choices I made only.
- No finding needed a user decision. No criterion uses a post-landing check.
<!-- SECTION:NOTES:END -->

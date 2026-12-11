---
id: ULT-86
title: Refactor the Backlog board to work with many tasks
status: Done
assignee: []
created_date: '2026-12-11T01:55:59Z'
updated_date: '2026-12-11T14:16:16Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 101000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: refactor view to work with big numbers of tasks. We are now in 80 tasks, the board can't fold or filter so it is very hard to read.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The board shows a filter field and a milestone choice above the columns, and the number of matching tasks against the total. Check: `pnpm test extensions/backlog/`.
- [x] #2 A word in the field shows only the tasks whose ID, title, a label or the milestone title holds it; with two words a task must hold both; Escape clears the field. Check: `pnpm test extensions/backlog/`.
- [x] #3 The milestone choice offers `All milestones`, every milestone of the ledger and `No milestone`; a choice shows its tasks only, and `All milestones` shows every task again without clearing the text. Check: `pnpm test extensions/backlog/`.
- [x] #4 A column holds at most 6 cards and then `show N more`, which reveals its remaining cards; a filter change returns it to 6; each column header and each tab counts the matching tasks it holds. Check: `pnpm test extensions/backlog/`.
- [x] #5 A column folds to a 34 px strip with its name and count, and unfolds again; the other columns take the free width. Check: `pnpm test:e2e extensions/backlog/` with screenshots.
- [x] #6 At 390 px the board shows one status column and a row of status tabs with a count each; a tab shows its column, and the tab row stays at the top while the column scrolls. Check: `pnpm test:e2e extensions/backlog/` with a screenshot.
- [x] #7 A card shows its ID, priority, title, labels and meta line as it does today; a card whose status can start a branch shows the branch icon in its ID row after the priority, which opens the Start branch dialog of that task, and its card body still opens the task details. Check: `pnpm test extensions/backlog/`.
- [x] #8 The chosen tab and the folded columns stay after the surface closes and opens again; the filter is empty again; a return from the task details keeps the filter. Check: `pnpm test:e2e extensions/backlog/`.
- [x] #9 The detail view and the Milestones section look and work as today. Check: `pnpm test extensions/backlog/` and the e2e screenshots.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

The board draws every task of the ledger in one row of status columns, one column for each status of the ledger, in ledger order. The ledger holds 100 tasks now, so there are four columns: To refine, To implement, In progress and Done.

At desktop width the page is about 8,700 px tall. At 390 px the columns stack and the page is 13,916 px, so the Done column starts about 7,100 px below the top. Nothing on the board narrows the list, no column can be closed, and on a phone you must scroll past every card of a status to reach the next status.

**Why:** "refactor view to work with big numbers of tasks. We are now in 80 tasks, the board can't fold or filter so it is very hard to read." And: "mobile is where it's very hard to use because in mobile you need to scroll through each section to get to the end... So this is where a lot of the ergonomics of this need to focus."

### Outcome

The board opens on a short page at both widths: a filter row, at most 6 cards in each column, columns that fold, and on a phone a row of status tabs that shows one column at a time. The To refine column falls from 6,540 px to about 800 px.

### Approach

The board read already holds the labels, the milestone and the priority of every task, so the filter, the limit and the fold run in the browser and the server does not change.

| Phone, 390 px | Desktop |
| --- | --- |
| ![The board at phone width](../assets/ult-86/board-phone.png) | ![The board at desktop width](../assets/ult-86/board-desktop.png) |

- **Filter row** above the columns: a text field and a milestone choice. The text matches a task ID, a title, a label and the milestone title. Several words must all match. Escape clears the field. On the right, the number of matching tasks against the total: `12 of 100 tasks`.
- **Milestone choice:** `All milestones`, each milestone in the order of the Milestones section, then `No milestone`. It clears only the milestone choice; the text stays.
- **Counts:** the column headers and the tabs count the tasks that match the filter. They never count only the cards on screen, so a column of 47 with 6 cards on screen reads 47.
- **Columns:** each column shows 6 cards, then `show N more`, which reveals the remaining cards of that column in place. A column returns to 6 cards when the filter changes.
- **Fold:** the header holds a fold control. A folded column is a 34 px strip with its name set vertically and its count; the open columns take the free width. Nothing is folded at first.
- **Card:** it keeps every part it has today: the ID, the priority, the title, the labels, and the meta line with the acceptance criteria count, the subtask and dependency marks and the milestone. The Start branch button on its own row becomes an icon button in the ID row, after the priority. It opens the same dialog and keeps its accessible name `Start branch for ULT-86`. Only a card whose status can start a branch shows it, as today, and its target is at least 28 px.
- **Phone** (below 42rem of container width, the breakpoint the columns use today): the filter row, then a row of status tabs with a count each, then the column of the chosen status. The tab row stays at the top while the column scrolls. The first status is chosen on the first open. The board never switches tab on its own: a filter that matches nothing in the shown status leaves it empty, and the counts on the other tabs say where the matches are.
- **State:** the chosen tab and the folded columns are durable UI state of the surface, as the open task is today. The filter clears when the surface closes. A return from the task details keeps the filter and the expansion that shows the card it returns to.

The look values are in the two mocks: the 34 px folded strip, the 6 cards, the tab row, the filter row and the card with the icon after the priority.

### Scope

**Size:** one branch, `extensions/backlog`.

**Non-goals:**
- Do not change the task detail view, the Milestones section or the ledger writes.
- Do not group the cards into lanes by milestone or by anything else. ULT-27 owns the milestone lanes.
- Do not change the order of the cards: they keep the ledger's order.
- Do not change the server read or the board data model.
- Do not remove a mark, a label or a chip that the card draws today.

**Files:**
- `extensions/backlog/web.tsx`: the filter row, the limit, the fold, the tabs and the card.
- `extensions/backlog/README.md`: the board section.
- `extensions/backlog/test/web/board.test.ts`: the filter, the counts, the limit and the card.
- `extensions/backlog/test/e2e/board-layout.test.ts`: the fold, the tabs and the scroll, at 1280 px and at 390 px.

**Related tasks:**
- ULT-27 Add swim lanes to the Backlog board: it groups the same cards by milestone. Its lane headers can reuse this fold control.
- ULT-35 Mark subtasks and dependencies on a Backlog card: it added the marks to the card's meta line, which this card keeps.

### Decisions

1. The board keeps its columns, and the work adds a filter row, a limit per column, folded columns and, on a phone, status tabs. [user]
2. A phone shows one status at a time, through a row of status tabs with a count each. [user]
3. The card keeps today's parts, and the Start branch button becomes a small icon in the ID row, after the priority. [user]
4. The filter row holds a text field and a milestone choice, and the text also matches a label and the milestone title. [user]

### Choices I made

- Six cards per column, from the mock: the To refine column is about 800 px tall instead of 6,540 px, and the whole page is about 1,100 px instead of 8,700 px.
- `show N more` expands that column in place, with no second page and no dialog, and a filter change returns the column to 6 cards.
- Nothing is folded at first. The limit already keeps the page short, so folding is a choice the user makes.
- The fold control belongs to the wide layout. On a phone the tabs are the way to hide a column.
- The chosen tab and the folded columns persist, the filter does not: a stale filter would hide tasks for a reason the user no longer sees.
- The board never switches tab on its own when a filter matches nothing in the shown status: the counts on the other tabs show where the matches are.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-11 in #110557.

The mock of each approved visual is in `assets/ult-86/`: `board-desktop.png` and `board-phone.png`. The HTML sources that rendered them were made in this refinement and are not part of the task.

Rejected: dropping the labels and the Start branch row to make a compact card (72 to 90 px), because the user wanted today's card with the branch action moved into the ID row.
Rejected: a status dropdown on a phone instead of a tab row, because the counts of the other statuses would be hidden until a tap.
Rejected: keeping the stacked columns on a phone and folding them by hand, because the other statuses stay behind the open column.
Rejected: a filter row with a label choice, because the ledger holds about 40 labels and most sit on one task; typing a label name reaches the same tasks.
Rejected: replacing the columns with a dense list, because the board's columns stay.

Facts measured on the running host on 2026-12-11, before the approval: the board was 8,671 px tall at 1280 px and 13,916 px tall at 390 px; the To refine column held 47 cards at 6,944 px; a card was 139 to 160 px tall in a 200 px column.

One refinement review ran before this approval. It found no blocking gap; its minor points are settled in the draft: a filter change returns a column to 6 cards, `All milestones` clears only the milestone choice, and the mocks are attached.

Implemented on branch `ultimate/2d418b-117194`, src commit `dda47b84b` (parent commit `0192747`).

Changed files, all in `extensions/backlog/`: `web.tsx`, `README.md`, `test/web/board.test.ts` (new), `test/e2e/board-layout.test.ts` (new).

Evidence:
- `pnpm check` passes (formatting, lint, types, dependency graph, Pi couplings).
- `pnpm test extensions/backlog/` passes: 76 tests, 5 of them new in `test/web/board.test.ts`.
- `pnpm test:e2e extensions/backlog/` passes: 26 tests, 2 of them new in `test/e2e/board-layout.test.ts`. Run with `BACKLOG_SHOTS=<dir>` to get `board-desktop.png`, `board-desktop-folded.png`, `board-phone.png` and `board-phone-done.png`.
- Measured on that layout test: the folded strip is 34 px, the open columns widen by more than 40 px, the tab row sits at the frame's top after a scroll, the chosen tab and the fold survive a close and reopen of the surface, the filter does not, and a return from the task details keeps the filter.

Choices inside the approved plan: the phone draws no column header, since the approved phone mock goes from the tabs to the cards and the fold control belongs to the wide layout. The card body reserves the icon's width, so the title never runs under the branch control.

The whole suite was attempted twice. The failing files were server tests of other extensions that timed out (30 s) while another conversation ran its own suite in worktree `106929` on the same machine (load average 15); each of them passes alone. No test outside `extensions/backlog/` was touched.

Delivered screenshots, taken by `pnpm test:e2e extensions/backlog/` with `BACKLOG_SHOTS=<dir>` on src commit `dda47b84b`. Each one is the built feature, not a mock:

Desktop, 1280 px, thirteen tasks. Six cards in To refine, then `show 2 more`; the filter row counts `13 of 13 tasks`; each column header holds its count and its fold control; the first card of each status shows its priority and the branch icon after it.

![The board at desktop width](../assets/ult-86/built-board-desktop.png)

Desktop, 1280 px, Done folded. The strip is 34 px wide and holds the name and the count 3; To refine widened from 202 px to 281 px, and the other open columns with it.

![The board with Done folded](../assets/ult-86/built-board-desktop-folded.png)

Phone, 390 px. One status column, a row of status tabs with a count each, and the first status chosen. `To refine 8` is chosen, so the column shows its eight tasks and the first six cards.

![The board at phone width](../assets/ult-86/built-board-phone.png)

Phone, 390 px, Done chosen. The Done tab is the one marked, the To refine tab is not, and the column shows the three Done tasks. The Milestones section below the board looks as it does today.

![The board on a phone with Done chosen](../assets/ult-86/built-board-phone-done.png)

Task details, from the `board-writes` e2e, unchanged: the header with `Back to board`, the ID, the status, Archive, the title and the marks, then Description, Acceptance criteria, Definition of done, Notes and Comments.

![The task details](../assets/ult-86/built-detail-view.png)

The Milestones section, from the same e2e run, unchanged: each milestone row with its progress, `0/1 done`, and its bar, beside `New milestone`.

![The Milestones section](../assets/ult-86/built-milestones.png)

Correction to the folded screenshot above: I did not measure the exact width of To refine before and after the fold. The layout test asserts only that an open column widens by more than 40 px when Done folds, and that the strip is 34 px. Read `built-board-desktop-folded.png` as the proof that the open columns take the free width, not as a measurement of 281 px.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 4b43465dc13f030446f68a43a4cd183e89ac628d on main (#30170), 2 commits.

The Board now filters tasks by text and by milestone, counts the matches against all of them, shows six cards per column with `show N more`, folds a column into a 34 px strip, and below 42 rem shows one status behind tabs that count. The card keeps its parts and moves the Start branch control into its ID row. The new web tests and the new e2e layout test passed in the branch run, and the six delivered screenshots are in the task assets. The detail view and the Milestones section are unchanged. The audit covers evidence and scope only, and it does not claim a landing or a push.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-175
title: Sort the Backlog board newest first by default
status: Done
assignee: []
created_date: '2026-12-19T16:00:15Z'
updated_date: '2026-12-19T16:42:45Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The filter row has a select labelled `Sort tasks` after the `Milestone filter`, it offers `Newest first` and `Oldest first`, and a first open reads `Newest first`. Check: one fast test in `extensions/backlog/test/web/`: the `Sort tasks` select follows the milestone filter, lists those two options, and starts at `Newest first`.
- [x] #2 On a first open, each status column lists its matching tasks by last change date, the most recently changed task first. Check: one fast test in `extensions/backlog/test/web/`: with task dates that differ from the ledger order, the most recently changed card is first in each column.
- [x] #3 Choosing `Oldest first` reverses the order in every status column. Check: one fast test in `extensions/backlog/test/web/`: on a board whose task dates differ from the ledger order, after choosing `Oldest first`, each column draws its least recently changed card first.
- [x] #4 Changing the sort keeps a column that shows all its cards expanded. Check: one fast test in `extensions/backlog/test/web/`: after `show N more`, choosing `Oldest first` still shows every card of that column.
- [x] #5 A task without a last change date sorts by its creation date. Check: one fast test in `extensions/backlog/test/web/`: a task with a null last change date and a creation date between two other tasks' dates sits between them in the chosen order.
- [x] #6 The board read gives each board task the creation date and the last change date that the ledger list prints, with a null last change date for a task that never changed. Check: one fast test in `extensions/backlog/test/server.test.ts`: the `board` action returns both dates for a scripted list of two tasks, one changed and one with a null last change date.
- [x] #7 The chosen direction stays after the surface closes and opens again. Check: one fast test in `extensions/backlog/test/web/`: after choosing `Oldest first`, a reopen (a new render with the surface's component state empty and its stored UI state kept) reads `Oldest first` and keeps the oldest-first order.
- [x] #8 The filter, the six-card limit and `show N more` follow the chosen order. Check: one fast test in `extensions/backlog/test/web/`: with a filter word, a board whose task dates differ from the ledger order, and `Oldest first`, a column shows its first six matching tasks oldest first, and `show N more` reveals the rest in that order.
- [x] #9 The built board matches the approved mock at both widths: the `Sort tasks` select sits in the filter row after the milestone choice and before the task count, and at 390 px it wraps beside the milestone choice. Check: a screenshot of the built board at 1280 px and at 390 px, compared with `board-sort-desktop.png` and `board-sort-phone.png`.
- [x] #10 The extension README describes the sort in its board section and lists the two dates in its description of a board task: the choice's place in the filter row, `Newest first` on first open, the order by last change date with the creation date for a task without one, that the choice stays after the surface closes, and the creation date and last change date of a board task. Check: read `extensions/backlog/README.md`; the board section and the description of a board task hold those points.
- [x] #11 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The Backlog board lists the tasks of each status column in the ledger order, oldest first. The board has no sort control. With 203 tasks in the ledger, the Done column holds 165 tasks and its most recent work sits at the bottom, behind `show N more`.

**Why:** "switch the sort of the board and make it sort by newest by default. Right now it is sorted in old to new and with the backlog growing it is hard to find the latest done tasks." Success: the board opens on the most recently changed tasks, and a choice switches the board to oldest first.

### Outcome

The board opens with a `Sort tasks` choice that lists each column by last change date, the most recently changed task first; `Oldest first` reverses the order, and the choice stays after the surface closes.

### Approach

The board read carries the creation date and the last change date of each task from `backlog task list --json` to the board task. The board view adds a native select to the filter row, after `Milestone filter` and before the task count. The view sorts the matching tasks by last change date; a task with no last change date sorts by its creation date. The chosen direction is kept in the surface's durable UI state, as the chosen tab and the folded columns are.

The approved mock is `board-sort-desktop.png` (1280 px) and `board-sort-phone.png` (390 px).

![The board with the Sort tasks choice, desktop width](../assets/ULT-175/board-sort-desktop.png)

![The board with the Sort tasks choice, phone width](../assets/ULT-175/board-sort-phone.png)

### Scope

**Size:** small change, one module.

**Non-goals:**
- Do not offer other sort fields such as priority, type, title, milestone or assignee, or another meaning of newest such as the creation date or the ID.
- Do not change the Milestones section, the task detail view, or the order of the milestone filter's choices.
- Do not change how a drag moves a card to another status column.
- Do not change the ledger or add a sort option to `backlog task list`.
- Do not add manual ordering of cards.

**Files:** `extensions/backlog/` (source, README and tests). No other folder.

**Related tasks:**
- ULT-27 Add swim lanes to the Backlog board: it changes the same board columns in `extensions/backlog/web.tsx`; either task can go first.

### Decisions

1. The sort order `Newest first` is by last change date: the task changed most recently is first. Rejected: the creation date, because a task created long ago and closed recently stays deep in the Done column; rejected: the task ID number, because the ledger order does not always follow the ID. [user]
2. The control is a `Sort tasks` select in the filter row, after `Milestone filter` and before the task count, with the options `Newest first` and `Oldest first`, in the style of the milestone select. [user]
3. The first open reads `Newest first` and the chosen direction stays after the surface closes. [user]

### Choices I made

- A task without a last change date sorts by its creation date: the ledger prints no last change date until the task's first change, so a new task would otherwise sort as the oldest.
- Tasks with the same date keep the ledger order in both directions, because the sort is stable.
- Changing the sort keeps an expanded column expanded: the same tasks stay on the board, in another order.
<!-- SECTION:PLAN:END -->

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

## Draft 1 (unapproved), #322419

### Problem

The Backlog board lists the tasks of each status column in the ledger order, oldest first. The board has no sort control. With 203 tasks in the ledger, the Done column holds 165 tasks and its most recent work sits at the bottom, behind `show N more`.

**Why:** "switch the sort of the board and make it sort by newest by default. Right now it is sorted in old to new and with the backlog growing it is hard to find the latest done tasks." Success: the board opens on the most recently changed tasks, and a choice switches the board to oldest first.

### Outcome

The board opens with a `Sort tasks` choice that lists each column by last change date, the most recently changed task first; `Oldest first` reverses the order, and the choice stays after the surface closes.

### Approach

The board read carries the creation date and the last change date of each task from `backlog task list --json` to the board task. The board view adds a native select to the filter row, after `Milestone filter` and before the task count. The view sorts the matching tasks by last change date; a task with no last change date sorts by its creation date. The chosen direction is kept in the surface's durable UI state, as the chosen tab and the folded columns are.

The approved mock is `board-sort-desktop.png` (1280 px) and `board-sort-phone.png` (390 px), attached under those names.

![The board with the Sort tasks choice, desktop width](../assets/ULT-175/board-sort-desktop.png)

![The board with the Sort tasks choice, phone width](../assets/ULT-175/board-sort-phone.png)

### Scope

**Size:** small change, one module.

**Non-goals:**
- Do not offer other sort fields such as priority, type, title, milestone or assignee, or another meaning of newest such as the creation date or the ID.
- Do not change the Milestones section, the task detail view, or the order of the milestone filter's choices.
- Do not change how a drag moves a card to another status column.
- Do not change the ledger or add a sort option to `backlog task list`.
- Do not add manual ordering of cards.

**Files:** `extensions/backlog/` (source, README and tests). No other folder.

**Related tasks:**
- ULT-27 Add swim lanes to the Backlog board: it changes the same board columns in `extensions/backlog/web.tsx`; either task can go first.

### Decisions

1. The sort order `Newest first` is by last change date: the task changed most recently is first. Rejected: the creation date, because a task created long ago and closed recently stays deep in the Done column; rejected: the task ID number, because the ledger order does not always follow the ID. [user]
2. The control is a `Sort tasks` select in the filter row, after `Milestone filter` and before the task count, with the options `Newest first` and `Oldest first`, in the style of the milestone select. [user]
3. The first open reads `Newest first` and the chosen direction stays after the surface closes. [user]

### Choices I made

- A task without a last change date sorts by its creation date: the ledger prints no last change date until the task's first change, so a new task would otherwise sort as the oldest.
- Tasks with the same date keep the ledger order in both directions, because the sort is stable.
- Changing the sort keeps an expanded column expanded: the same tasks stay on the board, in another order.

### Acceptance criteria

1. The filter row has a select labelled `Sort tasks` after the `Milestone filter`, it offers `Newest first` and `Oldest first`, and a first open reads `Newest first`. Check: one fast test in `extensions/backlog/test/web/`: the `Sort tasks` select follows the milestone filter, lists those two options, and starts at `Newest first`.
2. On a first open, each status column lists its matching tasks by last change date, the most recently changed task first. Check: one fast test in `extensions/backlog/test/web/`: with task dates that differ from the ledger order, the most recently changed card is first in each column.
3. Choosing `Oldest first` reverses the order in every status column. Check: one fast test in `extensions/backlog/test/web/`: on a board whose task dates differ from the ledger order, after choosing `Oldest first`, each column draws its least recently changed card first.
4. Changing the sort keeps a column that shows all its cards expanded. Check: one fast test in `extensions/backlog/test/web/`: after `show N more`, choosing `Oldest first` still shows every card of that column.
5. A task without a last change date sorts by its creation date. Check: one fast test in `extensions/backlog/test/web/`: a task with a null last change date and a creation date between two other tasks' dates sits between them in the chosen order.
6. The board read gives each board task the creation date and the last change date that the ledger list prints, with a null last change date for a task that never changed. Check: one fast test in `extensions/backlog/test/server.test.ts`: the `board` action returns both dates for a scripted list of two tasks, one changed and one with a null last change date.
7. The chosen direction stays after the surface closes and opens again. Check: one fast test in `extensions/backlog/test/web/`: after choosing `Oldest first`, a reopen (a new render with the surface's component state empty and its stored UI state kept) reads `Oldest first` and keeps the oldest-first order.
8. The filter, the six-card limit and `show N more` follow the chosen order. Check: one fast test in `extensions/backlog/test/web/`: with a filter word, a board whose task dates differ from the ledger order, and `Oldest first`, a column shows its first six matching tasks oldest first, and `show N more` reveals the rest in that order.
9. The built board matches the approved mock at both widths: the `Sort tasks` select sits in the filter row after the milestone choice and before the task count, and at 390 px it wraps beside the milestone choice. Check: a screenshot of the built board at 1280 px and at 390 px, compared with `board-sort-desktop.png` and `board-sort-phone.png`.
10. The extension README describes the sort in its board section and lists the two dates in its description of a board task: the choice's place in the filter row, `Newest first` on first open, the order by last change date with the creation date for a task without one, that the choice stays after the surface closes, and the creation date and last change date of a board task. Check: read `extensions/backlog/README.md`; the board section and the description of a board task hold those points.
11. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

One independent review ran on this draft (the `refinement-review` subagent, read-only). It asked the three questions: whether each check tells the approved behavior apart from its absence, whether the branch can obtain the evidence before submission, and whether each test is a fast test at the smallest boundary that can prove it. It found no criterion that needs or includes a post-landing check and no finding that needs the user. Findings and results:

- Evidence gap: criterion 5 could not tell a passed-through date from a fixed one. **Fixed:** criterion 6 now names a scripted list of two tasks, one changed and one with a null last change date.
- Evidence gap: criteria 3 and 7 did not name a fixture order different from the sort orders, and criterion 7 checked the counts, which the change does not alter. **Fixed:** criteria 3 and 8 name a board whose task dates differ from the ledger order; criterion 8 drops the count clause.
- Evidence gap: the choice to keep an expanded column expanded had no check. **Fixed:** criterion 4 checks that an expanded column stays expanded when the sort changes.
- Evidence gap: criterion 6 did not say what a reopen keeps. **Fixed:** criterion 7 names a new render with empty component state and the kept stored UI state.
- Evidence gap: the mock file names differed between the draft and the notes. **Fixed:** the draft and the notes use `board-sort-desktop.png` and `board-sort-phone.png`, attached after approval as `ledger-write.md` requires.
- Documentation gap: the README paragraph on the `board` action lists what a task carries and omits the new dates. **Fixed:** criterion 10 now names the description of a board task and the two dates.
- Gap: how tasks with equal dates order. **No change to a criterion:** the sort is stable, so equal dates keep the ledger order in both directions; the one clause is in Choices I made.
- Gap: whether the sort covers the phone column. **No change:** decision 2 and the shared column layout settle it; criterion 9 shows the phone width.
- Too much: call order in Approach. **Fixed:** removed; criteria 2 and 3 state the behavior.
- Too much: class names in Approach. **Fixed:** removed; the mock fixes the look.
- Too much: internal layering choice. **Fixed:** removed; criterion 6 fixes the contract.
- Too much: equal dates as a choice. **Fixed:** kept as one clause in Choices I made only.

Documentation check: the change makes no lasting design decision: no principle, module boundary or dependency rule changes, and no settings key is added. The one document that describes this behavior, `extensions/backlog/README.md`, is in the Files list with criterion 10. No other document claims the board's order or the fields of a board task.

Approved by the user on 2026-12-19 in #322419. Draft: Draft 1 (unapproved), #322419. The approved mock is attached as `board-sort-desktop.png` and `board-sort-phone.png`, linked from the plan.

Rejected: the creation date as the meaning of newest, because a task created long ago and closed recently stays deep in the Done column. Rejected: the task ID number as the meaning of newest, because the ledger order does not always follow the ID.

Refinement review outcome: one independent review ran on Draft 1 and found no user decision and no post-landing check. Its findings were resolved in the draft: criterion 6 names a scripted list of two tasks, one with a null last change date; criteria 3 and 8 name a board whose task dates differ from the ledger order; criterion 4 checks that an expanded column stays expanded; criterion 7 names what a reopen keeps; the mock names match the attached files; criterion 10 also names the README paragraph on the `board` action and the two dates; call order, class names and the internal layering choice left the draft; the equal-date rule stays as one clause in Choices I made. The full review report is in the Draft 1 note.

## Implementation, commit b4f8f2f

Files changed: extensions/backlog/refs.ts, extensions/backlog/server.ts, extensions/backlog/web.tsx, extensions/backlog/README.md, and their tests in extensions/backlog/test/ (server.test.ts, web/board.test.ts, web/branch-start.test.ts, web/edit.test.ts, e2e/board-layout.test.ts). Drift from the approved plan: none.

Checks:
- Failing run before the change: `pnpm test --run extensions/backlog/test/web/board.test.ts extensions/backlog/test/server.test.ts` failed 8 of 122 tests: 7 new web tests (no Sort tasks control, ledger order instead of date order) and the board dates test (dates missing from the task).
- Passing run after the change: same command passed 122 tests; `pnpm test --run extensions/backlog/` passed 217 tests; `pnpm exec vp check --no-fmt extensions/backlog` passed; `pnpm test:e2e extensions/backlog/test/e2e/board-layout.test.ts` passed 4 tests.
- Mutation: `pnpm test:mutation --mutate <changed ranges from pnpm test:mutation:ranges 90075af46 HEAD> --testFiles extensions/backlog/test/web/board.test.ts,extensions/backlog/test/server.test.ts,extensions/backlog/test/web/branch-start.test.ts,extensions/backlog/test/web/edit.test.ts`. First run: 18 mutants, 16 killed, 2 survived (web.tsx sort UI state key and sort select className). Added assertions to board.test.ts and reran with --force: 18 killed, 0 survived, 0 no coverage, 0 timeout, 100%. Changed refs.ts and server.ts lines are type declarations and field pass-through with no generated mutants.

Acceptance criteria:
1. Met. Fast test "offers a Sort tasks choice after the milestone filter, starting on Newest first" in extensions/backlog/test/web/board.test.ts asserts the Sort tasks select starts at "newest", its options are Newest first and Oldest first, its class keeps the milestone select style, and the rendered order is Milestone filter, Sort tasks, task count. Passed at b4f8f2f.
2. Met. Fast test "lists each column by last change date on a first open, the most recently changed task first" in extensions/backlog/test/web/board.test.ts, with dates that differ from ledger order; asserts each column draws its most recently changed card first. Passed at b4f8f2f.
3. Met. Fast test "reverses every column when Oldest first is chosen" in extensions/backlog/test/web/board.test.ts, on the same dated board; asserts each column draws its least recently changed card first. Passed at b4f8f2f.
4. Met. Fast test "keeps a column that shows all its cards expanded when the sort changes" in extensions/backlog/test/web/board.test.ts: after show 2 more, choosing Oldest first still shows all 8 cards and no show N more button. Passed at b4f8f2f.
5. Met. Fast test "sorts a task without a last change date by its creation date" in extensions/backlog/test/web/board.test.ts: a task with updatedAt null and createdAt between two tasks' dates sits between them in both directions. Passed at b4f8f2f.
6. Met. Fast test "returns the creation date and the last change date of each task, null for a task that never changed" in extensions/backlog/test/server.test.ts: the board action returns createdAt and updatedAt for a scripted list of two tasks, one changed and one with updatedAt null. Passed at b4f8f2f.
7. Met. Fast test "keeps the chosen sort after the surface closes and opens again" in extensions/backlog/test/web/board.test.ts: after choosing Oldest first it clears component state and refs while keeping the stored UI state, then asserts the new render reads Oldest first and keeps the oldest-first order. Passed at b4f8f2f.
8. Met. Fast test "applies the filter, the six-card limit and show N more after the chosen order" in extensions/backlog/test/web/board.test.ts: with a filter word, dates that differ from ledger order, and Oldest first, the column shows its first six matching tasks oldest first and show 2 more reveals the rest in that order. Passed at b4f8f2f.
9. Met. Built board screenshots from `BACKLOG_SHOTS=/tmp/ult-175-shots pnpm test:e2e extensions/backlog/test/e2e/board-layout.test.ts` attached as ../assets/ULT-175/built-board-desktop.png (1280 px) and ../assets/ULT-175/built-board-phone.png (390 px). Compared with board-sort-desktop.png and board-sort-phone.png: at 1280 px the Sort tasks select sits after the milestone choice and before the task count in the filter row; at 390 px it wraps beside the milestone choice, with the count on the next line. Passed at b4f8f2f.
10. Met. extensions/backlog/README.md board section has a Sort bullet: place of Sort tasks after the milestone choice and before the task count, Newest first on first open, order by last change date with creation date for a task without one, Oldest first reversal, stable ledger order for equal dates. Kept state names the sort choice staying after the surface closes. Reading from an agent says a board task carries its creation date and its last change date, or null for a task that never changed.
11. Pending review.

Review, #325819, range 90075af4602c15417e109c8765d5e4fb7f7d9a96..b4f8f2f4bb0b87c4ebedf1fc8d9b29d7d80f9610: APPROVED
- [P3] Criterion 9 screenshot evidence, task notes: fixed: the task notes name the attached screenshots ../assets/ULT-175/built-board-desktop.png and ../assets/ULT-175/built-board-phone.png, and record the comparison with board-sort-desktop.png and board-sort-phone.png.
- [P3] Criterion 11 Review section missing, task notes: fixed: this Review section records the verdict for tip b4f8f2f.
- [P3] Unparsable date would make Date.parse return NaN, extensions/backlog/web.tsx:367: no change: the ledger list prints ISO 8601 dates, so an unparsable date does not occur; a fallback for it would be speculative.
Decisions: none

Criterion 11: Met. Review #325819 covers tip b4f8f2f4bb0b87c4ebedf1fc8d9b29d7d80f9610 and is APPROVED. It found no P0 to P2 findings. The three P3 findings have their dispositions above.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T16:36:08Z

---

Landing audit #325916 checked b4f8f2f: passed.
- Criterion 1: met. The fast test 'offers a Sort tasks choice after the milestone filter, starting on Newest first' asserts the select starts at 'newest', its two options are Newest first and Oldest first, and its rendered position is after the Milestone filter and before the task count. The commit message records it passing at b4f8f2f.
- Criterion 2: met. The fast test 'lists each column by last change date on a first open' uses datedTasks() whose dates differ from the ledger order and asserts the most recently changed card first in each column. The commit message and the notes record it passing at b4f8f2f.
- Criterion 3: met. The fast test 'reverses every column when Oldest first is chosen' uses the same dated board and asserts the least recently changed card first in each column. The commit message and the notes record it passing at b4f8f2f.
- Criterion 4: met. The fast test 'keeps a column that shows all its cards expanded when the sort changes' clicks 'show 2 more', chooses Oldest first, and asserts all 8 cards stay and no 'show N more' button remains. It passed at b4f8f2f.
- Criterion 5: met. The fast test 'sorts a task without a last change date by its creation date' places a task with updatedAt null and createdAt between two other tasks' dates and asserts it sits between them in both directions. It passed at b4f8f2f.
- Criterion 6: met. The fast test in extensions/backlog/test/server.test.ts scripts a list of two tasks, one changed and one with updatedAt null, and asserts the board action returns createdAt and updatedAt for both. It passed at b4f8f2f.
- Criterion 7: met. The fast test 'keeps the chosen sort after the surface closes and opens again' clears the component slots and refs while it keeps the stored UI state, then asserts the new render reads Oldest first and keeps the oldest-first order.
- Criterion 8: met. The fast test 'applies the filter, the six-card limit and show N more after the chosen order' uses a filter word, dates that differ from the ledger order, and Oldest first, then asserts the first six matching tasks oldest first and the rest after 'show 2 more'.
- Criterion 9: met. The notes name the built board screenshots built-board-desktop.png and built-board-phone.png, attached in assets/ULT-175/. Both files exist. The desktop image shows the Sort tasks select after the milestone choice and before the task count; the phone image shows it wrapped beside the milestone choice with the count on the next line, as in board-sort-desktop.png and board-sort-phone.png.
- Criterion 10: met. extensions/backlog/README.md adds a Sort bullet in the board section with the place in the filter row, Newest first on first open, the order by last change date with the creation date as fallback, and the choice staying after the surface closes. Its `board` action description now lists the creation date and the last change date, or null for a task that never changed.
- Criterion 11: met. The Review section 'Review, #325819, range 90075af..b4f8f2f' covers the submitted tip b4f8f2f and is APPROVED. It found no P0 to P2 findings. The three P3 findings have dispositions: two marked fixed in the task notes and one marked no change with a reason.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 5588989269b5dfc7d27175c068a8c7cecae40d15 on ulti-agent-main (#24069), 2 commits.

The Backlog board now has a Sort tasks select after the milestone filter, on Newest first by default, with Oldest first as the other choice. The board read returns each task's creation date and last change date, the columns sort by last change date with the creation date as the fallback, and the choice stays in the surface UI state. Fast tests in the backlog extension prove criteria 1 to 8, the README documents the sort and the two dates, and the built board screenshots at 1280 px and 390 px match the approved mock. The recorded review covers the submitted tip and found no P0 to P2 findings. The lander runs the full checks after submission; no landing or push has happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->

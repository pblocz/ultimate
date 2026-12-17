---
id: ULT-14
title: Edit a task from the Backlog board
status: Done
assignee: []
created_date: '2026-12-05T20:34:33Z'
updated_date: '2026-12-17T16:56:53Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 14000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: then another one for adding the ability to edit it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The detail view header shows a Status choice in place of the read-only status chip, offering the ledger's statuses in the board's order with the task's current status chosen. Check: one fast test in `extensions/backlog/test/web/`: render a task in `To refine`; the Status select's options are the board's statuses in order and its value is `To refine`.
- [x] #2 Choosing another status writes the task's new status at once and refreshes the board. Check: one fast test in `extensions/backlog/test/web/`: change the Status choice to `Done`; the edit action receives the task and `Done`, the board read runs again, and the notice holds the write's commit subject.
- [x] #3 A failed status or milestone change shows the reason under the detail view header, and the choice shows the task's recorded value. Check: one fast test in `extensions/backlog/test/web/`: reject the edit action with `boom` once for the Status choice and once for the Milestone choice; each alert under the header reads `boom`, and each choice still reads the task's recorded value.
- [x] #4 The detail view meta line shows a Milestone choice that offers None first, then the board's milestones in order, each with its ID and title, with the task's current milestone chosen; a task whose milestone the ledger no longer lists shows that ID chosen. Check: one fast test in `extensions/backlog/test/web/`: render tasks with a listed milestone, with none, and with a milestone ID the board does not list; each choice's options and chosen value match.
- [x] #5 Choosing a milestone writes it, and choosing None clears the task's milestone; each refreshes the board and shows the commit subject notice. Check: one fast test in `extensions/backlog/test/web/`: choose `m-0`, then None; the first write sets `m-0`, the second clears the milestone, the board read runs after each, and the notice shows each subject.
- [x] #6 A board status write runs `backlog task edit <id> -s <status>` through the CLI, commits only the task's file, and records the subject `Ledger: edit <id> - status <status>`. Check: one fast test in `extensions/backlog/` with the scripted CLI: the action sends those arguments, the commit changes only the task's file, and the subject is `Ledger: edit WORK-2 - status Done`.
- [x] #7 Setting a task's milestone runs `backlog task edit <id> -m <milestone>`, commits only the task's file, and records the subject `Ledger: edit <id> - milestone`. Check: one fast test in `extensions/backlog/` with the scripted CLI: the action sends `task edit WORK-2 -m m-0`, the commit changes only the task's file, and the subject is `Ledger: edit WORK-2 - milestone`.
- [x] #8 Clearing a task's milestone runs `backlog task edit <id> --clear-milestone`, commits only the task's file, and records the subject `Ledger: edit <id> - milestone`. Check: one fast test in `extensions/backlog/` with the scripted CLI: the clear sends `--clear-milestone`, the commit changes only the task's file, and the subject is `Ledger: edit WORK-2 - milestone`.
- [x] #9 On the column layout, dragging a card and releasing it over another status column writes that column's status; the board refreshes and shows the commit subject notice. Check: one fast test in `extensions/backlog/test/web/`: start a drag on a card in `To refine`, move over `To implement` and release; the edit action receives `To implement`, the board read runs again, and the notice holds the commit subject.
- [x] #10 Releasing a dragged card on its own column or outside every column sends no write. Check: in the same fast test as criterion 9, after the drop that writes, release a dragged card on the source column and then outside every column; the edit action is not called again.
- [x] #11 A failed drag shows the reason in an error notice and starts no refresh. Check: one fast test in `extensions/backlog/test/web/`: reject the edit action with `boom`; the notice has level `error` and message `boom`, and the board read does not run again.
- [x] #12 Clicking a card still opens the task detail view. Check: the existing fast test in `extensions/backlog/test/web/board.test.ts` that opens a card and reaches the detail view (`shows the type chip in the task view header after the status…`) passes unchanged on the base revision and after the change.
- [x] #13 The Backlog README's "Writing from the board" section describes the Status and Milestone choices, the drag between columns, and the new edit action with its commit subjects, and its count of board actions matches the actions `refs.ts` exports. Check: read `extensions/backlog/README.md` next to `extensions/backlog/refs.ts`.
- [x] #14 The detail view matches the approved `detail-status-milestone-desktop.png` and `detail-status-milestone-phone.png`: the Status choice sits where the status chip was, the Milestone choice sits in the meta line, both are quiet chips with a chevron, and a failed change shows the reason in red under the header. Check: preview screenshots at desktop width and 390 px next to the approved images, approved by the user.
- [x] #15 While a card is dragged over another column, the board matches the approved `board-drag.png`: the source card fades in place, the column under the pointer takes the brand border and reads `Drop to move to <status>`, and the card under the pointer follows with a small tilt and a shadow; after the drop, the card sits in the new column and the task detail view stays closed. Check: preview screenshots taken during the drag and after the drop, next to the approved image, approved by the user.
- [x] #16 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A person who works in the Backlog board can start and archive a task, but cannot change a task's status or its milestone there. To move a task from `To refine` to `To implement`, or to assign it to a milestone or clear the milestone, the person must use a terminal or ask an agent.

**Why:** The user's words: "then another one for adding the ability to edit it", and then, for now: "be able to move from one state to another a task so to implement DOM etc" and "being able to assign or remove milestones". Success: a person changes a task's status or milestone from the board, and the change is committed in the checkout that holds the ledger.

### Outcome

A person changes a task's status and milestone from the task detail view, and moves a task to another status by dragging its card between columns on wide screens; each change is one commit in the checkout that holds the ledger.

### Approach

The task detail view turns the read-only status chip in the header into a quiet Status choice, and the read-only milestone text in the meta line into a quiet Milestone choice. The Status choice lists the ledger's statuses in the board's configured order. The Milestone choice lists None first, then the board's milestones in order, each with its ID and title. A choice writes at once through one new board edit action in `extensions/backlog`. On success the board refreshes and shows the notice with the commit subject, as the other board writes do. On failure the choice shows the task's recorded value and the reason appears under the header. The approved look is in the mocks `../assets/ULT-14/detail-status-milestone-desktop.png` and `../assets/ULT-14/detail-status-milestone-phone.png`, with the failed state.

On the board's column layout, a person drags a card over another status column. The source card fades in place, the column under the pointer takes the brand border and a hint that reads `Drop to move to <status>`, and the card under the pointer follows with a small tilt and a shadow, as in the mock `../assets/ULT-14/board-drag.png`. A release on another column writes that column's status. A release on its own column or outside every column writes nothing. A drag does not open the task detail view. The drag uses pointer input and finds the column under the pointer from the columns' bounds, supplied as data, so a touch screen at a wide width also drags cards and the fast test drives the drag without a browser.

The new board edit action takes the task ID and a status or a milestone, where a null milestone clears it. It writes through the existing CLI write path (`backlog task edit` with `-s`, `-m` or `--clear-milestone`) and commits only the task's file, with the same subjects as the `backlog` tool's `edit`: `Ledger: edit <id> - status <status>` and `Ledger: edit <id> - milestone`. The board reuses its existing write, notice and refresh flow. The `backlog` extension owns the task data, so it owns the feature, and the browser writes through an action, as the design rules require.

### Scope

**Size:** one branch, `extensions/backlog`.

**Non-goals:**
- Do not change the task's other fields: title, description, type, labels, priority, parent, deps, assignee, notes, plan or acceptance criteria.
- Do not rename a milestone. ULT-13 owns adding and removing a milestone on the board.
- Do not reorder cards inside a column, and do not add a card order.
- Do not drag cards on the phone tab layout. The detail view choices work there.
- Do not add a menu on a card.
- Do not add a confirm step or an undo for a status or milestone change.
- Do not change the New task dialog.

**Files:** `extensions/backlog/`: the board's action contract and server write, the detail view and the card drag in `web.tsx` and `actions.tsx`, the README. No other folder.

**Related tasks:**
- ULT-27 Add swim lanes to the Backlog board: changes the board's columns; either task can go first.
- ULT-36 Show dependency and subtask IDs as links in a task: changes the task detail body; either task can go first.

### Decisions

1. A task's status and milestone are the only fields this task changes from the board. [user]
2. The detail view offers two quiet selects in the header, in place of the read-only status chip and milestone text. [user]
3. On the column layout, a card dragged to another status column changes its status to that column's status; the detail view selects stay the path on the phone tab layout and for the keyboard. [user]
4. The dragged card follows the pointer as in the mock: the source card fades in place, the column under the pointer takes the brand border and the hint, and the card under the pointer keeps a small tilt and a shadow. [user]

### Choices I made

- A choice in the detail view writes at once, without a Save button: each choice is one deliberate change, and the board notices the commit subject.
- A failed drag shows the reason in an error notice, as other board actions that have no dialog do. A failed choice in the detail view shows the reason under the header.
- The Milestone choice shows each milestone as its ID and title, as the mock does. A task whose milestone the ledger no longer lists shows that ID chosen, so choosing None can clear it; the board already shows such an ID with a dashed underline (ULT-13).
- The board adds one edit action that takes the task ID and a status or a milestone; a null milestone clears it.
- The board offers no drag on the phone tab layout, which shows one status at a time; the detail view choices work there.
- A folded column accepts a drop on its strip.
- Each select is disabled while its write runs, so a second choice does not race the first.
- A completed drag does not open the task detail view, and a click on a card still opens it.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 98fac845

Origin: #6387, "Create tasks for adding and removing tasks from backlog board. Also another one for milestones. Then another one for adding the ability to edit it". Created in ca57f79bc. Siblings: ULT-12, ULT-13.

Record: type feature; no criteria and no plan; no open points.

Estimate: complexity 3, effort 3, uncertainty 3; one branch.
- One owner folder, `extensions/backlog`, with 5 or more files: `refs.ts` for a write action, `server.ts` for its implementation, `actions.tsx` for the form, `web.tsx` for the Edit control in the detail view, the tests and `README.md`. One point needs the user: the fields that a person may change.

Claims tested:
- "then another one for adding the ability to edit it", that the board cannot edit a task: holds. Evidence: `grep -rn "EditTask\|Edit task" extensions/backlog --include=*.tsx --include=*.ts --include=*.md` prints nothing, and `grep -n "New task" extensions/backlog/web.tsx` returns only line 708.
- Title: the description is too short to limit the title.

Paths checked: `extensions/backlog/web.tsx`, `extensions/backlog/actions.tsx`, `extensions/backlog/server.ts`, `extensions/backlog/refs.ts`, `extensions/backlog/README.md`.

Context:
- Today: `DetailView` (`extensions/backlog/web.tsx:435`) shows the description, the criteria, the plan, the notes, the comments and the summary as text, with **Start branch** and **Archive** only. The board writes through four actions (`extensions/backlog/README.md:69` to `:77`): `createTask`, `archiveTask`, `addMilestone`, `removeMilestone`. The `backlog` tool already edits 13 fields of a task (`extensions/backlog/README.md:85`).
- ULT-12 (Done) leaves work to this task: "Out of scope: editing a task on the board (ULT-14), permanent delete, restore on the board." (`backlog/tasks/ult-12 - Add-and-remove-tasks-from-the-Backlog-board.md:58`).
- ULT-34.10 (Done) leaves work to this task: "Do not add task editing (ULT-14) or record the start source (ULT-65)." (`backlog/tasks/ult-34.10 - Start-a-refinement-or-implementation-branch-for-a-task-from-the-board.md:99`).
- ULT-34.11 (Done) leaves work to this task: "Do not add these fields to the Backlog surface. The board's New task form and its detail view stay as they are. ULT-14 owns editing a task from the board." (`backlog/tasks/ult-34.11 - Let-the-backlog-tools-create-and-edit-reach-every-field-of-a-task.md:68`).
- related: ULT-12, the same board write path and `useWrite` in `extensions/backlog/actions.tsx`.
- related: ULT-34.11, the `edit` action and its field list, which a board form would call.
- related: ULT-34.10, the task detail view where an Edit control would sit beside Start branch.
- Milestone: m-0; it fits, because ULT-12 and ULT-13 in it share the owner folder `extensions/backlog` and the subject, writing from the board.

Questions for the user:
- Does "the ability to edit it" in #6387 mean a task, a milestone, or both, because the title names only a task and the message can name either.
- Which fields may a person change from the board, because the `backlog` tool already edits 13 fields and the board writes only through four actions.

Not checked: the e2e test `extensions/backlog/test/e2e/board-writes.test.ts` was not run, because the absence claim needs no repro; the ULT-10 mention (`backlog/tasks/ult-10 - Commit-ledger-writes-to-the-ledgers-own-checkout.md:53`) gives no work to this task, only a note that this task lists no dependency on ULT-10.

Refinement in progress, #275137. Scope from the user: from the Backlog board, for now, a person changes a task's status (moves it from one state to another, such as To implement or Done) and assigns or clears the task's milestone. The other task fields (title, description, type, labels, priority, parent, deps, assignee, notes, plan and acceptance criteria) and a milestone rename stay out of this task. Source: the user's answer to the scope question. Open point: where the status and milestone controls sit (detail view, card, drag between columns).

Refinement in progress, #275137. UI approach from the user: two quiet selects in the task detail view change the status and the milestone, and on wide screens a card is dragged between the status columns to change its status. The user chose drag over a menu on each card and over detail-view controls only. The offered mock of the detail view (Status select in place of the status chip, Milestone select in place of the milestone text, failed change shows the recorded value and a reason under the header) backs the detail view part. The drag look is a draft fix in this conversation until the approval card.

Refinement in progress, #275137. Independent refinement review of the draft: 6 minor evidence findings, no documentation gap, 7 minor gaps, 1 question for the user, 1 excess-detail finding. Draft fixes recorded: criterion 9 no longer claims a fast test proves no click opens a task; that check moves to the preview look criterion, with a pointer or browser drag result named. The no-write releases move into the drag write test after a successful drop, and a failed drag gets its own criterion with an error notice. The card-click regression names the existing board test instead of a new one. Criteria 6 to 8 assert the commit changes only the task's file. Criterion 3 rejects the write once for each choice. Criterion 12 names the new action count and name, because the README's sentence "The board writes through four actions" becomes false. Milestone options show the ID and title. One edit action takes a status or a null-cleared milestone. A folded column accepts a drop. A select is disabled while its write runs. Files list drops "and the tests". The review's advice to attach mocks before approval conflicts with references/visuals.md, which attaches approved visuals after approval: keep the files in /home/node/refine/ULT-14/ until then. Open question to the user: the dragged card follows the pointer with the mock's tilt and shadow, or the browser shows its own drag image.

Refinement in progress, #275137. The user chose the drag look: the dragged card follows the pointer with the mock's tilt and shadow (pointer input; the column under the pointer is found from the columns' bounds, given as data). Rejected: the browser's own drag image, because it drops the tilt and shadow and most touch screens cannot start it. Recorded as decision 4; final criterion 15 checks the preview, and the Approach names the pointer input and bounds lookup.

Final draft fixes: the "no click opens a task" check moved to the preview look criterion, because the browser creates the click; the no-write releases run after a drop that writes in the same test; a failed drag has its own criterion with the error notice and no refresh; the card-click regression names the existing board test in test/web/board.test.ts; criteria 6 to 8 assert the commit changes only the task's file; criterion 3 rejects the write once for each choice; criteria 4 and 5 give the milestone choices the ID and title; criteria 6 to 8 keep the tool's edit subjects; the Backlog README count of board actions becomes a checked item (criterion 13); the Files list drops "and the tests".

Final criteria check: 16 criteria, each proved before submission: criteria 1 to 11 by fast tests in extensions/backlog/, criterion 12 by an existing fast test unchanged on the base revision, criterion 13 by a read of the README next to refs.ts, criteria 14 and 15 by preview screenshots approved by the user before submit, criterion 16 by the recorded code review. No post-landing check. Documentation check: the implementation makes the Backlog README's "four actions" sentence false, so the Files list holds extensions/backlog/ and criterion 13 checks the README. No architecture page or settings key changes, and this refinement branch lands no document. No follow-up tasks requested; milestone m-0 stays; no dependency change.

Approved by the user on 2026-12-17 in #275137.

Rejected: the detail view choices as the only place, because the user chose dragging a card between status columns as well.
Rejected: a menu on each card, because it adds controls to a crowded card that already holds Start branch.
Rejected: the browser's own drag image, because it drops the tilt and shadow and most touch screens cannot start it.

Refinement review report (independent, refinement-review subagent) shown with the approved draft:
- Evidence, no fast test proves that no click opens a task after a drop: fixed in criterion 15, which observes the closed detail view in the preview; criterion 9 tests the write.
- Evidence, the no-write check also holds for a drag that never works: fixed in criterion 10, which runs its two releases in the criterion 9 test after a drop that writes.
- Evidence, the card-click regression already exists: fixed in criterion 12, which names the existing test in board.test.ts and requires it unchanged on the base revision.
- Evidence, criteria 6 to 8 claimed only the task's file is committed without checking it: fixed in criteria 6 to 8, which assert the commit changes only the task's file.
- Evidence, criterion 3 rejected only the status write: fixed in criterion 3, which rejects the write once for each choice.
- Evidence, the failed-drag notice had no check: fixed in criterion 11, which checks the error notice and no refresh.
- Documentation, the README sentence "The board writes through four actions" becomes false: fixed in criterion 13, which checks the count against refs.ts exports; the Files list holds extensions/backlog/. No architecture page or settings key changes.
- Minor, milestone option text: fixed, the Milestone choice shows each milestone's ID and title.
- Minor, action shape: fixed, one edit action takes the task ID and a status or a milestone, and a null milestone clears it.
- Minor, folded column: fixed, a folded column accepts a drop on its strip.
- Minor, pending state: fixed, each select is disabled while its write runs.
- Minor, status the board does not list: no change, the board read already appends every status a task holds to its statuses list.
- Minor, mock file paths before approval: no change, the refinement rule attaches approved visuals after approval.
- Minor, test harness mocks: no change, the test file's mocks are the implementer's work.
- User decision, drag look: the dragged card follows the pointer as in the mock; recorded as decision 4 and criterion 15.
- Too much, the Files list named the tests: fixed, the Files list names extensions/backlog/ and the README only.

No follow-up tasks. No dependency or milestone change. Approved mocks: detail-status-milestone-desktop.png, detail-status-milestone-phone.png and board-drag.png, attached under assets/ULT-14/.

## Implementation, #280146, tip 7d024b8b4

Base a44f69a444c9b45559023a9a7e3e387c77d29711. Changed files: extensions/backlog/refs.ts, extensions/backlog/server.ts, extensions/backlog/web.tsx, extensions/backlog/README.md, extensions/backlog/test/server.test.ts, extensions/backlog/test/web/edit.test.ts. Drift from the approved plan: none. Scope: every changed file is inside the Files area extensions/backlog/.

Checks: pnpm exec vp check --no-fmt extensions/backlog/ passed (no warnings, lint or type errors); pnpm test --run extensions/backlog/ passed (209 tests). Preview screenshots were taken by a throwaway e2e run against a faux server on this worktree (deleted after the run, not committed).

Failing run on base a44f69a44 with the final test files: extensions/backlog/test/web/edit.test.ts 18 failed, 2 passed (the 2 passing tests cover behavior the base already had: a card's missing-milestone reference and the detail view with missing reads); extensions/backlog/test/server.test.ts failed the 3 new edit tests (actions.editTask is not a function).
Passing run on 7d024b8b4: edit.test.ts 20 passed; server.test.ts 106 passed (3 new edit tests); board.test.ts 8 passed.

Mutation: fresh run from no recorded result on the changed line ranges of pnpm test:mutation:ranges a44f69a44 HEAD (report folder rebuilt because a review fix shifted line numbers):
- refs.ts:117-119,167-168 and server.ts:37,534,567-597 with --testFiles extensions/backlog/test/server.test.ts,extensions/backlog/test/web/edit.test.ts: server.ts 44/44 killed, 0 survived, 0 no coverage; refs.ts has no mutable mutants (static actionRef definitions are Ignored by ignoreStatic; test/server.test.ts calls actions.editTask and test/web/edit.test.ts asserts the surface passes EditTaskAction).
- web.tsx changed ranges with --testFiles edit.test.ts,board.test.ts,branch-start.test.ts: web.tsx 201/201 killed, 0 survived, 0 no coverage. DRAG_THRESHOLD is a module constant (Ignored by ignoreStatic); edit.test.ts "starts a drag only after the pointer moves past the threshold, and keeps dragging when it returns" asserts the 3 px/4 px boundary.

Criteria:
1. Met. edit.test.ts "shows the board statuses as the Status choice, with the task status chosen" asserts the Status select options are the board statuses in order and its value is To refine.
2. Met. edit.test.ts "writes a chosen status at once, reads the board again and shows the commit subject" asserts the editTask call {id: ULT-1, status: Done}, the board refetch, the info notice with the subject, and the choices disabled while the write runs.
3. Met. edit.test.ts "shows the reason under the header and the recorded values when a change fails" rejects editTask with boom once for Status and once for Milestone; two alerts under the header read boom and both choices keep the recorded values.
4. Met. edit.test.ts "offers None then the board milestones with their IDs and titles, with the task milestone chosen" covers a listed milestone, none, and an unlisted ID m-9 chosen.
5. Met. edit.test.ts "writes a chosen milestone and clears it with None, reading the board after each and showing each subject" asserts m-0 then null, a board refetch after each, and the notice subject each time.
6. Met. server.test.ts "changes a task status in one commit that holds only the task file" asserts the CLI args task edit WORK-1.2 -s Done, the subject Ledger: edit WORK-1.2 - status Done and only the task file committed.
7. Met. server.test.ts "sets a task milestone in one commit that holds only the task file" asserts task edit WORK-1.2 -m m-0, subject Ledger: edit WORK-1.2 - milestone, only the task file committed.
8. Met. server.test.ts "clears a task milestone with --clear-milestone in one commit that holds only the task file" asserts --clear-milestone, subject Ledger: edit WORK-1.2 - milestone, only the task file committed.
9. Met. edit.test.ts "writes the status of the column a dragged card drops on and ignores a release on its own column or outside" starts the drag on ULT-3 in To refine, moves (preventDefault asserted) and releases over To implement; editTask receives {id: ULT-3, status: To implement}, the board refetches and the notice holds the subject; source card fades, target takes border-brand and the hint, the ghost follows with a tilt and shadow, and the click after the drop does not open the detail view.
10. Met. Same edit.test.ts test: after the drop that writes, a release on the source column and releases outside every column (right, below, diagonal, above) send no further editTask call, refetch or notice.
11. Met. edit.test.ts "shows a failed drag in an error notice and starts no refresh" rejects editTask with boom; state.notify gets {level: error, message: boom} and no board refetch runs.
12. Met. The existing extensions/backlog/test/web/board.test.ts test "shows the type chip in the task view header after the status, and none for a task without a type" is unchanged; board.test.ts 8 tests passed on base a44f69a44 and on the tip.
13. Met. extensions/backlog/README.md "Writing from the board" now says the board writes through five actions, matching refs.ts (createTask, archiveTask, editTask, addMilestone, removeMilestone), and describes the Status and Milestone choices, the drag between columns, and the editTask commit subjects Ledger: edit <id> - status <status> and Ledger: edit <id> - milestone.
14. Preview screenshots at 1280 px and 390 px (dark theme) next to the approved mocks detail-status-milestone-desktop.png and detail-status-milestone-phone.png; the Status choice sits where the chip was, the Milestone choice in the meta line, both quiet chips with a chevron, and the failed change shows the reason in red under the header with the recorded value kept. Built images: ![built detail desktop](../assets/ULT-14/built-detail-desktop.png) ![built detail phone](../assets/ULT-14/built-detail-phone.png) ![built failed desktop](../assets/ULT-14/built-detail-failed-desktop.png) ![built failed phone](../assets/ULT-14/built-detail-failed-phone.png). User approval requested on card 2729; pending.
15. Preview screenshots while dragging and after the drop next to board-drag.png: source card faded in place, To implement column with brand border and Drop to move to To implement, ghost card tilted with shadow; after the drop ULT-1 sits in To implement, the detail view stays closed, and git log says Ledger: edit ULT-1 - status To implement. Built images: ![built board drag](../assets/ULT-14/built-board-drag.png) ![built board after drop](../assets/ULT-14/built-board-after-drop.png). User approval requested on card 2729; pending.
16. Met. Review below.

Review, #281052, range a44f69a444c9b45559023a9a7e3e387c77d29711..7d024b8b4: APPROVED
- [P3] Base failing run count in the commit message (7 of 20): fixed in 7d024b8b4 (restated as 18 failed, 2 passed with the final test files).
- [P3] DRAG_THRESHOLD static mutant not named, extensions/backlog/web.tsx:424: fixed in 7d024b8b4 (commit message names the edit.test.ts threshold test).
- [P3] Window listeners stay attached if the board unmounts mid-drag, extensions/backlog/web.tsx:812-885: no change: the handlers end on the next pointerup or pointercancel; after unmount they only set state on an unmounted component and remove themselves.
- [P3] Ghost renders a focusable second card button, extensions/backlog/web.tsx:535-554: fixed in 7d024b8b4 (inert on the ghost wrapper).
- [P3] suppressClick can swallow one keyboard Enter or Space right after a drag that ended elsewhere, extensions/backlog/web.tsx:817-827: no change: the flag clears on the next pointerdown or click; only one keypress can be ignored.
- [P3] Detail choices could race each other, extensions/backlog/web.tsx:1035-1140: fixed in 7d024b8b4 (both choices disabled while either write runs; edit.test.ts asserts the milestone choice is disabled during a status write).
- [P3] Select shows the recorded value until the board refetch returns, extensions/backlog/web.tsx:1035: no change: the select is controlled and a failed write shows the recorded value as the task asks; optimistic state would add a second source of truth.
- [P3] inert has no assertion: no change: a bare JSX attribute has no mutant and no test; it is a one-word accessibility guard.
- [P3] Only the Status-write direction of the disabled guard is asserted: no change: the shared condition covers both directions; low risk.
Decisions: none

The reviewer reviewed the earlier tip ef215f5e0 and APPROVED, then reviewed the final range a44f69a44..7d024b8b4 after the review fixes and APPROVED it; the first round's results are folded into the single Review section above.

User decision, card 2729, 2026-12-17: "Approve as is" on the ULT-14 look check. Criteria 14 and 15: met. The user approved the six built screenshots against the approved mocks detail-status-milestone-desktop.png, detail-status-milestone-phone.png and board-drag.png: the detail view with the Status and Milestone choices at 1280 px and 390 px, the failed change state at both widths, the board during the drag and the board after the drop with the detail view closed.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T16:50:42Z

---

Landing audit #281519 checked 7d024b8: passed.
- Criterion 1: met. edit.test.ts "shows the board statuses as the Status choice, with the task status chosen" asserts the Status select options are the board statuses in order and its value is To refine.
- Criterion 2: met. edit.test.ts "writes a chosen status at once, reads the board again and shows the commit subject" asserts the editTask call {id: ULT-1, status: Done}, the board refetch and the info notice that holds the commit subject.
- Criterion 3: met. edit.test.ts "shows the reason under the header and the recorded values when a change fails" rejects editTask with boom once for Status and once for Milestone; both alerts sit under the header and read boom, and both choices keep the recorded values.
- Criterion 4: met. edit.test.ts "offers None then the board milestones with their IDs and titles, with the task milestone chosen" covers a listed milestone, no milestone, and the unlisted ID m-9 chosen.
- Criterion 5: met. edit.test.ts "writes a chosen milestone and clears it with None, reading the board after each and showing each subject" asserts the m-0 write, then the null write, a board read after each, and the subject notice after each.
- Criterion 6: met. server.test.ts "changes a task status in one commit that holds only the task file" uses the scripted CLI with task edit WORK-1.2 -s Done, the subject Ledger: edit WORK-1.2 - status Done, and a commit that holds only the task file.
- Criterion 7: met. server.test.ts "sets a task milestone in one commit that holds only the task file" uses the scripted CLI with task edit WORK-1.2 -m m-0, the subject Ledger: edit WORK-1.2 - milestone, and a commit that holds only the task file.
- Criterion 8: met. server.test.ts "clears a task milestone with --clear-milestone in one commit that holds only the task file" uses task edit WORK-1.2 --clear-milestone, the subject Ledger: edit WORK-1.2 - milestone, and a commit that holds only the task file.
- Criterion 9: met. edit.test.ts "writes the status of the column a dragged card drops on and ignores a release on its own column or outside" drags ULT-3 from To refine and releases it over To implement; editTask receives {id: ULT-3, status: To implement}, the board reads again, and the notice holds the subject.
- Criterion 10: met. The same edit.test.ts test releases a dragged card on the source column and four times outside every column after the drop; editCalls stays at length 1, with one board read and one notice.
- Criterion 11: met. edit.test.ts "shows a failed drag in an error notice and starts no refresh" rejects editTask with boom; notify receives {level: error, message: boom} and no board read runs.
- Criterion 12: met. board.test.ts is not in the diff, so its test "shows the type chip in the task view header after the status, and none for a task without a type" stays unchanged; the commit message records 8 board.test.ts tests passed on the base and on the tip.
- Criterion 13: met. extensions/backlog/README.md "Writing from the board" says five actions, matching the five write actions in refs.ts (createTask, archiveTask, editTask, addMilestone, removeMilestone), and it describes the Status and Milestone choices, the drag, and the editTask commit subjects.
- Criterion 14: met. The task notes hold the built screenshots at desktop width and 390 px as Markdown image links and `user decision: card 2729, 2026-12-17: "Approve as is" on the ULT-14 look check. Criteria 14 and 15: met.`
- Criterion 15: met. The task notes hold the drag and after-drop screenshots as Markdown image links and `user decision: card 2729, 2026-12-17: "Approve as is" on the ULT-14 look check. Criteria 14 and 15: met.`
- Criterion 16: met. The Review section for #281052 covers range a44f69a444c9b45559023a9a7e3e387c77d29711..7d024b8b4, which ends at the submitted tip, and it holds only P3 findings, each with a result.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 378ecc6a8b6ed266f027a5ea8b076cd3147d22ab on ulti-agent-main (#24069), 2 commits.

The branch adds the board editTask action, the Status and Milestone choices in the task detail view, and the drag of a card between status columns. It updates the Backlog README to cover the choices, the drag and the five board actions. Fast tests prove criteria 1 to 13, with board.test.ts unchanged, and the user approved the preview screenshots for criteria 14 and 15. The recorded review covers the submitted tip 7d024b8b4 with no P0 to P2 finding. The submit has not landed yet.
<!-- SECTION:FINAL_SUMMARY:END -->

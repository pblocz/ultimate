---
id: ULT-14
title: Edit a task from the Backlog board
status: To implement
assignee: []
created_date: '2026-12-05T20:34:33Z'
updated_date: '2026-12-17T16:19:45Z'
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
- [ ] #1 The detail view header shows a Status choice in place of the read-only status chip, offering the ledger's statuses in the board's order with the task's current status chosen. Check: one fast test in `extensions/backlog/test/web/`: render a task in `To refine`; the Status select's options are the board's statuses in order and its value is `To refine`.
- [ ] #2 Choosing another status writes the task's new status at once and refreshes the board. Check: one fast test in `extensions/backlog/test/web/`: change the Status choice to `Done`; the edit action receives the task and `Done`, the board read runs again, and the notice holds the write's commit subject.
- [ ] #3 A failed status or milestone change shows the reason under the detail view header, and the choice shows the task's recorded value. Check: one fast test in `extensions/backlog/test/web/`: reject the edit action with `boom` once for the Status choice and once for the Milestone choice; each alert under the header reads `boom`, and each choice still reads the task's recorded value.
- [ ] #4 The detail view meta line shows a Milestone choice that offers None first, then the board's milestones in order, each with its ID and title, with the task's current milestone chosen; a task whose milestone the ledger no longer lists shows that ID chosen. Check: one fast test in `extensions/backlog/test/web/`: render tasks with a listed milestone, with none, and with a milestone ID the board does not list; each choice's options and chosen value match.
- [ ] #5 Choosing a milestone writes it, and choosing None clears the task's milestone; each refreshes the board and shows the commit subject notice. Check: one fast test in `extensions/backlog/test/web/`: choose `m-0`, then None; the first write sets `m-0`, the second clears the milestone, the board read runs after each, and the notice shows each subject.
- [ ] #6 A board status write runs `backlog task edit <id> -s <status>` through the CLI, commits only the task's file, and records the subject `Ledger: edit <id> - status <status>`. Check: one fast test in `extensions/backlog/` with the scripted CLI: the action sends those arguments, the commit changes only the task's file, and the subject is `Ledger: edit WORK-2 - status Done`.
- [ ] #7 Setting a task's milestone runs `backlog task edit <id> -m <milestone>`, commits only the task's file, and records the subject `Ledger: edit <id> - milestone`. Check: one fast test in `extensions/backlog/` with the scripted CLI: the action sends `task edit WORK-2 -m m-0`, the commit changes only the task's file, and the subject is `Ledger: edit WORK-2 - milestone`.
- [ ] #8 Clearing a task's milestone runs `backlog task edit <id> --clear-milestone`, commits only the task's file, and records the subject `Ledger: edit <id> - milestone`. Check: one fast test in `extensions/backlog/` with the scripted CLI: the clear sends `--clear-milestone`, the commit changes only the task's file, and the subject is `Ledger: edit WORK-2 - milestone`.
- [ ] #9 On the column layout, dragging a card and releasing it over another status column writes that column's status; the board refreshes and shows the commit subject notice. Check: one fast test in `extensions/backlog/test/web/`: start a drag on a card in `To refine`, move over `To implement` and release; the edit action receives `To implement`, the board read runs again, and the notice holds the commit subject.
- [ ] #10 Releasing a dragged card on its own column or outside every column sends no write. Check: in the same fast test as criterion 9, after the drop that writes, release a dragged card on the source column and then outside every column; the edit action is not called again.
- [ ] #11 A failed drag shows the reason in an error notice and starts no refresh. Check: one fast test in `extensions/backlog/test/web/`: reject the edit action with `boom`; the notice has level `error` and message `boom`, and the board read does not run again.
- [ ] #12 Clicking a card still opens the task detail view. Check: the existing fast test in `extensions/backlog/test/web/board.test.ts` that opens a card and reaches the detail view (`shows the type chip in the task view header after the status…`) passes unchanged on the base revision and after the change.
- [ ] #13 The Backlog README's "Writing from the board" section describes the Status and Milestone choices, the drag between columns, and the new edit action with its commit subjects, and its count of board actions matches the actions `refs.ts` exports. Check: read `extensions/backlog/README.md` next to `extensions/backlog/refs.ts`.
- [ ] #14 The detail view matches the approved `detail-status-milestone-desktop.png` and `detail-status-milestone-phone.png`: the Status choice sits where the status chip was, the Milestone choice sits in the meta line, both are quiet chips with a chevron, and a failed change shows the reason in red under the header. Check: preview screenshots at desktop width and 390 px next to the approved images, approved by the user.
- [ ] #15 While a card is dragged over another column, the board matches the approved `board-drag.png`: the source card fades in place, the column under the pointer takes the brand border and reads `Drop to move to <status>`, and the card under the pointer follows with a small tilt and a shadow; after the drop, the card sits in the new column and the task detail view stays closed. Check: preview screenshots taken during the drag and after the drop, next to the approved image, approved by the user.
- [ ] #16 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
<!-- SECTION:NOTES:END -->

---
id: ULT-14
title: Edit a task from the Backlog board
status: To refine
assignee: []
created_date: '2026-12-05T20:34:33Z'
updated_date: '2026-12-17T16:10:15Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->

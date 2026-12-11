---
id: ULT-35
title: Mark subtasks and dependencies on a Backlog card
status: Done
assignee: []
created_date: '2026-12-06T14:10:33Z'
updated_date: '2026-12-11T03:11:24Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 43000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Show on a card that its task has subtasks or dependencies. The user's words: "As a follow up task I would like to add to the cards to show if it has subtasks or dependencies."

Today a card shows the task ID, the priority, the title, the labels, the acceptance criteria count and the milestone. Nothing on the card says that the task is a parent or that it waits on another task. The task read behind the board already returns both lists, `subtasks` and `dependencies`, so the board holds the data it needs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A card whose task has subtasks shows a mark with the number of its subtasks. Check: `pnpm test extensions/backlog/`, a render case for 13 subtasks.
- [x] #2 A card whose task has dependencies shows the number of them Done over the number of them. Check: the same suite, one dependency Done and one not, which renders `1/2`.
- [x] #3 A dependency in the ledger's last configured status counts as Done, and a dependency in any other status does not. Check: the same suite, with a status the ledger does not configure.
- [x] #4 A task with no subtasks and no dependencies shows neither mark. Check: the same suite.
- [x] #5 A screen reader reads each mark as text that names what it counts: `13 subtasks`, `1/2 dependencies complete`. Check: the same suite, on the rendered text.
- [x] #6 The card looks as the approved mock does: the marks after the criteria count, before the milestone, in the row's size and color. Check: a screenshot of the running board next to `backlog/assets/ult-35/card-marks.png`.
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

A board card says nothing about a task's place in the ledger's tree. A task that groups 13 subtasks looks like any other card, and so does a task that waits on another one. The only place that shows both relations is the task detail view.

**Why:** "as a follow up task I would like to add to the cards to show if it has subtasks or dependencies." Success: from the board, a person sees which cards are parents, and how much of what they wait on is done, without opening each task.

### Outcome

A card shows the number of subtasks of its task, and the number of its Done dependencies over all of them, in the meta row beside the acceptance criteria count.

### Approach

The two marks sit in the meta row, after the acceptance criteria count and before the milestone: a child arrow with the number of subtasks (`↳ 13`), then a chain with the dependencies Done over all of them (`1/2`). They take the row's look: a 12 px icon, the number in the row's mono size, the muted color, and one line of screen-reader text each. The row already wraps, so a narrow card keeps working.

The header of the detail view renders the same meta row, so it shows the same two marks. The Dependencies and Subtasks sections of the detail view stay as they are.

![The marks on four cards, and the same marks in the detail view header](../assets/ult-35/card-marks.png)

The data comes from the board read's one CLI call. That call returns the parent of each task and its dependencies, but not the list of a task's subtasks, so the subtask count is the number of board tasks that name this task as their parent. No extra CLI call is added.

A dependency counts as Done when its task holds the ledger's last configured status, the status the `close` action moves a task to. The board read appends a status that the ledger does not configure, so its last entry is not always the done status.

### Scope

**Size:** small change, `extensions/backlog`.

**Non-goals:**
- Do not make a mark a control or a link. The card opens the task, and ULT-36 makes the IDs in the detail view links.
- Do not change the Dependencies and Subtasks sections of the detail view.
- Do not add a mark to the task mention chip.
- Do not count only the unfinished subtasks, or add a second number to either mark.

**Files:** `extensions/backlog/` (source, README, tests).

**Related tasks:** ULT-36 shows dependency and subtask IDs as links in a task, the same two lists in the detail view. No order between the two tasks.

### Decisions

1. The dependency mark shows both numbers, the ones Done over all of them, as the acceptance criteria count does. [user] Rejected: counting only the ones not Done yet, because 11 of the 14 cards with dependencies would then show nothing.

### Choices I made

- The subtask mark counts all children, not the Done ones: the user asked to see that a task has subtasks.
- The marks show on the card and in the detail view header, because the two places render one meta row; separating them would be new code.
- Child arrow and chain icons: the criteria count uses a list-checks icon, so the other two marks need shapes that read apart from it at 12 px.
- A task with no subtasks and no dependencies shows no mark, so most cards look as they do today.
- A relation to an archived task counts as the board shows it: an archived child is not counted, and an archived dependency counts as not Done. No live task refers to an archived one today: the 4 archived tasks have no live children and no live dependents.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 1f2141f5

Origin: #18269, "As a follow up task I would like to add to the cards to show if it has subtaks or dependencies." Created in f03f02adf. Siblings: ULT-36.

Record: type feature; refinement updates the existing criteria; no open points.

Estimate: complexity 3, effort 3, uncertainty 3; one branch.
- extensions/backlog only: `refs.ts`, `server.ts`, `web.tsx`, a card test and `README.md`, so 5 files in one owner folder. The data premise is false, so the server read must change too.

Claims tested:
- "The task read behind the board already returns both lists, `subtasks` and `dependencies`, so the board holds the data it needs.": false. Evidence: `refs.ts:4` gives `TaskSummary` 8 fields and neither list; `server.ts:358` `taskSummary()` keeps those 8 fields and `server.ts:432` (`tasks.map(taskSummary)`) runs every board task through it; `backlog task list --json` prints the keys `id,title,status,archived,type,priority,project,assignees,reporter,labels,milestone,parentTaskId,acceptanceCriteriaCompleted,acceptanceCriteriaCount,dependencies,references,modifiedFiles,ordinal,createdAt,updatedAt,dueDate,isReady`, so the list has `dependencies` and `parentTaskId` but no `subtasks`.
- "Nothing on the card says that the task is a parent or that it waits on another task.": holds. Evidence: `grep -n 'parentTaskId\|subtasks\|dependencies' extensions/backlog/web.tsx` returns only line 580 (`task.dependencies`) and line 585 (`task.subtasks`), and both are in the task detail panel; `Card` (`web.tsx:265`) renders the ID, the priority, the title, the labels and `TaskMeta`.
- "Today a card shows the task ID, the priority, the title, the labels, the acceptance criteria count and the milestone.": holds. Evidence: `sed -n 280,310p extensions/backlog/web.tsx` shows `task.id`, `Priority`, `task.title`, the label spans and `TaskMeta`; `TaskMeta` (`web.tsx:211`) prints the criteria count and the milestone.
- Title: the title and the description agree.

Paths checked: `extensions/backlog/web.tsx`, `extensions/backlog/refs.ts`, `extensions/backlog/server.ts`.

Context:
- Today: the board read keeps 8 fields per task (`refs.ts:4`, `server.ts:358`). The card (`web.tsx:265`) shows the ID, the priority, the title, the labels, the criteria count and the milestone. The task detail panel (`web.tsx:580-588`) is the only place that shows dependencies and subtasks, as one line of IDs.
- The ledger holds 88 tasks, 14 with dependencies and 15 with a parent task (`node -e` over `backlog task list --json`), so the marks would show on about one card in six.
- related: ULT-36 (To refine), the same two relationships in the task detail view, not on the card; the sibling of the same conversation.
- related: ULT-38 (To refine), another field on the same card, `extensions/backlog/web.tsx`.
- related: ULT-27 (To refine), the same board and `extensions/backlog/web.tsx`, a different outcome (grouping into lanes).
- Milestone: m-0; it fits, because ULT-38 (a badge on a card), ULT-27 (swim lanes) and ULT-14 (edit a task from the board) share the owner folder and the board card subject.

Questions for the user:
- Where does the subtask count come from, because the board read has no subtask list today: from the `parentTaskId` of the other tasks in the board read, or from a new field on the board read?
- Does the dependency mark count every dependency, or only the ones that are not Done? The criteria say "the number of dependencies" and the code cannot settle the meaning.

Not checked: the card render in a browser, because the mark does not exist yet; the board e2e tests were not run.

Approved by the user on 2026-12-11 in #105095.

Rejected: counting only the dependencies that are not Done, because 11 of the 14 cards with dependencies would then show nothing.
Rejected: counting every dependency as one plain number, because the card then cannot say whether the task still waits on something. The user chose the two numbers of the acceptance criteria count.

The visual moved to `backlog/assets/ult-35/card-marks.png`.

## Implementation 2026-12-11

Commit `0d65ccc5` in the branch `ultimate/2d418b-106811`, in `extensions/backlog`.

- Criterion 1: `pnpm test extensions/backlog/` renders `13 subtasks` for a task with 13 subtasks, in `test/web/card-marks.test.ts`.
- Criterion 2: the same suite renders `1/2 dependencies complete` for one dependency Done and one not Done. `test/server.test.ts` renders `2/3` for two of three dependencies Done.
- Criterion 3: the server suite gives a dependency in `Shipped` no Done count. The ledger does not configure `Shipped`, and the board read then puts it last in `statuses`.
- Criterion 4: the same suite renders nothing for a task with no subtasks and no dependencies, and for a board task with no relations.
- Criterion 5: the same suite reads the rendered text `13 subtasks` and `1/2 dependencies complete`, which is what a screen reader speaks.
- Criterion 6: the screenshot of the running board on the branch at `http://127.0.0.1:4799` beside the mock, dark theme:

![The running board beside the mock](../assets/ult-35/board-marks.png)

The detail view header showed the same marks in the same screenshot run, in the dark theme, the light theme and at 390 px width.

Checks: `pnpm check` passed. `pnpm test extensions/backlog/` passed 70 tests. `pnpm test:e2e extensions/backlog/` passed 23 tests. The board read counts both relations from its one `backlog task list --json` call, so a card adds no CLI call.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as ed0738704f93e8cea8c017eae50b1582e2da11c8 on ulti-agent-main (#24069), 2 commits.

The board card now shows two marks in its meta row, after the acceptance criteria count and before the milestone. A child arrow gives the number of tasks that name this card's task as their parent, and a chain gives the dependencies Done over all of them. The detail view header renders the same row. The board read counts both relations from its one task list call, and a dependency counts as Done only when its task holds the ledger's last configured status. The task notes hold the screenshot of the running board beside the approved mock, and the commit records that the backlog fast tests, the backlog e2e tests and pnpm check passed. A limit stays: the full pnpm test timed out 45 core tests on the shared host while another agent ran e2e suites, and no acceptance criterion depends on that run. This audit does not land or push the work.
<!-- SECTION:FINAL_SUMMARY:END -->

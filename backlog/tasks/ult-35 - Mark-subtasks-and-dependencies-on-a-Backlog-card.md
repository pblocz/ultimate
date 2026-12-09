---
id: ULT-35
title: Mark subtasks and dependencies on a Backlog card
status: To refine
assignee: []
created_date: '2026-12-06T14:10:33Z'
updated_date: '2026-12-09T19:43:47Z'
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
- [ ] #1 A card whose task has subtasks shows a mark with the number of subtasks.
- [ ] #2 A card whose task has dependencies shows a mark with the number of dependencies.
- [ ] #3 A task with neither shows no mark.
- [ ] #4 A screen reader reads each mark as text that names what it counts.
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
<!-- SECTION:NOTES:END -->

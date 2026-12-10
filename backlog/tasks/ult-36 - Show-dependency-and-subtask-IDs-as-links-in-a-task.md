---
id: ULT-36
title: Show dependency and subtask IDs as links in a task
status: To refine
assignee: []
created_date: '2026-12-06T14:10:38Z'
updated_date: '2026-12-09T19:44:12Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 44000
complexity: 2
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Open a task from its dependencies and subtasks. The user's words: "fix the display of dependencies, I can see Dependencies ULT-34.5, ULT-34.7 as text in one task, without links".

The detail view joins the IDs of the dependencies into one paragraph, and the same for the subtasks. Each ID should open that task, the way a task ID in a message does today.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each dependency ID in a task detail view is a link that opens that task.
- [ ] #2 Each subtask ID in a task detail view is a link that opens that task.
- [ ] #3 An ID the ledger does not hold stays plain text and says the ledger does not list it.
- [ ] #4 Back from a task opened by a link returns to the task you came from.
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

Origin: #18269, "Another follow up task is to fix the display of dependencies, I can see Dependencies ULT-34.5, ULT-34.7 as text in one task, without links". Created in f03f02adf. Siblings: ULT-35.

Record: type feature; refinement updates the existing 4 criteria; no plan; no open points in the task.

Estimate: complexity 2, effort 3, uncertainty 3; one branch.
- The detail view and the message chip are in extensions/backlog (`web.tsx`, `mention.tsx`) with their test folder: one owner folder and 3 to 4 files. Criterion #4 also needs new navigation state beside the single `selected` value (web.tsx:611).

Claims tested:
- "The detail view joins the IDs of the dependencies into one paragraph, and the same for the subtasks": holds. Evidence: `grep -n 'dependencies.join\|subtasks.join' extensions/backlog/web.tsx` returns line 582 and line 587, each inside `<p className="font-mono text-[12px] wrap-anywhere">`.
- "I can see Dependencies ULT-34.5, ULT-34.7 as text in one task, without links": holds. Evidence: `ls backlog/tasks | grep -E 'ult-34\.(5|7)'` lists both task files, and web.tsx:582 prints the list joined with no anchor.
- "Each ID should open that task, the way a task ID in a message does today": holds, as an absence in the detail view and an existing path in a message. Evidence: `npx vitest run extensions/backlog/test/web/mention.test.ts` passes 4 tests, and mention.tsx:41-50 sets the selected task and calls `showSurface('backlog')`.
- Title: the title claims less than the task does, because criterion #3 (an ID the ledger does not hold says so) and criterion #4 (Back returns to the task you came from) go beyond showing IDs as links.

Paths checked: `extensions/backlog/web.tsx`, `extensions/backlog/mention.tsx`, `web/src/components/ai/mentions.ts`.

Context:
- Today: `DetailView` prints the two lists as joined text (web.tsx:580-588); the button reads "Back to board" and clears the one `selected` state (web.tsx:462, 611, 662-666); a task ID in a message becomes a chip that selects the task and shows the surface (mention.tsx:29-55); an ID the ledger does not hold keeps its text and shows no note (mention.tsx:58-62).
- related: ULT-15, Done, which built the message chip in `mention.tsx` and `mentions.ts` that this task would reuse.
- related: ULT-14, which names `extensions/backlog/web.tsx` to edit a task from the board, a different outcome.
- related: ULT-35, the sibling from the same message, which marks the same `subtasks` and `dependencies` lists on a card.
- Milestone: m-0; it fits, because ULT-27 and ULT-35 sit in it with the same owner folder, `extensions/backlog`.

Questions for the user:
- Criterion #4 asks that Back returns to the task you came from. Today Back returns to the board from one `selected` value (web.tsx:662-666). Does the task include the history that this needs, because that adds navigation work to the links?
- Criterion #3 asks that an ID the ledger does not hold says the ledger does not list it. Today the message chip shows the bare text with no note (mention.tsx:58-62). Which note does the detail view show?

Not checked: a click on a chip and on Back in a running host, because the mention test mocks `showSurface` and `useExtensionUiState`; a rendered detail view with a linked dependency, because no test renders `DetailView` today.
<!-- SECTION:NOTES:END -->

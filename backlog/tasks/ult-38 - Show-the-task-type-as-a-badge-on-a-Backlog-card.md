---
id: ULT-38
title: Show the task type as a badge on a Backlog card
status: To refine
assignee: []
created_date: '2026-12-06T14:26:14Z'
updated_date: '2026-12-09T19:43:57Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 48000
complexity: 2
effort: 2
uncertainty: 2
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Show the type of a task on its card. The user's words: "add a task also for showing the type of card on the board, right now there is no badge for that".

The ledger keeps a type for each task: bug, feature, enhancement, task, chore, docs, spike or epic. A card shows the ID, the priority, the title, the labels, the acceptance criteria count and the milestone. It shows no type. The board read returns no type either, so the field does not reach the card today.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A card shows the type of its task as a badge.
- [ ] #2 A card whose task has no type shows no badge.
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

Origin: #18269, "add a task also for showing the type of card on the board, right now there is no badge for that". Created in 3dfc4e17f. Siblings: none.

Record: type feature; refinement updates the existing 2 criteria; no open points.

Estimate: complexity 2, effort 2, uncertainty 2; one branch.
- One owner folder, `extensions/backlog`: `refs.ts`, `server.ts`, `web.tsx` and one test file. The two criteria are already written and no open point remains.

Claims tested:
- "The ledger keeps a type for each task: bug, feature, enhancement, task, chore, docs, spike or epic": holds. Evidence: `cat backlog/config.yml` prints `types: ["bug", "feature", "enhancement", "task", "chore", "docs", "spike", "epic"]`.
- "A card shows the ID, the priority, the title, the labels, the acceptance criteria count and the milestone. It shows no type.": holds. Evidence: `sed -n 263,310p extensions/backlog/web.tsx` shows `Card` with the ID, `Priority`, the title, the labels and `TaskMeta` (criteria count and milestone), with no type.
- "The board read returns no type either, so the field does not reach the card today.": holds. Evidence: `extensions/backlog/refs.ts:4` `TaskSummary` lists 8 fields and no `type`, and `extensions/backlog/server.ts:358` `taskSummary` copies only those 8. `backlog task list --json` prints `"type": "feature"`, so the CLI supplies the field and the board read drops it.
- "right now there is no badge for that": holds. Evidence: the same `Card` render, and `sed -n 460,515p extensions/backlog/web.tsx` shows the task view with the status, the priority, the criteria count and the milestone, with no type.
- Title: the title and the description agree.

Paths checked: `extensions/backlog/web.tsx`, `extensions/backlog/refs.ts`, `extensions/backlog/server.ts`.

Context:
- Today: the `board` action (`extensions/backlog/server.ts:420`) runs `backlog task list --json` and keeps 8 fields per task; `Card` (`extensions/backlog/web.tsx:263`) shows the ID, a priority chip, the title, the labels, and `TaskMeta` with the criteria count and the milestone. `taskSummary` (`server.ts:358`) drops every other field of the CLI output.
- related: ULT-35, the same `Card` and the same milestone m-0; it adds the subtask and dependency marks, a different outcome.
- related: ULT-27, the same `web.tsx` board grid; it groups the columns into swimlanes, a different outcome.
- Milestone: m-0 Backlog extension; it fits, because ULT-35, ULT-36 and ULT-14 share the owner folder and the board subject.
- Data: 43 of the 88 entries that `backlog task list --json` returns carry `"type": null` (5 bug, 2 chore, 2 docs, 3 enhancement, 2 epic, 29 feature, 2 spike), so the no-badge case of criterion 2 covers most of the board today.

Questions for the user:
- Should the task view that a card opens also show the type? The description names the card only, and the task view (`extensions/backlog/web.tsx:468-513`) shows the status, the priority, the criteria count and the milestone without a type, so the two screens would differ.

Not checked: the card render in a browser (no preview run), and the board tests that a change would touch (`extensions/backlog/test/server.test.ts`, `extensions/backlog/test/web/`); triage ran no test suite.
<!-- SECTION:NOTES:END -->

---
id: ULT-65
title: >-
  Record who started a branch, such as the user from the Branch pill or the
  Board
status: To refine
assignee: []
created_date: '2026-12-07T23:33:50Z'
updated_date: '2026-12-09T20:01:27Z'
labels:
  - lineage
  - coding-workflow
  - branches
milestone: m-1
dependencies: []
ordinal: 76000
complexity: 4
effort: 4
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, from the ULT-64 refinement (#48318): "we could probably want to maybe track who started, so for example, from the pill we say started by the user, from the board we say started from the board." Then: "record the follow up task to track the starter user / board etc".

Today the tally line of a branch is `#<branch> started by #N (@name) from #<root>/<at>: <intent>` when `lineage.branch` gets `by`, and `#<branch> started from #<root>/<at>: <intent>` without it (`extensions/lineage/server.ts:756, 816-821`). `by` is a conversation ID only. A branch from the Branch pill reads "started by #<id> (@ultimate)", although the user typed the request. ULT-64 decided that a branch with no `starter` argument (a Board start) has no "started by" in its tally line.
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
## Triage 2026-12-09, checked at 9cf2b9db

Origin: #48318, "17: I mean we could probably want to maybe track who started, so for example, from the pill we say started by the user, from the board we say started from the board. That might be an option. But if it's too much work, then no start it by is fine.", and the note on message 918: "Ok, record the follow up task to track the starter user / board etc". Created in 1f3224358. Siblings: ULT-66.

Record: type none; no criteria and no plan; no open points.

Estimate: complexity 4, effort 4, uncertainty 4; likely split.
- The record needs a new value beside `Started.by` (`extensions/messages/api.ts:18`, or a coding-workflow document), both callers (`extensions/coding-workflow/branchmode.tsx:173`, `extensions/backlog/actions.tsx:652`) and the tally (`extensions/lineage/server.ts:755-757`): three to four owner folders. E2e tests and two READMEs also change. Two points need the user.

Claims tested:
- "the tally line of a branch is `#<branch> started by #N (@name) from #<root>/<at>: <intent>` when `lineage.branch` gets `by`, and `#<branch> started from #<root>/<at>: <intent>` without it": holds. Evidence: `sed -n '755,757p' extensions/lineage/server.ts` prints ``return `#${branch} started${caller ? ` by ${caller}` : ''} from #${from}/${at}: ${intent}` ``.
- "`by` is a conversation ID only": holds. Evidence: `grep -n "Started = defineDoc" -A1 extensions/messages/api.ts` prints `defineDoc<{ by?: number; at?: number }>`.
- "A branch from the Branch pill reads "started by #<id> (@ultimate)", although the user typed the request": holds. Evidence: `branchmode.tsx:173` passes `starter: conversation`, `start.ts:108` passes it as `by`, `lineage/server.ts:817-820` writes `#<id> (@<name>)` from the standing index, and `test/e2e/start-branch.test.ts:305` expects `(@ultimate)`.
- "ULT-64 decided that a branch with no `starter` argument (a Board start) has no "started by" in its tally line": holds. Evidence: `backlog/actions.tsx:649-652` passes no `starter`, `start.ts:103` reads "tally line names only a `starter` given here", and `start-branch.test.ts:304` expects no "started by".
- The idea itself, "track who started": holds, no start source exists. Evidence: `grep -rn "pill\|'board'" extensions/lineage/server.ts extensions/coding-workflow/start.ts extensions/coding-workflow/branch.ts` prints only `host.doc('board')` at `lineage/server.ts:476`, which reads the messages log.
- Title: the title and the description agree.

Paths checked: `extensions/lineage/server.ts`, `extensions/coding-workflow/start.ts`, `extensions/coding-workflow/branch.ts`, `extensions/coding-workflow/branchmode.tsx`, `extensions/messages/api.ts`, `extensions/backlog/actions.tsx`, `extensions/supercoordinator/server.ts`.

Context:
- Today: the composer's Branch mode (`label: 'Branch'`, `branchmode.tsx:161`) and the Board dialog (`backlog/actions.tsx:652`) both call `coding-workflow.startBranch`. The composer passes the conversation it runs in as `starter`; the Board passes none. Lineage writes `#<branch> started by #<id> (@<name>)`, and the name comes from the standing index, so a user start in @ultimate's conversation reads "@ultimate". The starter conversation is already recorded for every branch in `Started.by` (`branch.ts:238-239`), also for a Board start through `extensions/supercoordinator/server.ts:38`. What is missing is the start source, not a starter.
- ULT-64.2 (Done) leaves the start source to this task: "Do not record the start source (the user, the Board) in the tally line. ULT-65 owns it."
- ULT-34.12 (Done) leaves the record to this task: "Do not record who started the branch: ULT-65 owns that.", and "No order is needed."
- `extensions/coding-workflow/README.md:47-48` says `Started.by` "only names who gets told", so the existing record does not say who started the work.
- related: ULT-58, the same branch-start path and the same owner folders (`start.ts`, `branchmode.tsx`, `lineage/server.ts`).
- related: ULT-42, the `Started.by` record in `extensions/lineage` and `extensions/messages`.
- Milestone: m-1; it fits, because ULT-64 and ULT-64.2 in it share the branch-start subject and the same owner folders.

Suggestions:
- type: `feature`, because the task adds a recorded start source and it has no type today.

Questions for the user:
- What must the record tell apart, and where must it show: the tally line, `Started.by`, or the branch's row? The code names the starter conversation only, so the facts do not settle it.
- Does your condition still apply, "if it's too much work, then no start it by is fine"? The change touches three to four owner folders.

Not checked: the e2e tests that assert the tally line were read, not run; a run needs the lineage fixture and more than two minutes.
<!-- SECTION:NOTES:END -->

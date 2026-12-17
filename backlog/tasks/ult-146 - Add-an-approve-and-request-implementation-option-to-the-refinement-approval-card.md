---
id: ULT-146
title: >-
  Add an approve-and-request-implementation option to the refinement approval
  card
status: To refine
assignee: []
created_date: '2026-12-17T01:27:43Z'
updated_date: '2026-12-17T01:47:41Z'
labels:
  - ledger
  - workflow
dependencies: []
priority: medium
type: feature
ordinal: 179000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "we added a approve and implement here option on refinement, I want another one that is approve and request implementation that start the implementation branch or sends a message to the supercoordinator to start it"

The refinement approval card today offers `Approve` and `Approve and implement here`. This idea adds an option that records the approval, starts the implementation branch, or sends a message to the supercoordinator to start it.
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
Refinement in progress, #270686. Decision [user, message 2659]: the refinement branch starts the implementation branch itself when it can; if it cannot, it asks its starter for it. The user gave this as a free-text answer after the two mechanisms were shown: (a) the branch asks its starter to start the branch, or (b) the branch starts the branch itself.

Facts checked in the code: the approval card and its options are text in `extensions/backlog/skills/refine-task/SKILL.md` Step 7, not code. `conclude {text, wake: true}` (`extensions/lineage/conclude.ts`) wakes the recorded starter (`Started.by`) and sends nothing when the branch has no starter. `LineageApi.start` (`extensions/lineage/api.ts`, `extensions/lineage/server.ts`) is the one start; the `branch` tool forks the caller, and the user action `startBranch` forks the named starter else conversation 1 and asks the `lineage.branch-starter` point for the starter. The `backlog` tool's `implement {id}` action (`extensions/backlog/server.ts`) is the same-branch path. `parseBranchTask` accepts `To implement` and yields `kind: 'implementation'`; the `start-task` reactor moves the task to `In progress` after the forked branch's `coding-workflow.branch-started` event. The board's Start branch dialog sends `Start work on ledger task ULT-n.` with `settings: {task: id}` and no `starter`.
<!-- SECTION:NOTES:END -->

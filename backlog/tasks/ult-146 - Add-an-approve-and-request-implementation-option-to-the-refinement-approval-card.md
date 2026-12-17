---
id: ULT-146
title: >-
  Add an approve-and-request-implementation option to the refinement approval
  card
status: To refine
assignee: []
created_date: '2026-12-17T01:27:43Z'
updated_date: '2026-12-17T02:30:27Z'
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

Refinement in progress, #270686. Decision [user, message 2659]: the refinement branch starts the implementation branch itself when it can; if it cannot, it asks its starter for it. Decision [user, message 2666]: the behavior goes in the skill; the coordinator definition as it is today does not constrain the design. User rejected a dedicated `backlog` tool action [message 2664]: the branch settings `{task}` already link the task and move it to `In progress`, and the start belongs to starting a branch.

Fact checked in the code and in this branch's own tools: a coordinator branch is not offered the deferred `branch` tool today. `configureCoordinator` (`extensions/lineage/branch.ts`) loads only `conclude` for a branch, and `definitionAgent` loads a deferred tool only when the definition names it; the `coordinator` definition names none. `branch-work` says: "If `branch` is not offered, do not try to start one." The `branch` tool forks its caller, records the caller as the new branch's starter, and uses the project root as the folder unless `path` is given (`branchTool`, `branchFolder`).

Draft fix [agent, message 2670 context, not a user decision]: `extensions/lineage/agents/coordinator.md` loads `branch` (`deferredTools: [branch]`); `branchTool` uses the caller branch's folder when `path` is omitted; the `refine-task` skill starts the branch with the prompt `Start work on ledger task ULT-n.` and `settings: {task: 'ULT-n'}` after the `To implement` approval write, and concludes with a request to its starter when the tool is not offered or the call fails.
<!-- SECTION:NOTES:END -->

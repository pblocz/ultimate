---
id: ULT-146
title: >-
  Add an approve-and-request-implementation option to the refinement approval
  card
status: To refine
assignee: []
created_date: '2026-12-17T01:27:43Z'
updated_date: '2026-12-17T11:36:28Z'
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

Refinement in progress, #270686. Independent refinement review (`refinement-review`, no blocking findings) and its results:
- Evidence gap, minor: the branch-`branch`-call with `settings: {task}` on a `To implement` task has no fast test; the prior criteria only checked skill text. Fixed: added a criterion for one fast test in `extensions/backlog/test/` over lineage and backlog, a preserved-behavior check that passes on the base revision.
- Evidence gap, minor: the offered-tools check was vague. Fixed: the criterion names the branch conversation's agent offered tools list.
- Evidence gap, minor: the review criterion is a process step. No change: the `refine-task` skill requires the review criterion word for word for a task that changes source, and the landing audit checks it.
- Documentation gap, the user's attention: the rule that a branch starts another only on a user's card, and that the new branch's starter is the calling branch, was in no design page. Fixed: added `docs/architecture/conversations-and-branches.md` to the Files list with a criterion in its `How a branch starts` section.
- Documentation gap: the lineage README folder paragraph says "without it, the project root" and would become false. Fixed: the README criterion names the `Where a branch runs` section and the coordinator text.
- Gap, the user's attention: who receives the landing, conclusion and user-input notes of the implementation branch. Fixed in the draft: the Approach and Choices state that they go to the refinement branch (its starter), and questions still post to @ultimate. The starter stays the caller of `branch`; the user declined to choose the starter in message 2666.
- Gap, the user's attention: which branches get the `branch` tool. Fixed: a Choice states that every coordinator branch loads `branch`, and `branch-work` limits its use to a user's card request.
- Gap, minor: the success conclusion could read as a request to the starter. Fixed: the success criterion and the skill say the success report is not a request; the @ultimate rule applies to the fallback request.
- Gap, minor: the fork source is the refinement branch. No change: the reviewer settled it; the branch model context resets as for any branch, and the effect on the starter is stated.
- Answered: concluding the refinement branch stops no new branch; user and project `coordinator.md` overlays add to `deferredTools` and keep `branch`. Recorded, no change.
- Too much: Approach internals (`configureCoordinator`, the branch document). Fixed: the Approach now states the behavior and the names other files depend on.
- Too much: criteria 1 to 3 overlap. No change: each covers one behavior (the option, the write and start, the fallback).
- Too much: the review criterion. No change: required by the `refine-task` skill for a source change.

Refinement in progress, #270686. Correction [user, message 2668]: the task is documentation only. The user rejected the earlier draft fixes in `extensions/lineage/agents/coordinator.md` and `extensions/lineage/branch.ts`, and the design page change. The behavior is documented in the skills: the refinement branch starts the implementation branch itself when it can, and asks its starter when it cannot. The draft keeps only the `refine-task` skill, `references/ledger-write.md`, the `ledger` skill and the Backlog README. The earlier draft fixes and the independent review findings about code, the coordinator definition, the folder and the architecture page no longer apply. This replaces the draft fix in the note before the review note.

Refinement in progress, #270686. Decision [user, message 2670]: when the implementation branch starts, the refinement branch decides the folder or repository it starts in. The folder follows the task's Files list and the project instructions: if the work is only in built-in (`/repo/src`) changes, the branch starts in `/repo/src`; if it includes context files or general documentation from the parent repository, the branch starts in the parent repository (`/repo`), which holds `/repo/src`. The refinement passes that folder as `path` to the `branch` tool and names it in the request to its starter. This stays documentation only; the generic skill rule points to the project instructions for the folder names. Draft fix [agent, not a user decision]: Step 8 and `references/ledger-write.md` add the folder choice; the ledger skill and the Backlog README name it.

Refinement in progress, #270686. Correction [user, messages 2672 and 2676]: remove `extensions/backlog/skills/ledger/SKILL.md` from the Files list. The `ledger` skill is about how the ledger works and must not repeat or couple the branch refinement and implementation options. The draft changes the `refine-task` skill (Step 7, Step 8 and `references/ledger-write.md`) and the Backlog README only; the README documents the `refine-task` skill that the extension ships and is kept unless the user removes it. Criteria for the `ledger` skill are removed; the README criterion now covers the option, the write, the folder choice and both paths.
<!-- SECTION:NOTES:END -->

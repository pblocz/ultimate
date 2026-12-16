---
id: ULT-139
title: Continue from refinement into implementation in one branch for small tasks
status: To refine
assignee: []
created_date: '2026-12-16T00:23:25Z'
updated_date: '2026-12-16T00:37:03Z'
labels:
  - ledger
  - workflow
dependencies: []
type: feature
ordinal: 172000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "Right now we have the refinement and implementation as completely separate steps. We create a refinement branch, finish, conclude, and then I create a new branch for implementation. For some of the pretty simple tasks it's probably not necessary to have a second step. If the implementation can be done in 10 to 15 minutes without too much hassle, it's probably worth just continuing." Chosen direction (conversation #255374): one branch does both. After the user approves the refinement, the same branch continues as the implementation branch, with no second branch. Today the task status picks the branch type: a refinement branch has no audit and does not close the task, an implementation branch moves the task to In progress, passes the backlog.audit gate and closes the task after landing. The branch task kind in BranchSettingsDoc.task would have to change after approval, so this touches the backlog extension in /repo/src, and the refine-task and ledger skills. Open for refinement: how the user chooses this path (for example a third option on the approval card), whether a size gate offers it only for small changes, and the relation to ULT-8 (Explore an automated workflow around ledger tasks).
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
Refinement in progress, #255778. User decision (answer to "How should the user choose to continue in the same branch?"): the third option on the approval card is always shown, with no size check and no code logic. No check that the caller is the refinement branch of the task: the context tells that. The click does two things only: it moves the task directly to `In progress` (it skips `To implement`) and it sets `BranchSettingsDoc.task` of the branch to kind `implementation`. After that the branch follows the normal coding workflow. This replaces my draft proposal of a size check and a caller check.

Refinement in progress, #255778. User decision: the task changes only the active user copy of the refine-task skill (`/repo/data/shared/skills/refine-task`) and the bundled `ledger` skill (`src/extensions/backlog/skills/ledger`). The bundled refine-task copy stays as it is (older). Because the task changes files in `/repo` and `/repo/src`, the implementation branch runs on `/repo`. Mechanism (my choice, from the user's two steps): a new `backlog` tool action `implement {id}` that moves the task to `In progress` and sets `BranchSettingsDoc.task` of the calling conversation (`api.conversationId`) to `{id, kind: 'implementation'}`. No caller check, as the user decided.
<!-- SECTION:NOTES:END -->

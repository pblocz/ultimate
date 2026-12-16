---
id: ULT-139
title: Continue from refinement into implementation in one branch for small tasks
status: In progress
assignee: []
created_date: '2026-12-16T00:23:25Z'
updated_date: '2026-12-16T01:43:41Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `backlog implement {id}` moves the task to `In progress` and commits `Ledger: edit <id> - status In progress`. Check: a fast test in `extensions/backlog/test/server.test.ts` asserts the status and the commit subject; it fails before the change because the action does not exist.
- [ ] #2 The action sets `BranchSettingsDoc.task` of the calling conversation to `{id, kind: 'implementation'}`. Check: a fast test starts with `kind: 'refinement'` and asserts `implementation` after the call.
- [ ] #3 For an archived or unknown task, the action fails with the reason and leaves the doc as it was. Check: a fast test asserts the error and the unchanged doc.
- [ ] #4 After the action, the `ledger_task` prompt section gives the implementation guidance, not "Do not write code". Check: a fast test asserts the section text for the changed doc.
- [ ] #5 A call on a task already `In progress` writes no second commit and still sets the kind. Check: a fast test asserts one commit and the kind.
- [ ] #6 `refine-task` Step 7 lists "Approve and implement here", and Step 8 and `references/ledger-write.md` tell the agent to write with no `status`, call `implement`, and continue. Check: read the three places in `extensions/backlog/skills/refine-task`.
- [ ] #7 The `ledger` skill and the README describe the same-branch path and why the kind changes. Check: read `skills/ledger/SKILL.md` and `README.md`; each states the action, the two things it does, and the reason.
- [ ] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
A refinement branch ends at the approval. For a small task, the user must start a second branch for the implementation. The branch kind in `BranchSettingsDoc.task` is fixed at the start from the task status, so a refinement branch that writes code would land with no audit and the task would stay open.

**Why:** "For some of the pretty simple tasks it's probably not necessary to have a second step. If the implementation can be done in 10 to 15 minutes without too much hassle, it's probably worth just continuing." Success: one click on the approval card, and the same branch implements the task and closes it after the landing.

### Outcome
The approval card of a refinement has a third option, "Approve and implement here". After the click, the same branch is the implementation branch of the task, with the audit and the close after the landing.

### Approach
- The `backlog` tool gets a new action `implement {id}`. It does two things only: it moves the task to `In progress` (skipping `To implement`), and it sets `BranchSettingsDoc.task` of the calling conversation to `{id, kind: 'implementation'}`.
- The status write reuses the write of the `start-task` reactor. The audit gate, the `close-task` reactor and the `ledger_task` prompt section already read the kind, so they need no change.
- In `refine-task`, Step 7 always shows the third option. For that option, Step 8 writes the plan, criteria and notes with no `status`, calls `implement`, and continues with the coding workflow.

### Scope
**Size:** small, one branch on `/repo/src`.

**Non-goals:**
- Do not add a size check or a caller check. The option always shows.
- Do not change the landing audit, the close after landing, the Start branch dialog or the board.
- Do not change ULT-8 (Explore an automated workflow around ledger tasks). It has no order or code overlap.

**Files:**
- `extensions/backlog/server.ts`: the `implement` action.
- `extensions/backlog/README.md`: the action and why the kind changes.
- `extensions/backlog/skills/ledger/`: steps 2 to 4 name the same-branch path.
- `extensions/backlog/skills/refine-task/`: the third option in Step 7 and Step 8, and the write in `references/ledger-write.md`.

### Decisions
1. How does the user choose this path? The third option always shows, with no size check. [user]
2. Is a check needed that the caller is the refinement branch of the task? No, the context tells. [user]
3. What does the click do? Two steps: the task goes straight to `In progress`, and the kind becomes `implementation`. [user]
4. Which skill copies change? The built-in `refine-task` and `ledger` skills. [user]

### Choices I made
- The action name is `implement`: it says what the branch becomes.
- The action uses `api.conversationId` as the branch. It fails for an archived or unknown task before it changes the doc.
- A call on a task already `In progress` writes no second commit, as in `start-task`.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #255778. User decision (answer to "How should the user choose to continue in the same branch?"): the third option on the approval card is always shown, with no size check and no code logic. No check that the caller is the refinement branch of the task: the context tells that. The click does two things only: it moves the task directly to `In progress` (it skips `To implement`) and it sets `BranchSettingsDoc.task` of the branch to kind `implementation`. After that the branch follows the normal coding workflow. This replaces my draft proposal of a size check and a caller check.

Refinement in progress, #255778. User decision: the task changes only the active user copy of the refine-task skill (`/repo/data/shared/skills/refine-task`) and the bundled `ledger` skill (`src/extensions/backlog/skills/ledger`). The bundled refine-task copy stays as it is (older). Because the task changes files in `/repo` and `/repo/src`, the implementation branch runs on `/repo`. Mechanism (my choice, from the user's two steps): a new `backlog` tool action `implement {id}` that moves the task to `In progress` and sets `BranchSettingsDoc.task` of the calling conversation (`api.conversationId`) to `{id, kind: 'implementation'}`. No caller check, as the user decided.

Approved by the user on 2026-12-15 in #255778.
Rejected: a size check that offers the option only for small tasks, and a check that the caller is the refinement branch: the user called both needless logic.
Rejected: starting a second implementation branch from the refinement branch (approach A in #255374): the user chose one branch for both.
Refinement review (not independent; small change, one module): no findings. Each of criteria 1 to 5 has a fast test that fails before the change; 6 and 7 are text observations; 8 is the standard review criterion; no post-landing check. Documentation check: the README, the ledger skill and the user refine-task skill are in the Files list with criteria 6 and 7; no other design document names the branch kind.

Implementation in progress, #257143. User decision (2026-12-16, #257143): update the task to the paths that ULT-109 landed. ULT-109 moved `refine-task` from `data/shared/skills/refine-task/` in `/repo` into the built-in `extensions/backlog/skills/refine-task/` in `/repo/src` and removed the shared copy. All files of ULT-139 now live in `/repo/src`, so the implementation branch stays on `/repo/src` and no `/repo` branch is needed. The Files list drops the `src/` prefix, `extensions/backlog/skills/refine-task/` replaces `data/shared/skills/refine-task/`, the non-goal that protected the bundled `refine-task` copy is removed, and criterion 6 reads the three places in `extensions/backlog/skills/refine-task`. A scope change into `extensions/backlog/skills/refine-task/` has user approval in this note.
<!-- SECTION:NOTES:END -->

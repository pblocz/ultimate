---
id: ULT-139
title: Continue from refinement into implementation in one branch for small tasks
status: Done
assignee: []
created_date: '2026-12-16T00:23:25Z'
updated_date: '2026-12-16T02:34:06Z'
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
- [x] #1 `backlog implement {id}` moves the task to `In progress` and commits `Ledger: edit <id> - status In progress`. Check: a fast test in `extensions/backlog/test/server.test.ts` asserts the status and the commit subject; it fails before the change because the action does not exist.
- [x] #2 The action sets `BranchSettingsDoc.task` of the calling conversation to `{id, kind: 'implementation'}`. Check: a fast test starts with `kind: 'refinement'` and asserts `implementation` after the call.
- [x] #3 For an archived or unknown task, the action fails with the reason and leaves the doc as it was. Check: a fast test asserts the error and the unchanged doc.
- [x] #4 After the action, the `ledger_task` prompt section gives the implementation guidance, not "Do not write code". Check: a fast test asserts the section text for the changed doc.
- [x] #5 A call on a task already `In progress` writes no second commit and still sets the kind. Check: a fast test asserts one commit and the kind.
- [x] #6 `refine-task` Step 7 lists "Approve and implement here", and Step 8 and `references/ledger-write.md` tell the agent to write with no `status`, call `implement`, and continue. Check: read the three places in `extensions/backlog/skills/refine-task`.
- [x] #7 The `ledger` skill and the README describe the same-branch path and why the kind changes. Check: read `skills/ledger/SKILL.md` and `README.md`; each states the action, the two things it does, and the reason.
- [x] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Implementation in progress, #257143. Evidence at commit 196bbfa81:

- Criterion 1: `extensions/backlog/test/server.test.ts` case "Backlog implement action > moves a task in To refine straight to In progress and commits it" asserts the task file reads `In progress`, the commit subject is `Ledger: edit WORK-2 - status In progress`, and the CLI received `task edit WORK-2 -s In progress`. Failing run before the code on aef55168e with the new tests: `pnpm test extensions/backlog/test/server.test.ts -t "Backlog implement action"` reported 6 failed (the action does not exist and the call takes the edit path). Passing run at 196bbfa81: `pnpm test --run extensions/backlog/test/server.test.ts` reported 103 passed.
- Criterion 2: same file, case "changes the branch kind of the calling conversation to implementation" starts the doc with `{ task: { id: 'WORK-2', kind: 'refinement' } }` and asserts `{ task: { id: 'WORK-2', kind: 'implementation' } }` after the call. Fails before the change and passes at 196bbfa81 (same runs).
- Criterion 3: same file, case "fails for an archived, unknown or wrong-status task and leaves the branch kind as it was" asserts the archived error, the CLI not-found reason for WORK-9, the wrong-status error for Done, and that the doc and HEAD are unchanged. It also asserts that an uncommitted task file fails without changing the doc.
- Criterion 4: same file, case "gives the implementation guidance in the ledger_task section after the action" renders the section for the changed doc: the refinement guidance with `Do not write code` before the call, then `Ledger task: WORK-2 (implementation). Read the approved task with ...` after it.
- Criterion 5: same file, case "writes no second commit for a task already In progress and still sets the kind" asserts the commit count and HEAD are unchanged, no status edit CLI call ran, and the doc kind becomes `implementation`.
- Criterion 6: read at 196bbfa81. `extensions/backlog/skills/refine-task/SKILL.md` Step 7 lists "Approve and implement here"; Step 8 says to write the plan, criteria and notes with no `status`, call the `backlog` tool with `action: 'implement'`, and continue with `coding-execution`. `extensions/backlog/skills/refine-task/references/ledger-write.md` says the same for "Approve and implement here".
- Criterion 7: read at 196bbfa81. `extensions/backlog/skills/ledger/SKILL.md` and `extensions/backlog/README.md` both state the action `implement {id}`, that it moves the task to `In progress` and sets `BranchSettingsDoc.task` to `{id, kind: 'implementation'}`, and why the kind changes: a branch keeps the kind it had at the start, the landing audit runs only for an implementation branch, and only an implementation branch closes the task after landing.

Checks: `pnpm exec vp check --no-fmt extensions/backlog` found no errors; `pnpm exec vp lint extensions/backlog/server.ts extensions/backlog/test/server.test.ts` found no errors. Mutation at 196bbfa81: 38 mutants on the changed lines, 38 killed (100%), 0 survived.

Review, #262578, range aef55168e..196bbfa81: APPROVED
- [P3] Criterion 8 is open until the review is recorded, task notes: fixed in this Review section for 196bbfa81.
- [P3] Wrong-status guard, extensions/backlog/server.ts:1204: no change: the action matches the guard of the start-task reactor and the README states the accepted statuses.
- [P3] Ledger commit and branch kind are two steps, extensions/backlog/server.ts:1201-1212: no change: the doc changes only after the write succeeds, and a rerun after a doc commit failure writes no second commit.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-16T02:27:39Z

---

Landing audit #262703 checked 196bbfa: passed.
- Criterion 1: met. Commit 196bbfa81 adds the test "Backlog implement action > moves a task in To refine straight to In progress and commits it", which asserts the task status `In progress`, the commit subject `Ledger: edit WORK-2 - status In progress` and the CLI call. The commit message gives the failing run before the code (6 failed) and the passing run at the tip (103 passed).
- Criterion 2: met. Commit 196bbfa81 adds the test "changes the branch kind of the calling conversation to implementation", which starts from `kind: 'refinement'` and asserts `kind: 'implementation'` after the call. Same runs as criterion 1: 103 passed at the tip.
- Criterion 3: met. Commit 196bbfa81 adds the test "fails for an archived, unknown or wrong-status task and leaves the branch kind as it was", which asserts the three errors, the unchanged document and an unchanged HEAD. Same runs as criterion 1: 103 passed at the tip.
- Criterion 4: met. Commit 196bbfa81 adds the test "gives the implementation guidance in the ledger_task section after the action", which asserts `Do not write code` before the call and the implementation guidance after it. Same runs as criterion 1: 103 passed at the tip.
- Criterion 5: met. Commit 196bbfa81 adds the test "writes no second commit for a task already In progress and still sets the kind", which asserts the unchanged commit count, no status edit CLI call and the new kind. Same runs as criterion 1: 103 passed at the tip.
- Criterion 6: met. Read at 196bbfa81: `extensions/backlog/skills/refine-task/SKILL.md` Step 7 lists "Approve and implement here"; Step 8 says to write with no `status`, call `implement` and continue with `coding-execution`; `references/ledger-write.md` says the same.
- Criterion 7: met. Read at 196bbfa81: `extensions/backlog/skills/ledger/SKILL.md` and `extensions/backlog/README.md` each name `implement {id}`, state that it moves the task to `In progress` and sets the branch kind to `implementation`, and give the reason: a branch keeps its start kind, the landing audit runs only for an implementation branch and only an implementation branch closes the task.
- Criterion 8: met. The task notes hold `Review, #262578, range aef55168e..196bbfa81: APPROVED`. The range ends at the submitted tip, whose parent is aef55168e, and it holds only P3 findings, so no P0 to P2 finding needs a result.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 602be92c4bc6b3ae58bc986a2ab0a97a0d30bf08 on ulti-agent-main (#24069), 2 commits.

The branch adds the `backlog` tool action `implement {id}`, which moves a task to `In progress` and sets `BranchSettingsDoc.task` of the calling conversation to `{id, kind: 'implementation'}`. It changes the built-in `refine-task` skill to offer "Approve and implement here" and updates the `ledger` skill and the README. The commit message and task notes record a failing test run before the code and a passing run of `extensions/backlog/test/server.test.ts` (103 passed) at the tip, and the three text criteria were read at the tip. A recorded review covers the submitted tip with no P0 to P2 findings. The landing checks and the landing itself run after this audit.
<!-- SECTION:FINAL_SUMMARY:END -->

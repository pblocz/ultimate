---
id: ULT-64
title: Review and change how branches depend on the standing coordinator
status: Done
assignee: []
created_date: '2026-12-07T18:05:06Z'
updated_date: '2026-12-08T02:10:14Z'
labels:
  - coding-workflow
  - questions
  - branches
milestone: m-1
dependencies: []
type: epic
ordinal: 75000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "It seems that what we need to fix here is the branch dependency to the standing coordinator with the started pi." The task is "for discovering the current behavior, deciding on the desired behavior, and then implementing the decided behavior." In #46977 the user asked to keep the `ask_user` investigation out of ULT-34.10 and make this task a prerequisite.

What the refinement found:
- The Branch pill uses `coding-workflow.startBranch`. The action requires the standing coordinator's conversation ID. It forks the project tree's root, records that ID as the starter in `Started.by`, and starts the new branch without a model turn from the standing coordinator (`extensions/coding-workflow/start.ts`, `branch.ts`, and `extensions/lineage/server.ts`). The branch has no runtime owner. A runtime owner, a fork source, a recorded starter, and a Git worktree are different things.
- A branch sends its `ask_user` card straight to the user. The starter does not approve or relay it. The current coding rule uses `Started.by` to recognize a branch that can ask or report to the user. Branch question events and starter notices also read that record (`extensions/coding-workflow/server.ts`, `posted.ts`, `addresses.ts`, `conclude.ts`, and `extensions/messages/send.ts`).
- An ordinary conversation can ask through the separate `chat` rule with no owner and no parent (`extensions/questions/server.ts`; example #47999). Git Sync uses a chat with a worktree, not a branch in the project history (`extensions/project-git/sync.ts`). Automations create task-owned conversations (`extensions/automations/scheduler.ts`). Dream asks @ultimate to start a regular branch (`extensions/dream/server.ts`).

Trace the full behavior in refinement. Decide what a Board start needs from the standing coordinator, how branch and chat permissions should work, and where starter notices should go. Implement only the approved behavior. Keep ULT-34.10's Board controls out of this task. ULT-42 separately tracks where messages go after the standing conversation rotates.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Goal

The user's words (#48318): "the overarching goal is get closer to decoupling branches from the supercoordinator." The two subgoals "are basically consequences of this original coupling": ask the user from anywhere, and branches that do not depend on the standing coordinator. The link from a branch with no starter to the standing coordinator "should go through the supercoordinator extension".

### Children, in order

1. ULT-64.1: Let every conversation except a subagent message the user.
2. ULT-64.2: Start a branch with no starter, and link it through supercoordinator. Depends on ULT-64.1: without it, a branch with no starter cannot ask the user.

### Decisions

1. The work is split into ULT-64.1 then ULT-64.2. Rejected: one task, because it holds two outcomes in five components (`messages`, `questions`, `coding-workflow`, `supercoordinator`, `watchdog`). [user, #48318 message 901]
2. ULT-34.10 keeps its dependency on ULT-64. [user, #48318 message 901]

### Findings that led here (#48318)

- In this repository, `Started.by` (`board.started`) does two jobs: it marks a conversation as a branch (permission to ask and report, `conclude`, the watchdog checks, the question pointer, the prompt lines) and it names who gets told (landing wake, `conclude` text, quiet wake, typed-input note).
- History: `348717f8b` (2026-10-18) added it as an address; `5014cc550` (2026-10-30) reused it as a permission; the fork base is `cba8151e2` (2026-11-12); `2ac64ff99` (2026-11-26) kept the branch rule in `coding-workflow` and added the `chat` rule in `questions`.
- Upstream (`HazAT/ultimate` `fb35b4e9`): `3aed7ab8c` (2026-11-20) lets any conversation except a subagent message the user. `Started.by` stays only an address.

Follow-up ideas from this refinement: ULT-65 (record who started a branch), ULT-66 (unblock a waiting ask_user call). ULT-49 got a note on removing `report_user`.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-08 in #48318 (message 948).
Rejected: one task: it holds two outcomes in five components, so the review and the audit are larger.
Rejected: three tasks (A, B1 branch identity, B2 start and link): B1 alone changes nothing visible, because every branch still has a starter until B2.
Rejected: B before A: a branch with no starter would land with no way to ask the user.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Both children landed and are closed, so the epic is complete.

- ULT-64.1 "Let every conversation except a subagent message the user": landed as `2000e5b0`, 12 of 12 criteria. `messages/send.ts` refuses a message to `user` only for a subagent, and `canMessageUser` and `UserQuestionPermission` are gone.
- ULT-64.2 "Start a branch with no starter, and link it through supercoordinator": landed as `dfdee71d`, 19 of 19 criteria. `startBranch` takes an optional `starter`, the `coding-workflow.branch-starter` point lets `supercoordinator` name the starter in the forking commit, and the lineage `Branch` document marks a branch.

**Evidence:** `vp check` passes on the landed tree. The `coding-workflow`, `watchdog` and `messages` suites pass, and `start-branch.test.ts` with `branch-starter.test.ts` pass in 14 tests. Independent read-only audits on Opus 5.5 approved both children.

**What decoupling remains, by task:** ULT-34.10 uses the new direct branch start from the Board with no `starter`. ULT-65 explores recording who started a branch, and follows from card 918.

No push. The `src` pointer for these landings is not committed in `/repo`.
<!-- SECTION:FINAL_SUMMARY:END -->

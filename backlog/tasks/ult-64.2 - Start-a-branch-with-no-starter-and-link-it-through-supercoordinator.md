---
id: ULT-64.2
title: Start a branch with no starter, and link it through supercoordinator
status: Done
assignee: []
created_date: '2026-12-08T00:11:33Z'
updated_date: '2026-12-08T01:39:14Z'
labels:
  - coding-workflow
  - supercoordinator
  - watchdog
  - branches
milestone: m-1
dependencies:
  - ULT-64.1
parent_task_id: ULT-64
ordinal: 79000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Task B of the ULT-64 epic. The user's words, from the ULT-64 refinement (#48318): "The second one is to not have branches depend on the supercoordinator. So you should be able to have branches that are started by another conversation or branches that are ownerless." The plan holds the approved scope.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `startBranch` with `starter` naming a conversation that is not the standing coordinator starts a branch with that conversation as `Started.by`. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #2 `startBranch` with `starter` naming a side chat records the side chat's main conversation as `Started.by`. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #3 `startBranch` with `starter` naming a root, a subagent or a missing conversation fails and starts no conversation. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #4 `startBranch` without `starter`, while the standing coordinator's conversation exists, starts a branch with that conversation as `Started.by`, written in the forking commit. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #5 `startBranch` without `starter`, with no bound standing coordinator conversation, starts a branch with no `Started.by` and creates no other conversation. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #6 `startBranch` without `starter`, with `supercoordinator` disabled, starts a branch with no `Started.by`. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #7 `startBranch` without `starter` ignores the call's conversation. Check: an e2e test that calls it with another branch as the call's conversation and gets the result of criterion 4.
- [x] #8 A branch started without `starter` is a branch of the project's root. Check: in the same e2e test, its conversation summary has `branchOf` set to the root.
- [x] #9 `branchDefaults` called from a conversation that is not the standing coordinator returns the coordinator's family. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #10 The Branch pill starts a branch with @ultimate's conversation as `Started.by`. Check: `pnpm test:e2e extensions/coding-workflow/` with the pill's arguments.
- [x] #11 `conclude` in a branch with no starter concludes the branch and returns `Branch concluded.`, also with `text`. Check: a test in `extensions/messages/test/messages.test.ts`.
- [x] #12 A question from a branch with no starter puts a `board.asked` pointer in the standing coordinator's conversation. Check: a test in `extensions/messages/test/messages.test.ts`.
- [x] #13 A question from an ordinary chat puts no `board.asked` pointer. Check: a test in `extensions/messages/test/messages.test.ts`.
- [x] #14 A branch with no starter gets the 48-hour stale card. Check: `pnpm test extensions/watchdog/`.
- [x] #15 A branch with no starter gets no quiet wake. Check: `pnpm test extensions/watchdog/`.
- [x] #16 The prompt of a branch with no starter holds the three lines of decision 10 and names no starter. Check: a test in `extensions/messages/test/messages.test.ts` that reads the `messages` section.
- [x] #17 The prompt of a branch with a starter keeps the lines that name the starter. Check: the same test, for a branch with a starter.
- [x] #18 The tally line of a branch started without `starter` has no "started by", also when `supercoordinator` links it. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #19 The branch start in `coding-workflow` does not read the standing coordinator. Check: `grep -n "SubagentsApi" extensions/coding-workflow/start.ts` prints nothing.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

A branch depends on the standing coordinator in two ways. First, `startBranch` and `branchDefaults` throw unless the call comes from the standing coordinator's composer (`rootFor`, `coding-workflow/start.ts:38-45`), so the Board (ULT-34.10) cannot start a branch. Second, the branch-only behavior reads the starter record (`Started.by`) to tell a branch: `conclude` (`conclude.ts:23`), the watchdog stale card (`watchdog/quiet.ts:228, 273`), the question pointer event (`coding-workflow/posted.ts:14-17`) and the branch prompt lines (`coding-workflow/server.ts:113-120`). A branch with no starter would lose them.

**Why:** the user's words: "The second one is to not have branches depend on the supercoordinator. So you should be able to have branches that are started by another conversation or branches that are ownerless. Ideally, an ownerless branch should automatically be linked to the supercoordinator if it's available, but if it's not available, it should just be like its own branch." And: "A branch without a starter is still a branch, it's not just a normal conversation. [...] it should show in the branches section." The overarching goal: "get closer to decoupling branches from the supercoordinator."

### Outcome

A branch can start with any top-level conversation or with no conversation as its starter, keeps every branch behavior without a starter, and gets the standing coordinator as its starter through `supercoordinator` when that conversation exists.

### Approach

- `startBranch` and `branchDefaults` drop the standing-coordinator check and ignore the call's conversation, which the browser always sends (`web/src/sdk/api.ts:83-86, 156`). `startBranch` takes an optional `starter` argument: a conversation ID. It refuses a missing conversation, a root and a subagent, with an error and no fork. A side chat resolves to its main conversation through `actingAs`, as the `branch` tool does. The branch forks the starter's tree root, else the project's only root (`branchRoot`, `coding-workflow/branch.ts:111-127`, with an optional caller). `branchDefaults` uses the project's only root. The Branch pill passes `starter` with @ultimate's conversation.
- `coding-workflow/api.ts` declares an optional point `BranchStarter { starter(tx) }`. When `startBranch` has no `starter` argument, it calls the point inside the forking commit, in lineage's `setup`. `supercoordinator` implements it with `SubagentsApi.coordinator(ctx, tx)`: the bound conversation's ID, or none. It never opens a conversation.
- `configureCoordinator` takes an optional starter and writes `Started.by` only when there is one.
- The lineage `Branch` doc (`lineage/api.ts:29`) marks a branch for `conclude`, the question event, the watchdog stale card and the branch prompt lines. The starter record only names who gets told.
- `conclude` works in every branch. It sends `text` only when a starter exists; its result does not change.
- The watchdog stale card runs for every branch. The quiet wake runs only when a starter exists.
- The prompt gives every branch the lines that do not name a starter. The lines that name a starter stay for a branch with one.

### Scope

**Size:** one branch: `coding-workflow`, `supercoordinator` and `watchdog`, with their READMEs and tests.

**Non-goals:**
- Do not add Board controls, and do not add the Branch pill to other composers. ULT-34.10 owns the Board.
- Do not follow a rotation of the standing agent. ULT-42 owns that.
- Do not change the starter that the `branch` tool records: its caller.
- Do not open the standing coordinator's conversation to link a branch.
- Do not change the permission rule for messages to the user. ULT-64.1 owns it.
- Do not move @ultimate's `primary`, `questionContext` or `settle` out of `coding-workflow`.
- Do not change the project tree. It already lists a branch by `branchOf`.
- Do not record the start source (the user, the Board) in the tally line. ULT-65 owns it.
- Do not make a branch with no starter fail to show in the branches section, or lose `conclude` or `ask_user`.

**Unchanged:** the Branch pill keeps @ultimate as the starter and its tally line "started by #<id> (@ultimate)". The lander wakes a starter only when one exists (`workspaces/lander.ts:1150`). The typed-input note goes only to a recorded starter (`supercoordinator/user-input.ts:100`). The `agent_message` hint names only a recorded starter (`messages/tools.ts:47`).

**Files:**
- `extensions/coding-workflow/start.ts`: no standing-coordinator check; the optional `starter` argument and its checks; the `BranchStarter` call.
- `extensions/coding-workflow/refs.ts`: `starter` in `StartBranchAction`'s arguments and doc comment.
- `extensions/coding-workflow/branchmode.tsx`: the Branch pill passes `starter`.
- `extensions/coding-workflow/branch.ts`: `branchRoot` with an optional caller; `configureCoordinator` with an optional starter.
- `extensions/coding-workflow/api.ts`: the `BranchStarter` point.
- `extensions/coding-workflow/conclude.ts`: the `Branch` doc as identity; `text` only to a starter.
- `extensions/coding-workflow/posted.ts`: the `Branch` doc as identity.
- `extensions/coding-workflow/server.ts`: the branch prompt lines.
- `extensions/coding-workflow/README.md`: the Branch composer mode paragraph, branch messages, `conclude`, `BranchStarter`.
- `extensions/coding-workflow/test/e2e/start-branch.test.ts`: the starts with and without `starter`, linked and not linked.
- `extensions/messages/test/messages.test.ts`: `conclude`, the question event and the prompt lines for a branch with no starter.
- `extensions/messages/README.md`: "Branch messages" for a branch with no starter.
- `extensions/supercoordinator/server.ts`: the `BranchStarter` implementation.
- `extensions/supercoordinator/README.md`: the link.
- `extensions/supercoordinator/test/`: a test of the link.
- `extensions/watchdog/quiet.ts`: the stale card by the `Branch` doc.
- `extensions/watchdog/README.md`: the checks for a branch with no starter.
- `extensions/watchdog/test/watchdog.test.ts`: the stale card and no quiet wake for a branch with no starter.

**Boundary:**

```mermaid
flowchart LR
  board["Board (ULT-34.10)"] -- "startBranch without starter" --> cw["coding-workflow"]
  cw -- "BranchStarter.starter(tx) in the forking commit" --> sc["supercoordinator"]
  lineage["lineage Branch doc"] -- "branch identity" --> cw
  lineage -- "branch identity" --> wd["watchdog"]
```

### Decisions

1. `startBranch` takes an explicit `starter` argument, not the call's conversation, because the browser always sends a conversation (#1 when none is shown). Without the argument the branch has no starter and forks the project's only root. Rejected: never a starter, because the Branch pill would lose @ultimate; the call's conversation except a root, because a Board click would record the branch open behind the Board. [user, #48318 messages 861 and 906]
2. `starter` can name a top-level conversation that takes inputs. A missing conversation, a root and a subagent are refused. A side chat resolves to its main conversation. Rejected: any conversation, because a root or a subagent cannot take the starter's wakes. [user, #48318 message 910]
3. `supercoordinator` links a branch with no starter by recording its conversation as the starter at the start. Rejected: resolving it at each notice, because that changes four senders and overlaps ULT-42. [user, #48318 message 864]
4. The link is an optional point in `coding-workflow`'s `api.ts`, called in the forking commit and implemented by `supercoordinator`. Rejected: a reactor on lineage's `Branched` event, because the first turn could start before the starter exists; `coding-workflow` reading `SubagentsApi.coordinator`, because it keeps a direct link to the standing coordinator. [user, #48318 message 866]
5. `supercoordinator` links only when its conversation exists. It never opens one. [user, #48318 message 870]
6. The lineage `Branch` doc marks a branch. A branch with no starter is still a branch and shows in the branches section. Rejected: the `coordinator` label, because the project tree uses the `Branch` doc and the two could disagree. [user, #48318 messages 870 and 874]
7. `conclude` in a branch with no starter concludes and says nothing about the text: conclusion is for cleanup, and the text is only informative. [user, #48318 message 878]
8. A branch with no starter gets the watchdog stale card. The quiet wake needs a starter. [user, #48318 message 882]
9. The question pointer event fires for every branch, with or without a starter. Chats, side chats and automation runs get no pointer. [user, #48318 message 885]
10. Every branch gets the prompt lines that do not name a starter: "Only the user decides: ask the user each decision with ask_user in this conversation.", "If the user talks to you here, keep the conversation with the user here.", and "If you finish without a landing, use conclude to end the branch. Concluding stops your other work. A later message resumes you." The lines that name the starter, and `text, wake: true`, stay for a branch with one. [user, #48318 message 895]
11. A branch with no `starter` argument has no "started by" in its tally line, also when `supercoordinator` links it. Recording the start source is ULT-65. [user, #48318 message 918]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-08 in #48318 (message 948).

Implementation decision (user, #55235 message 986): `supercoordinator` implements `BranchStarter.starter(tx)` with a read of the `Standing` document (the bound `ultimate` conversation), not with `SubagentsApi.coordinator(ctx, tx)`. Reason: the point runs in the forking commit after the fork's first table write, and `coordinator(ctx, tx)` reads the conversation table, which throws `Tx.conversation() cannot read tables after the first table write`. Same behavior; no file outside the approved list changes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed in dfdee71 (merge of a475a59 from #55235). `startBranch` and `branchDefaults` no longer need the standing coordinator's composer, and they do not read the call's conversation. `startBranch` takes an optional `starter`. A side chat gives its main conversation. A root, a subagent and a missing conversation are refused before the fork. Without `starter`, the branch forks the project's only root, and the optional `coding-workflow.branch-starter` point names its starter in the forking commit. `supercoordinator` implements the point with a read of the `Standing` document. This is the approved divergence from #55235 message 986: `SubagentsApi.coordinator(ctx, tx)` throws ReadAfterWrite there. The lineage `Branch` document now marks a branch for `conclude`, the question events, the watchdog stale card and the prompt lines. The Branch pill passes @ultimate as `starter`.

Evidence:
- AC 1-10, 18: `extensions/coding-workflow/test/e2e/start-branch.test.ts`. `pnpm test:e2e extensions/coding-workflow/ extensions/supercoordinator/` passed 31 of 31 tests, including `supercoordinator/test/e2e/branch-starter.test.ts`. The pill's arguments are also checked in `test/web/branchmode.test.ts`.
- AC 11-13, 16, 17: four new tests in `extensions/messages/test/messages.test.ts`. They fail with the old `conclude.ts`, `posted.ts` and `server.ts`.
- AC 14, 15: "gives a branch with no starter the stale card and no quiet wake" in `extensions/watchdog/test/watchdog.test.ts`. All 65 watchdog tests pass. The new test fails with the old `quiet.ts`.
- AC 19: `grep -n "SubagentsApi" extensions/coding-workflow/start.ts` prints nothing.
- `pnpm check` passes. An independent audit (#56897) approved the evidence and the scope.

Failures that existed before this change: `definitions.test.ts` (refinement-review agent, which #55150 fixes), and the `binding.test.ts` timeout on this machine.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-34.5
title: Start a branch with a ledger task and link the two
status: Done
assignee: []
created_date: '2026-12-06T14:04:21Z'
updated_date: '2026-12-07T02:14:25Z'
labels:
  - workflow
milestone: m-0
dependencies:
  - ULT-34.1
  - ULT-34.4
parent_task_id: ULT-34
priority: medium
type: feature
ordinal: 39000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (ULT-34, decision 6).

Outcome: a branch can start with `settings: {task: 'ULT-n'}`. The backlog extension checks the task's status, records the task ID and branch type on the branch, and moves an implementation task from `To implement` to `In progress`.

Known scope:
- Uses the branch settings point from ULT-34.4.
- A refinement branch starts from a `To refine` task. An implementation branch starts from a `To implement` task.
- The landing gate (ULT-34.7) and automatic close (ULT-34.9) read the link on the branch.
- This takes over the "lander names the task" part of the archived ULT-4.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The `branch` tool help lists the `task` setting. Check: `pnpm test:e2e extensions/backlog/` inspects the resolved tool help.
- [x] #2 A `To refine` task produces a branch record with the canonical task ID and type `refinement`. Check: `pnpm test:e2e extensions/backlog/` reads `BranchSettingsDoc.task`.
- [x] #3 A `To implement` task produces a branch record with the canonical task ID and type `implementation`. Check: `pnpm test:e2e extensions/backlog/` reads `BranchSettingsDoc.task`.
- [x] #4 The `startBranch` action accepts the same setting as the `branch` tool. Check: `pnpm test:e2e extensions/backlog/` calls both entry points.
- [x] #5 An invalid task ID does not start a branch. Check: `pnpm test:e2e extensions/backlog/` calls `branch` with an invalid ID and checks that no branch starts.
- [x] #6 An unknown task ID does not start a branch. Check: `pnpm test:e2e extensions/backlog/` calls `branch` with a valid ID that the test ledger does not hold.
- [x] #7 An archived task does not start a branch, even if its status permits a start. Check: `pnpm test:e2e extensions/backlog/` starts from an archived test task in an eligible status and checks that no branch starts.
- [x] #8 A task in any other status does not start a branch. Check: `pnpm test:e2e extensions/backlog/` tries tasks outside `To refine` and `To implement`.
- [x] #9 A refinement start makes no ledger write. Check: `pnpm test:e2e extensions/backlog/` compares the ledger before and after refinement start.
- [x] #10 An implementation start changes the task to `In progress`. Check: `pnpm test:e2e extensions/backlog/` reads the task after the branch-start event runs.
- [x] #11 The status update commits only the task file in the configured ledger's main checkout. Check: `pnpm test:e2e extensions/backlog/` inspects the commit and the branch worktree.
- [x] #12 The event lookup returns the new branch ID for the exact task ID. Check: `pnpm test:e2e extensions/backlog/` queries `system.stream`.
- [x] #13 A late event does not overwrite a newer, different status. Check: `pnpm test extensions/backlog/` changes the status before the event handler rechecks it.
- [x] #14 An event replay makes no additional commit when the task is already `In progress`. Check: `pnpm test extensions/backlog/` runs the handler twice.
- [x] #15 A late status or write problem raises a notice with the branch ID, task ID, and reason. Check: `pnpm test extensions/backlog/` captures the notice.
- [x] #16 A failed write does not block later updates. Check: `pnpm test extensions/backlog/` processes a valid event after a failed write.
- [x] #17 A refinement branch gets its task ID, branch type, and `refine-task` guidance. Check: `pnpm test:e2e extensions/backlog/` inspects its system prompt.
- [x] #18 An implementation branch gets its task ID, branch type, and instructions to read the approved task. Check: `pnpm test:e2e extensions/backlog/` inspects its system prompt.
- [x] #19 A branch without `task` has no new prompt section. Check: `pnpm test:e2e extensions/backlog/` inspects its system prompt.
- [x] #20 A branch without `task` makes no ledger write. Check: `pnpm test:e2e extensions/backlog/` compares the ledger before and after its start.
- [x] #21 The ledger skill explains how to return an approved task to refinement. Check: follow its steps against the configured statuses.
- [x] #22 The Backlog README gives the event lookup. Check: run the documented lookup against the test ledger.
- [x] #23 The `coding-workflow` contract distinguishes a read before branch start from a write after it. Check: compare the comment and the README with ULT-34.4 decision 9.
- [x] #24 The project checks pass. Check: `pnpm check`.
- [x] #25 The implementation changes only approved files. Check: compare the implementation diff with the Files list.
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
**Why:** "I want to avoid scope creep that has been happening a lot." (ULT-34.) A branch must carry the task that defines its work. The ledger must show when approved work starts.

**Outcome:** A branch can start with `settings: {task: 'ULT-n'}`, record its task ID and branch type, and move an implementation task to `In progress`.

**Size:** One branch. The Backlog extension owns the feature and its tests. The `coding-workflow` extension gets two text changes to clarify its current contract.

**Non-goals:**
- Do not add the board button (ULT-34.10), the submit override (ULT-34.6), the landing gate (ULT-34.7), or automatic close (ULT-34.9).
- Do not record a branch ID in the ledger or add a search feature.
- Do not add a status, automate the return to refinement, or enforce one branch per task.
- Do not replace the caller's first message or change the agent.
- Do not change branch starts without `task`.

**Decisions:**
1. `To refine` selects a refinement branch. `To implement` selects an implementation branch. If a task needs more refinement before implementation, use the existing ledger edit to return it to `To refine`. Get a new approval before implementation. [user, ULT-34 and #39555 question 537]
2. Check the task before the branch starts. Reuse the existing task ID validation and read the configured ledger in `parse`. Refuse an invalid ID, an unknown task, an archived task, or any status other than `To refine` and `To implement`. Report the reason. Register `task` through the optional `BranchSettings` service. Follow the `onOpen` and `onClose` contract from ULT-34.4. Do not write the ledger in `parse` or `apply`. [user, #39555 question 539; registration contract in `extensions/coding-workflow/api.ts`]
3. Record the canonical task ID and the branch type in `BranchSettingsDoc.task` as `{id, kind}`. Use `refinement` or `implementation` for `kind`. The existing `coding-workflow.branch-started` event carries the same value. Keep the only task link on the branch. Use `system.stream` to find the event by task ID and compare the exact event task ID. The event's `branch` value is the branch ID. [user, #39555 questions 541 and 547]
4. Add a system prompt section only to linked branches. Give the task ID and type. Tell a refinement branch to use `refine-task` and not to write code. Tell an implementation branch to read the approved task before work starts. Keep the caller's first message. [user, #39555 question 553; existing section mechanism in `extensions/workspaces/server.ts`]
5. For an implementation start, use a reactor on `coding-workflow.branch-started`. Reuse the serialized Backlog write path. Recheck the task under its write queue and change only `To implement` to `In progress`. If the status is already `In progress`, do not write again. If the status changed to another value, do not overwrite it. A refinement start does not write the ledger. [user, ULT-34.5 and #39555 questions 549 and 557; event contract in ULT-34.4]
6. If the late check or the ledger write fails, show a host notice with the branch ID, task ID, and reason. Do not undo the branch. Continue to process later events. Do not retry the failed write. [user, #39555 questions 557 and 567]
7. Keep the work in one branch. Clarify that a read can run in `parse` and the ledger write belongs in the reactor. Do not change the generic branch start behavior. [user, #39555 question 561; ULT-34.4 decision 9]

**Files** (`/repo/src`):
- `extensions/backlog/server.ts`: register `task`, check the ledger, add the prompt section, and update the status.
- `extensions/backlog/test/server.test.ts`: test validation and the ledger update, including late failures.
- `extensions/backlog/test/e2e/branch-task.test.ts`: test branch start with a temporary ledger.
- `extensions/backlog/README.md`: document the setting and the event lookup.
- `extensions/backlog/skills/ledger/SKILL.md`: document task branch start and the return to refinement.
- `extensions/coding-workflow/api.ts`: clarify the comment about reads and writes.
- `extensions/coding-workflow/README.md`: make the same clarification in the contract text.
- `extensions/coding-workflow/test/e2e/branch-settings.test.ts`: give the test extension its own settings key and keep the existing tests.

**Boundary:**
```mermaid
flowchart LR
  cw["coding-workflow: branch settings"] -- "Call parse with task ID" --> b["backlog: task policy"]
  b -- "Return task ID and branch type" --> cw
  cw -- "Emit branch-started after the fork commits" --> b
  b -- "Check task and update status through CLI" --> l["Backlog ledger"]
```
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Constraint from ULT-34.4 (approved 2026-12-06, #35301): `coding-workflow` records the parsed settings in the fork transaction, then emits `coding-workflow.branch-started`. A backlog write that links a branch to a task must run in a reactor on that event, not in `parse` or `apply`. `parse` runs once for each call.

Approved by the user on 2026-12-07 in #39555 (question 587). The independent refinement review (#40412) found one open decision about retry. The user chose a notice without retry (question 567).
Rejected: separate clarification task for the branch settings contract: both small text changes support the same feature. The user chose one task and one branch.
Rejected: write a reverse link in the ledger: branch IDs are local to an Ultimate host. The existing event lookup is sufficient.
Rejected: add a separate branch type parameter: the ledger status selects the branch type. Use the existing edit to return an approved task to refinement.
Rejected: retry a failed status write: one failure would delay later updates.

Implementation branch: #41066.

Scope change approved by the user in #41066 (question 617): add the coding-workflow branch settings test file to the Files list for criterion 25. Give the test extension its own settings key to avoid a collision with Backlog. Keep the existing tests and production behavior. Milestone m-0 and dependencies ULT-34.1 and ULT-34.4 stay the same.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `ba5c36f5` on `ulti-agent-main` in /repo/src from #41066, a merge of `2f236433`. Backlog registers the `task` branch setting. The `branch` tool and `startBranch` take `settings: {task: 'ULT-1'}`. The ledger status selects the branch type. An invalid, unknown, archived or wrong-status task starts nothing. The branch stores `{id, kind}` in `BranchSettingsDoc.task`. After the start, Backlog moves an implementation task to `In progress` and commits its task file. A refinement start writes nothing. A late failure raises a notice without a retry. The branch finds its task through the existing event lookup, so no reverse link is written in the ledger.

Evidence on the landed commit in /repo/src: `vp check` passes (1123 files formatted, 981 files with no lint or type error); the Backlog fast tests pass (35 of 35); the Backlog end-to-end tests pass (11 of 11), including the new `test/e2e/branch-task.test.ts` with 4 tests and the changed `coding-workflow/test/e2e/branch-settings.test.ts` with 5. Criteria 21, 22 and 23 were read against the landed ledger skill, the Backlog README and the `coding-workflow` contract. The landed paths equal the Files list plus the one test file the user approved in #41066 (question 617).

One process gap: the branch ran no independent evidence and scope audit, and #41066 holds no subagent result. I ran the checks on the landed commit, so the evidence is verified but not independently audited. The landing gate in ULT-34.7 makes this automatic. The failure of `extensions/coding-workflow/test/definitions.test.ts` predates this landing. Divergence: one approved test file.
<!-- SECTION:FINAL_SUMMARY:END -->

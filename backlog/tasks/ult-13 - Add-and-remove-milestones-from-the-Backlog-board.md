---
id: ULT-13
title: Add and remove milestones from the Backlog board
status: Done
assignee:
  - '@ultimate'
created_date: '2026-12-05T20:34:32Z'
updated_date: '2026-12-06T02:47:09Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 13000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: another one for milestones.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add: the Milestones section has a "New milestone" action. The added milestone appears with its progress and `git log -1 --pretty=%s` says `Ledger: add milestone <title>`.
- [x] #2 Remove: each milestone row has a remove action with a confirm step whose text says the tasks stay and keep the name of a milestone the ledger no longer lists.
- [x] #3 Remove runs `backlog milestone remove <name> --task-handling keep`. The row leaves the section without a reload, and `git log -1 --pretty=%s` says `Ledger: remove milestone <title>`.
- [x] #4 A task whose milestone the ledger no longer lists renders its milestone id with the muted unknown-reference style and a title that says the milestone is not in the ledger. No board render throws on it.
- [x] #5 Every write goes through `write()` in `server.ts`, and no other code path runs the CLI or edits a file under the ledger folder.
- [x] #6 `pnpm check` and `pnpm test extensions/backlog/` pass in the worktree, with an e2e test that adds and removes a milestone through the surface.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## Approach

One branch with ULT-12, sharing the write plumbing in `extensions/backlog/server.ts`.

1. `refs.ts`: two new refs, `addMilestone {title}` and `removeMilestone {milestone}`.
2. `server.ts`: handlers calling `write()`. `backlog milestone add <title>` and `backlog milestone remove <name> --task-handling keep`. Subjects `Ledger: add milestone <title>` and `Ledger: remove milestone <title>`, from the write result.
3. `web.tsx`: "New milestone" in the Milestones section header, and a trash button on each row, revealed on hover and focus and always visible on touch, following the row-action pattern at `extensions/coding-workflow/rows.tsx:239`. The removed milestone leaves the section at once.
4. Orphan tasks: after a keep removal each task keeps its milestone id, which the milestone list no longer holds. `milestoneName()` already falls back to the id; the fallback gets the muted unknown-reference style and a `title` that says the milestone is not in the ledger. Nothing on the board may throw on it.
5. The confirm text says the tasks stay and keep the name of a milestone the ledger no longer lists.
6. Docs and tests: the README, server tests, and an e2e test through the surface.

Out of scope: reassign, rename, and clearing the milestone from the tasks. The CLI covers them.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Started on 2026-12-06 with ULT-12 in one branch, because both write from the same board surface and share the write plumbing. The CLI route is `backlog milestone add <name>` and `backlog milestone remove <name> --task-handling clear|keep|reassign`, so the removal asks what happens to the tasks in the milestone. The branch assesses the UI and the semantics first.

Decision from the user: removing a milestone keeps its tasks as orphans. CLI: `backlog milestone remove <name> --task-handling keep`, which archives the milestone file and leaves each task's milestone value as it is. The board renders such a task without an error and drops the removed milestone from the milestones list. The confirm step says that the tasks stay and become orphans.

Work is done on branch `ledger-board-writes` at 18f87fcc, a worktree at /home/node/worktrees/ledger-board-writes based on ulti-agent-main 2c5deb90. The checkout is clean and the branch is not merged: this branch cannot use `workspace submit` because its conversation has no isolated workspace ("Conversation has no workspace"), so the landing is the root's: `git -C /repo/src merge --ff-only ledger-board-writes`, then commit the `src` pointer in /repo.

Checks on the rebased tip: `pnpm check` passes (1102 files formatted, no lint or type errors in 958 files, 68 extensions with no cycles). `pnpm test extensions/backlog/` passes, 20 tests, four of them new. `pnpm test:e2e extensions/backlog/` passes, 3 tests, two of them new. The web bundle built by `server/web-build.ts` holds web.tsx, refs.ts, actions.tsx and mention.tsx, holds no server.ts, and no server-only string from it.

Screenshots: /home/node/ledger-board-shots/ (new-task-dialog, notice, detail-view, confirm-archive, board-after-archive, milestones, confirm-milestone, narrow-confirm, orphan-milestone).

Review fixes for the two findings, on branch `ledger-board-writes`: 78a85132 then 8575aaab, rebased on ulti-agent-main d784797d.

P1, overlapping writes: write() now runs its snapshot, CLI, staging and commit inside a queue keyed by the resolved checkout, through host.resource, as the workspaces extension does. All callers in the host share it. Regression check: a create and an archive started in the same tick keep their own subject, commit and paths; without the queue the test fails because one commit takes both writes' paths (verified by making serial a pass-through and watching it fail).

P2, normalize before validating: value() trims before the option guard, so " --help" is refused as the option it would become. The handlers drop their trim calls, and the check asserts every rejected value stopped before the CLI ran.

Checks on the rebased tip: pnpm check passes (1102 files formatted, no lint or type errors in 958 files). pnpm test extensions/backlog/ passes, 21 tests. pnpm test:e2e extensions/backlog/ passes, 3 tests. No UI change.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The board now adds and removes milestones from the Milestones section. Removal requires confirmation and runs the Backlog CLI with --task-handling keep. The milestone leaves the board. Tasks retain the original reference, and the board shows the missing milestone ID without an error. The board reports the commit after each write. Landed as a2863ca1 and bb4126f7 on ulti-agent-main. pnpm check, all 21 Backlog unit tests and all 3 Backlog browser tests passed. The running host registered the new actions without a restart.
<!-- SECTION:FINAL_SUMMARY:END -->

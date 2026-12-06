---
id: ULT-12
title: Add and remove tasks from the Backlog board
status: Done
assignee:
  - '@ultimate'
created_date: '2026-12-05T20:34:32Z'
updated_date: '2026-12-06T02:47:01Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 12000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: create tasks for adding and removing tasks from the backlog board.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Create: the board toolbar has a "New task" action whose dialog takes a title, a description, a status and a milestone. The title is required and an empty title cannot submit.
- [x] #2 Create writes through the CLI: the new card appears on the board without a reload, and `git log -1 --pretty=%s` in the checkout that holds the ledger says `Ledger: create <id>`.
- [x] #3 Create opens the new task in the detail view, using the ID the write result reports.
- [x] #4 Archive: the detail view has an "Archive task" action with a confirm step that names the task. The CLI runs `backlog task archive <id>`.
- [x] #5 Archive closes the detail view, returns focus to the board, removes the card without a reload, and `git log -1 --pretty=%s` says `Ledger: archive <id>`.
- [x] #6 No control on the board deletes a task permanently, and no control restores one.
- [x] #7 Every write goes through `write()` in `server.ts`, and no other code path runs the CLI or edits a file under the ledger folder.
- [x] #8 After a write the board refreshes at once and shows the commit subject from the write result, never a subject rebuilt in the browser.
- [x] #9 `pnpm check` and `pnpm test extensions/backlog/` pass in the worktree, with an e2e test that adds and archives a task through the surface.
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

One branch with ULT-13: both write from the same board surface and share the write plumbing in `extensions/backlog/server.ts`.

1. `refs.ts`: `WriteResult` moves here from `server.ts` so the browser types the result, with an optional `task` ID. Two new refs: `createTask {title, description?, status?, milestone?}` and `archiveTask {id}`.
2. `server.ts`: two action handlers, each calling the existing `write()`, so the Backlog CLI stays the only writer. Commit subjects `Ledger: create <id>` and `Ledger: archive <id>`, built from the write result.
3. `actions.tsx` (new): the New task dialog (title, description, status, milestone) and the archive confirm dialog, on the app's dialog, input, select and pending/failure patterns.
4. `web.tsx`: a "New task" button in the board toolbar in place of the read-only badge; an "Archive task" button in the detail view header, which closes the detail view and returns focus to the board. After a write: `refetch()` and a notice with the commit subject from the write result.
5. Docs and tests: the README, server tests on the existing real-repository fixtures, and an e2e test through the surface.

Out of scope: editing a task on the board (ULT-14), permanent delete, restore on the board.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Started on 2026-12-06 with ULT-13 in one branch, because both write from the same board surface and share the write plumbing. Brief is with the branch; it assesses first and writes its acceptance criteria after the research.

Decision from the user: removing a task on the board means archive (`backlog task archive <taskId>`), which is reversible and keeps the ID and the links. The board offers no permanent delete. The UI controls follow the app's existing patterns, and the branch reports the choice instead of asking.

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
The board now creates tasks from its toolbar. The detail view archives a task after confirmation. Archive keeps the ID and links, returns focus to the board, and removes the card without a page reload. The board does not offer permanent delete or restore. The Backlog CLI writes the ledger, and the board reports the resulting commit. Overlapping writes in one host run one at a time per checkout. Landed as a2863ca1 and bb4126f7 on ulti-agent-main. pnpm check, all 21 Backlog unit tests and all 3 Backlog browser tests passed. The running host registered the new actions without a restart.
<!-- SECTION:FINAL_SUMMARY:END -->

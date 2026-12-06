---
id: ULT-34.1
title: Change the ledger statuses to To refine, To implement, In progress, Done
status: In progress
assignee: []
created_date: '2026-12-06T14:04:20Z'
updated_date: '2026-12-06T16:29:35Z'
labels:
  - workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: high
type: chore
ordinal: 35000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decisions 1, 2 and 8).

Outcome: the ledger uses the statuses `To refine`, `To implement`, `In progress` and `Done`.

Known scope:
- `backlog/config.yml`: the new statuses, and the Definition of Done item "Scope map clean, or each scope change approved".
- Move every open `To Do` task to `To refine`. `Done` tasks stay as they are.
- Check the board (`extensions/backlog/server.ts` reads the statuses from the config) and the `backlog` tool's `close`, which moves a task to the last configured status.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The config lists the exact four statuses in order. Check: `backlog config get statuses`.
- [ ] #2 A new task with no status starts in `To refine`. Check: create a task in a temporary ledger that uses the migrated config.
- [ ] #3 The new task has `Scope map clean, or each scope change approved` as one unchecked fourth item. Check: `backlog task view <id> --json` in that temporary ledger.
- [ ] #4 The open tasks have the statuses in decision 4. Check: compare `backlog task list --json` before and after migration.
- [ ] #5 Each migrated task has `Scope map clean, or each scope change approved` once as its unchecked fourth item. Check: `backlog task view <id> --json` for each task.
- [ ] #6 The migration preserves the other task data. Check: compare the worktree diff against its base and account for each changed line.
- [ ] #7 The board reports only the four configured columns, in order. Check: call `backlog.board` after landing.
- [ ] #8 The `backlog` tool closes ULT-34.1 as `Done`. Check: call `backlog.task` for ULT-34.1 after `close`.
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
**Why:** Keep ideas separate from approved work so the ledger shows which tasks are ready to start. ULT-34 records the user's reason: "I want to avoid scope creep that has been happening a lot."

**Outcome:** The ledger uses `To refine`, `To implement`, `In progress`, and `Done`, in that order.

**Size:** One branch and one migration commit. Change the ledger config and the open task files. The ledger had 35 open tasks at refinement.

**Non-goals:**
- Do not change completed or archived tasks.
- Do not change existing task content or checks. Allow only the migration fields and the update date the CLI sets.
- Do not change app code or project rules. ULT-34.2 owns the ledger skill. ULT-34.7 owns the scope check.

**Decisions:**
1. New ideas start in `To refine`. The other statuses follow the order in ULT-34. [user]
2. Add `Scope map clean, or each scope change approved` as the fourth unchecked item on open tasks. Add it to the defaults for new tasks. [user]
3. Use the one-off direct edit for `backlog/config.yml`. [user] Use one Backlog CLI command per task to change its status and add the item. [call]
4. Move the existing `To Do` tasks to `To refine` without loss of their content. [user] Move ULT-34.1 to `In progress` in the migration. Close it after landing. [call]
5. If a task gains a new-flow approval or an unexpected status before landing, stop before you choose its new status. Compare the task list with the target branch before submission. [call]

**Files:**
- `backlog/config.yml`: exact status order, default status, and default Definition of Done item.
- `backlog/tasks/`: status and Definition of Done item on each open task. Use the CLI in the implementation worktree.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
`backlog config set` refuses every list key: statuses, labels, types, priorities, projects, milestones and definitionOfDone (seen in the Backlog.md 1.57.4 binary). Change the statuses and the Definition of Done in `backlog/config.yml` directly, or with the interactive `backlog config` or the web UI Settings. The `epic` type was added the same way in 354181c3 (#17425).

Decided by the user in #19026, during the test of the refine-task skill (ULT-34.3). Not an approval of this task: it still needs its own refinement.
- The new Definition of Done item goes on every open task too, in the same edit that moves its status.
- The item keeps the words "Scope map clean, or each scope change approved"; ULT-34.7 defines its check.
- Recommended cut from the test draft: one branch for the config and the open task files, because a split leaves tasks in a status the CLI refuses.

Approved by the user on 2026-12-06 in #22679 (question 160). The user explicitly authorized a one-off direct edit for this workflow migration in #22679 (question 156). The current config has no `To implement` status, so this approval does not change the status.
Rejected: separate config and task status landings: one order leaves an obsolete board column, and the other requires a status the CLI rejects.
Rejected: add the Definition of Done item later: this requires a second edit to every open task.
<!-- SECTION:NOTES:END -->

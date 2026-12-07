---
id: ULT-64
title: Review and change how branches depend on the standing coordinator
status: To refine
assignee: []
created_date: '2026-12-07T18:05:06Z'
labels:
  - coding-workflow
  - questions
  - branches
milestone: m-1
dependencies: []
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
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

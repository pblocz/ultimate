---
id: ULT-41
title: Report duplicate task IDs after a pull or a sync
status: To refine
assignee: []
created_date: '2026-12-06T15:25:29Z'
updated_date: '2026-12-06T16:29:37Z'
labels:
  - ledger
  - tooling
milestone: m-0
dependencies: []
priority: medium
ordinal: 52000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Now it seems that what we we need is to create a task that will run doctor periodically or something similar and write it to the user if there are conflicts or maybe even after each pull or sync of the repo. That way if there is a conflicts in the IDs, the task can be renamed, recreated or similar."

Why: two clones of this repository allocate the same next task ID, because the Backlog.md CLI numbers a new task from the tasks it can see. This ledger sets `remote_operations: false` in `backlog/config.yml`, so it never looks at a remote branch, and `check_active_branches` sees only local branches. A verified test with one bare origin and two clones: both people created `TASK-2`, and the git merge was silent, because the two files have different names.

The tool detects the collision only when someone reads. `backlog task list`, `search` and `board export` exit with an error while a duplicate group exists, and a command that names the ID is refused as ambiguous. `backlog doctor` previews a rename, and `backlog doctor --fix` renames the file and updates its ID.

Open for refinement: (1) report only, one-click rename, or automatic rename; (2) the trigger: host start and a ledger change, after each pull or sync (which needs ULT-29), or a schedule; (3) the milestone. No acceptance criteria yet. The user asked to refine this later.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

---
id: ULT-41
title: Report duplicate task IDs after a pull or a sync
status: To refine
assignee: []
created_date: '2026-12-06T15:25:29Z'
updated_date: '2026-12-09T19:48:13Z'
labels:
  - ledger
  - tooling
milestone: m-0
dependencies: []
priority: medium
ordinal: 52000
complexity: 3
effort: 3
uncertainty: 4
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 790d934d

Origin: #20805, "Now it seems that what we we need is to create a task that will run doctor periodically or something similar and write it to the user if there are conflicts or maybe even after each pull or sync of the repo. That way if there is a conflicts in the IDs, the task can be renamed, recreated or similar." Created in 46d580452. Siblings: none.

Record: type none; no criteria and no plan; 3 open points in the task.

Estimate: complexity 3, effort 3, uncertainty 4; likely split.
- extensions/backlog holds the check and the report. The trigger puts the work in a second owner folder: extensions/project-git for a pull or a sync, or server/ for the host start. Docs add a third.

Claims tested:
- "This ledger sets `remote_operations: false` in `backlog/config.yml`": holds. Evidence: `grep -n remote_operations backlog/config.yml` prints `16:remote_operations: false`.
- "`backlog task list`, `search` and `board export` exit with an error while a duplicate group exists": holds. Evidence: in a sandbox ledger with two `task-1` files, `backlog task list --json`, `backlog search First` and `backlog board export` each exit 1 with `WARNING: 1 duplicate task ID group affects 2 files`.
- "a command that names the ID is refused as ambiguous": holds. Evidence: `backlog task view TASK-1` exits 1 with `Task ID TASK-1 is ambiguous; 2 files match`.
- "`backlog doctor` previews a rename": holds. Evidence: `backlog doctor` prints `TASK-1 -> TASK-2` under `Repair preview (no files changed)`.
- "`backlog doctor --fix` renames the file and updates its ID": holds. Evidence: `backlog doctor --fix --yes` prints `task-1 - Second-copy.md -> task-2 - Second-copy.md (TASK-1 -> TASK-2)`, and the file then holds `id: TASK-2`.
- "No acceptance criteria yet": holds. Evidence: the record prints `criteria 0/0 checked; Definition of Done 0/4 checked`.
- The check runs nowhere today: holds. Evidence: `grep -rn duplicate extensions/backlog/server.ts extensions/backlog/actions.tsx extensions/backlog/audit.ts` prints nothing, and `backlog doctor` is a CLI command that a person or an agent must run.
- "`check_active_branches` sees only local branches": not tested. The CLI is the installed binary `/usr/local/bin/backlog`, and its source is not in the checkout.
- "both people created `TASK-2`, and the git merge was silent": not tested. It needs a bare origin and two clones.
- Title: claims less, because the title says report and the description leaves a report, a one-click rename or an automatic rename open.

Paths checked: `extensions/backlog/server.ts`, `extensions/backlog/README.md`.

Context:
- Today: the board and the tool build every list from `backlog task list --json`, and a nonzero exit becomes a failure. The CLI exits 1 while a duplicate group exists, so the list throws `Invalid Backlog task list` at `extensions/backlog/server.ts:421-427`. No part of extensions/backlog names a duplicate.
- ULT-29 (Done) satisfies "after each pull or sync (which needs ULT-29)", so a pull trigger has no open dependency.
- related: ULT-32, the same owner folder extensions/backlog and the same subject of a guard around the Backlog CLI, with a different outcome.
- related: ULT-8, an automation around ledger tasks; this task is one such automation.
- Milestone: m-0 Backlog extension fits, because ULT-32 and ULT-27 sit in it with the same owner folder extensions/backlog and the same file backlog/config.yml. The task still lists the milestone as open.

Suggestions:
- type: feature, because the task adds a check and a report to the extension, and ULT-32 in the same milestone carries that type.

Questions for the user:
- Which action follows a duplicate group: report only, a one-click rename, or an automatic rename? The extension has no rename action today, and `backlog doctor --fix` is the only rename that the code shows.
- Which trigger starts the check: the host start, a pull or a sync, or a schedule? Each one puts the work in a different owner folder.

Not checked: the UI board while a duplicate group exists, because it needs the running host with such a ledger; the two-clone repro and the `check_active_branches` claim, for the reasons on their lines above.
<!-- SECTION:NOTES:END -->

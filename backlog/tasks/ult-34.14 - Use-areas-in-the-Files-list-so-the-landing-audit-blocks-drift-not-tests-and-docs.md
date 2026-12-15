---
id: ULT-34.14
title: >-
  Use areas in the Files list so the landing audit blocks drift, not tests and
  docs
status: To refine
assignee: []
created_date: '2026-12-15T20:53:15Z'
updated_date: '2026-12-15T21:13:57Z'
labels:
  - workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: high
type: docs
ordinal: 168000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found in a full search of the 81 `landing-audit` records in `/repo/src/backlog/tasks/`: 11 of 26 tasks got an audit block or finding for changed files outside the Files list, and the ledger holds 14 scope-approval notes in 12 tasks. The 55 distinct files outside a list fall into 5 groups: 16 test files or fixtures, 12 screenshots under `backlog/assets/`, 6 docs or READMEs, 13 comment lines (12 from the side-chat rename in ULT-95.2 and 1 from a review P3 in ULT-116.4), and 8 code files the implementer found. 47 of the 55 follow from the task itself.

The goal of the Files list is a guard rail against drift: a branch must not enter another extension or change direction without raising it. A per-file check is too fine for that goal.

## Agreed rule (user, message 2442)

- The Files list names areas: a folder or a file. A folder entry covers every file under it, including new files. The refinement names the narrowest folder that holds the work.
- In scope without a Files list entry:
  - tests and test fixtures that serve the task (prove a listed criterion or keep the suites aligned with the change);
  - any change under `backlog/` (the task files, the screenshots in `backlog/assets/<task id>/` and the backlog documentation);
  - documentation that relates to the task, in a doc file, a README or a comment, when the refinement missed it.
- Any other changed file outside the areas is an extra file and blocks. The branch then asks the user for a scope change or removes the change.
- The rules are the same in the landing-audit instructions and the Backlog README, the ledger skill, refine-task and its references, refinement-review and coding-review. The active refine-task skill is in `/shared/skills/refine-task/` (the root repository); the Backlog extension files are in `/repo/src`. The extension's own refine-task copy at `/repo/src/extensions/backlog/skills/refine-task/` is older than the active copy, so both need the rule.

The change touches `/repo` (the shared skills and the user agents) and `/repo/src` (the Backlog extension agents, README, skill and tests).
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
Refinement in progress, #246629. Decision [user]: keep one task and one branch for the whole change. A branch started on the root repository `/repo` holds `src` as a submodule, so one branch changes both the shared skills and the Backlog extension. Rejected: a second task for the `/repo` part, because the work is one branch. The Files list names paths from the root of `/repo`, with `src/` for the extension. Related, no order: ULT-34.8 (scope changes as asks in the branch skills), which also edits the scope lines of `coding-review` and `coding-execution`.
<!-- SECTION:NOTES:END -->

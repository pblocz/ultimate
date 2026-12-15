---
id: ULT-34.14
title: >-
  Use areas in the Files list so the landing audit blocks drift, not tests and
  docs
status: To refine
assignee: []
created_date: '2026-12-15T20:53:15Z'
updated_date: '2026-12-15T21:41:40Z'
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

Refinement in progress, #246629. Decision [user]: leave `data/agents/server/workspace/AGENTS.md` unchanged. The rule is general Backlog behavior, so the extension holds it. Decision [user]: one-shot. After approval, the same branch implements the task and lands once.

Refinement review, independent (refinement-review agent), all findings resolved in the draft:
- AGENTS.md has no area rule: User decision, left out (above); listed under Non-goals.
- `backlog/` has two readings: Fixed. The draft names the ledger folder `src/backlog/`, and `src/extensions/backlog/` needs an entry.
- `scope.unchanged` for a folder entry: Fixed. Listed only when no file under it changed; criterion 5.
- Criterion 5 conflicts with 1 to 4: Fixed. Split into criterion 5 (new sentences) and criterion 6 (kept sentence).
- Criteria 8, 7 and 9 pass on the base: Fixed. Each names the strings to check; criteria 8 to 10 use `grep` output in the notes.
- Criteria 1 to 4 and 6 did not say how the failure shows: Fixed. Each records a run against the base file and a run after the change.
- Overlay README of `coding-review` and `coding-execution`: Fixed. Criterion 10 requires an entry in each.
- User agent overlays: No change. Neither holds scope text; the choice is listed under Choices I made for the user to correct.
- Criterion 11 repeats the audit overlay: No change. The refine-task skill requires the review criterion word for word on a task that changes source.
- Files list names single files: Fixed. It names `src/extensions/backlog/` once.

Refinement in progress, #246629. Decision [user], replaces the older-copy line of the task description: do not change the older refine-task copy in `src/extensions/backlog/skills/refine-task/`. Another task copies the new behavior there. Only the active shared copy in `/shared/skills/refine-task/` changes. The overlay agents in `/home/node/.ultimate/agents/` stay as they are; the base agents in `src/extensions/backlog/agents/` carry the rule, and the overlays add to them. The `ledger` skill has no shared copy, so the extension's copy is the active one and changes.
<!-- SECTION:NOTES:END -->

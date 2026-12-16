---
id: ULT-34.14
title: >-
  Use areas in the Files list so the landing audit blocks drift, not tests and
  docs
status: Done
assignee: []
created_date: '2026-12-15T20:53:15Z'
updated_date: '2026-12-16T09:09:48Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The audit definition says that a folder entry in the Files list covers every file under it, new files included. Check: one new assertion in the audit definition test (`describe('the landing audit definition')`) on that sentence. The branch records its run against the base `landing-audit.md` (fails) and after the change (passes).
- [x] #2 The audit definition says that a test or fixture that serves the task is not an extra file. Check: one new assertion in the same test, with the same two runs.
- [x] #3 The audit definition says that a change under the ledger folder `backlog/` is not an extra file. Check: one new assertion in the same test, with the same two runs.
- [x] #4 The audit definition says that documentation that relates to the task, in a doc file, a README or a comment, is not an extra file. Check: one new assertion in the same test, with the same two runs.
- [x] #5 The audit definition says that any other changed file outside the areas is an extra file, and that a folder entry is in `scope.unchanged` only when no file under it changed. Check: one new assertion on each sentence in the same test, with the same two runs.
- [x] #6 The audit definition keeps the sentence that an approved scope change in the task notes adds a file. Check: one assertion in the same test on that sentence; it passes on the base revision and after the change.
- [x] #7 The refinement-review definition asks for a Files list of areas and flags a list of single tests, fixtures, screenshots or backlog files as too much detail. Check: one new assertion in a test that reads `agents/refinement-review.md`, with the two runs.
- [x] #8 The Backlog README (the Scope verdict in the audit steps and the blocking rule) and the ledger skill (steps 5 and 6) state the same rule: areas, the folder rule, the three kinds without an entry, and the extra file. Check: `grep` of both files for the folder rule and the three kinds, and the output in the task notes.
- [x] #9 The active refine-task skill (`data/shared/skills/refine-task/`) tells the refinement, in step 5, to name the narrowest folder and not to list tests, fixtures, screenshots or backlog files. Its `assets/ready-task.md` says the Files list names areas, and no example Files list in `references/examples.md` names a single test. Its overlay `README.md` records the change. Check: `grep` of `Files` in those files, with the output in the task notes.
- [x] #10 `coding-review` and `coding-execution` apply the same rule: the review lists only changes outside the areas that the task did not approve, and the drift line asks for approval only for a file outside the areas. Their overlay `README.md` files record the change. Check: `grep` of the two lines and the two README entries, with the output in the task notes.
- [x] #11 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The landing audit blocks a changed file that the Files list does not name. In 81 audit records, 11 of 26 tasks got a block or a finding for such a file, and the ledger holds 14 scope-approval notes in 12 tasks. 47 of the 55 files outside a list follow from the task itself: tests and fixtures (16), screenshots under `backlog/assets/` (12), docs and READMEs (6), and comment lines (13). Each one costs a scope ask to the user, and none is drift.

**Why:** "The goal of the Files list is a guard rail against drift: a branch must not enter another extension or change direction without raising it. A per-file check is too fine for that goal." Success: the audit blocks a branch that enters another area, and does not block work that follows from the task.

### Outcome

The Files list names areas, each a folder or a file. The audit, the skills and the reviews apply one rule: a folder covers every file under it, three kinds of change need no entry, and any other file outside the areas is an extra file.

### Approach

Change the text that states the rule, in each place where an agent reads it. The audit is an agent, so its instructions carry the rule. `audit.ts` only passes the agent's list of extra files to the gate, and it stays as it is. The existing test of the audit definition (`audit.test.ts`) holds the new rule.

The rule, as the user agreed it (message 2442):

- The Files list names areas: a folder or a file. A folder entry covers every file under it, including new files. The refinement names the narrowest folder that holds the work.
- In scope without an entry:
  - tests and test fixtures that serve the task (prove a listed criterion, or keep the suites aligned with the change);
  - any change under `backlog/`, the ledger folder (the task files, the screenshots in `backlog/assets/<task id>/`, the backlog documentation);
  - documentation that relates to the task, in a doc file, a README or a comment, when the refinement missed it.
- Any other changed file outside the areas is an extra file and blocks. The branch then asks the user for a scope change, or removes the change.

A folder entry in `scope.unchanged` follows the same rule: the audit lists it only when no file under it changed. It never blocks.

### Scope

**Size:** one branch, on the root repository `/repo`. It changes files in `/repo` and in its submodule `src`. The same branch implements it after approval and lands once. [user]

**Non-goals:**
- Do not change `audit.ts` or the text of the blocking message.
- Do not change the user agent overlays in `data/agents/server/ultimate/agents/`. Neither holds scope text, and the base agents carry the rule.
- Do not change the project instructions in `data/agents/server/workspace/AGENTS.md`. [user]
- Do not change the older refine-task copy in `src/extensions/backlog/skills/refine-task/`. Another task copies the new behavior there. [user]
- Do not change the Files list of an existing task. The rule applies at the next audit.
- Do not make scope changes asks in `branch-work`. ULT-34.8 owns it.

**Files** (paths from the root of `/repo`):
- `src/extensions/backlog/`: the two base agents, the README, the `ledger` skill and the tests.
- `data/shared/skills/refine-task/`: the active skill and its overlay README.
- `data/shared/skills/coding-review/`: the review's list of changes that the task did not approve, and its overlay README.
- `data/shared/skills/coding-execution/`: the "Drift from the approved plan" line, and its overlay README.
- `src`: the submodule pointer, which moves with the files above.

**Related tasks:**
- ULT-34.8 Make scope changes asks and review scope both ways in the branch skills: it edits the scope lines of `coding-review` and `coding-execution` too. Either can go first.

### Decisions

1. One task or two: one task, one branch on `/repo`, implemented in this same branch after approval, and landed once. [user]
2. The rule: the agreed rule above. [user]
3. The project instructions in `data/agents/server/workspace/AGENTS.md` stay unchanged: the rule is general Backlog behavior, so the extension holds it. [user]

### Choices I made

- `coding-execution` is in the Files list although the task text does not name it: its "Drift from the approved plan" line says "files outside the Files list", which the rule changes.
- The user agent overlays stay unchanged, although the task text lists "the user agents". Neither overlay holds scope text. This differs from the task text.
- `backlog/` means the ledger folder (`src/backlog/`), not any path with a `backlog` segment. `src/extensions/backlog/` is code and needs a Files list entry.
- The audit still words an extra file as "Not in the Files list": that text comes from the agent and from `audit.ts`, which stay as they are.
- The refinement-review agent flags a Files list that names tests, fixtures, screenshots or backlog files one by one as too much detail. This follows from the rule.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-15 in #246629. One-shot: the same branch implements the task after approval and lands once.

Rejected: a second task for the `/repo` part, because one branch on `/repo` changes both repositories. Rejected: a sentence in `data/agents/server/workspace/AGENTS.md`, because the rule is general Backlog behavior and the extension holds it. Rejected: a change to the older refine-task copy, because another task copies the new behavior there.

Refinement review: see the earlier "Refinement review, independent" note. Every finding has a result there.

Evidence, tip 2e809d84 (root), src 709fc35d1. Implemented in the same branch, one-shot, as the user decided.

Criteria 1 to 7: new tests in `extensions/backlog/test/audit.test.ts`. Failing run on the base agent files: `pnpm vitest run extensions/backlog/test/audit.test.ts -t definition` -> 2 failed (`reads the Files list as areas, and tells the audit what needs no entry`, `asks for a Files list of areas, and flags single tests, fixtures, screenshots and backlog files`), 7 passed. The `keeps the approved scope change in the task notes as a way to add a file` test passed on the base (criterion 6). Passing run after the change: `pnpm vitest run extensions/backlog/test/audit.test.ts` -> 28 passed; `pnpm vitest run extensions/backlog` -> 8 files, 172 passed; `pnpm check` -> exit 0. Commit daed1f9b7 holds the failing and passing runs. Mutation: not run, no source file changed.

Criterion 8: `grep -c "areas|folder covers|folder entry covers"` -> README.md 3, ledger SKILL.md 2. README step 5 holds the folder rule, the three kinds as a list and "Any other changed file outside the areas is an extra file". Ledger step 5 holds the same rule and "an extra file, and it is a scope change".

Criterion 9: `grep -n "areas|narrowest"` in `data/shared/skills/refine-task/`: `SKILL.md:86` (names the narrowest folder, no tests, fixtures, screenshots or `backlog/` files), `assets/ready-task.md:27` (Name areas), `README.md:28` entry 17. `grep -n "^\*\*Files"` in `references/examples.md`: lines 39, 103 and 148 name folders or one source file, none names a test.

Criterion 10: `grep -n areas` -> `coding-review/SKILL.md:47`, `coding-execution/SKILL.md:80`, `coding-review/README.md:15` entry 6, `coding-execution/README.md:19` entry 9.

Not changed, as the non-goals say: `audit.ts`, `src/extensions/backlog/skills/refine-task/`, the user agent overlays, `data/agents/server/workspace/AGENTS.md`.

Review, #249168, range 98b526ecf..daed1f9b7 (src) and 2dd6b70f..e206d6d4 (data/shared): NEEDS CHANGES
- [P2] coding-review sentence did not match criterion 10, data/shared/skills/coding-review/SKILL.md:47: fixed in 2e809d84
- [P3] ledger skill did not say extra file: fixed in 709fc35d1
- [P3] audit sample reason named the old Files list text: fixed in 709fc35d1
- [P3] README step 5 had long sentences: fixed in 709fc35d1
- [P3] no test for the "path with a backlog folder inside the source" sentence: no change: optional, no criterion asks for it
Decisions: none

Review follow-up, #249168, range 98b526ecf..709fc35d1 (src) and e206d6d4..2e809d84 (data/shared): APPROVED. Each earlier finding is fixed or has a result above. The reviews now cover 98b526ecf..709fc35d1 in src and 2dd6b70f..2e809d84 in data/shared. Commands for the fixes: `pnpm vitest run extensions/backlog` -> 172 passed; `pnpm check` -> exit 0.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Work landed in `/repo` branch `main` at merge `bf42dbf2` on 2026-12-15 (conversation #246629). That merge points `/repo/src` at `709fc35d1` and includes the shared-skill changes in `2e809d84`. Review `#249168` approved the change. Evidence in the task notes: `pnpm vitest run extensions/backlog` passed (172 tests) and `pnpm check` exited 0. The task stayed `In progress` after the landing, so it was closed here.
<!-- SECTION:FINAL_SUMMARY:END -->

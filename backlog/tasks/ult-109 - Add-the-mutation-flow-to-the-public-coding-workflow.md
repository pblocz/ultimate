---
id: ULT-109
title: Add the mutation flow to the public coding workflow
status: To refine
assignee: []
created_date: '2026-12-13T13:32:21Z'
updated_date: '2026-12-13T13:32:36Z'
labels: []
milestone: m-4
dependencies: []
type: task
ordinal: 135000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asked to "raise a follow up task to add mutation flow to the public repo, so we align all".

The corrected mutation flow runs today in this installation's user-scope overlays of the `coding-execution` and `coding-review` skills (`/shared/skills`, in the parent repository `ulti-agent`, commit to follow in conversation #180100). `docs/testing.md` describes the same flow. The public pieces in this repository do not have it yet.

The flow, as found in conversation #180100 on 2026-12-13:
- Mutate the changed line ranges (`file:start-end`), not whole files. A `git diff -U0` command in `docs/testing.md` prints them. ULT-95.7's whole-file run took 4 min 46 s with 71 survivors in unchanged code; the same change as ranges took 9 s.
- Add `--ignoreStatic`. With this Vitest runner, a static mutant (code that runs only when the module loads) survives with no covering test even when it breaks the code. This was the cause of "no honest result for `.tsx`" in ULT-104.
- Name the covering test of each ignored static mutant on a changed line, and triage the survivors on changed lines only.

What differs in the public repository today:
- The shipped `extensions/coding-workflow/skills/coding-execution/SKILL.md` and `coding-review/SKILL.md` have no mutation step.
- `stryker.config.mjs` does not set `ignoreStatic`, and its header comment shows a whole-file example.
- `package.json` has no command that derives the changed line ranges.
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
The overlay flow is in parent repository commit 8e731ab0 (`data/shared/skills/coding-execution` and `coding-review`). The `docs/testing.md` flow is in commit 45fb78075 of this repository.
<!-- SECTION:NOTES:END -->

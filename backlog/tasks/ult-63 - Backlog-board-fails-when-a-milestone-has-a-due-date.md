---
id: ULT-63
title: Backlog board fails when a milestone has a due date
status: To refine
assignee: []
created_date: '2026-12-08T16:25:16Z'
labels:
  - backlog
dependencies: []
priority: high
type: bug
ordinal: 74000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Backlog board fails on any ledger that has a milestone with a due date. It shows "Could not read the ledger. Check its files and the Backlog CLI output."

Where: `milestonesOf` in `src/extensions/backlog/server.ts` (about lines 366 to 371). It reads the output of `backlog milestone list --show-completed --plain`. Each line must match `/^([^:\s]+): (.+) \((\d+)\/(\d+) done\)$/`. Backlog.md 1.57.4 adds the due date inside the parentheses: `m-0: M1 Architecture review (1/4 done, due 2026-12-04)`. The line does not match, so the function throws a plain `Error('Invalid milestone in Backlog CLI output')`. `read()` (about line 301) turns an error that is not a Failure into the generic message, so the real reason is hidden.

Reproduce:
1. In a ledger, run `backlog milestone add "X" --due-date 2026-12-04`.
2. Run `ultimate.action('backlog', 'board')`. The state is `failed`.
3. Run `backlog milestone list --show-completed --plain` in a terminal. It works and shows `, due 2026-12-04`.

What the fix needs:
- Accept an optional `, due YYYY-MM-DD` before the closing parenthesis, for example `/^([^:\s]+): (.+) \((\d+)\/(\d+) done(?:, due [^)]+)?\)$/`.
- Check whether other text can appear in that position, such as an overdue marker. Read the CLI source or test with a past due date.
- Check a milestone title that contains `(`. The `(.+)` group is greedy, so it is probably fine, but this is not tested.
- Add a test in `extensions/backlog/test/` for a milestone line with a due date.
- Second point: `read()` returns the generic message for any unexpected error. Pass the error's own message (for example "Invalid milestone in Backlog CLI output") so the cause is visible.
- Optional: the `Milestone` type in `refs.ts` has no due date field. The board works without one, but it cannot show milestone dates until a field is added.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

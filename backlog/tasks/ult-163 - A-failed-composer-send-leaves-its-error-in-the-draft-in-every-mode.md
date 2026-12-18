---
id: ULT-163
title: A failed composer send leaves its error in the draft in every mode
status: To refine
assignee: []
created_date: '2026-12-18T12:52:40Z'
labels:
  - ui
dependencies: []
type: bug
ordinal: 197000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "start a bug also for the not clearing, because that's blocking all the options of model thinking, like if I want to start a branch, the folders, etc."

A failed send in a composer mode leaves its error text in the conversation draft. The draft is shared by every mode, so the error stays visible after switching to Normal or to another mode (New, Branch, Thread, and any other composer mode). A failed send also leaves its mode selected; only a successful send returns the composer to Normal. The error clears only when the next send starts or on a reload, and it can hide the message of a different block (for example a missing model).

Findings (18 December 2026, on #296700):
- `web/src/app/composer.tsx`: `send()` calls `setError(errorMessage(failure))` on the conversation draft (`draft.error`). `composerModes.select` does not clear it.
- `web/src/app/composer.tsx`: after `destination.send` succeeds, the composer calls `composerModes.select(id, undefined)` to return to Normal; on failure it leaves the mode selected.
- The composer shows `error ?? sendState.blocked ?? busy hint`, so a stale error can hide why a later Normal send is blocked.

This bug is separate from ULT-162 ("Allow the Thread mode with a parked question and clear its leftover error"); this task owns the not-clearing problem across all modes.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

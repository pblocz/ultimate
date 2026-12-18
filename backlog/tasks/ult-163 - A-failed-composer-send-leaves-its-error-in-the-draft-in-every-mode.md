---
id: ULT-163
title: A failed composer send leaves its error in the draft in every mode
status: To refine
assignee: []
created_date: '2026-12-18T12:52:40Z'
updated_date: '2026-12-18T13:20:29Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Draft 1 (unapproved), #301617

### Problem

A send in a chosen composer mode (New, Thread, Branch, or any extension's mode) that fails leaves that mode selected and puts its error in the conversation draft. Every mode shares the draft, so the error stays visible after the user chooses Normal or another mode. It can hide why the current mode's Send is blocked and make other composer options look unavailable.

**Why:** "start a bug also for the not clearing, because that's blocking all the options of model thinking, like if I want to start a branch, the folders, etc." Success: a failed send does not leave its mode or its error behind when the user changes mode.

### Outcome

A failed send in a chosen mode returns the composer to Normal and shows its error there. Choosing another mode clears that error, so the mode shows its own state.

### Approach

The composer clears the conversation draft's error when the user chooses a different mode. A failed mode send returns the chosen mode to Normal before it shows the error in the draft; the draft text and attachments stay. The `ComposerMode` contract that says the mode and error stay on failure changes to this behavior. No new pattern or extension point is needed; the mode point and its providers stay as they are.

### Scope

**Size:** small change.

**Related tasks:**
- ULT-61 Keep the composer toolbar visible after a send error on phones: it owns the footer layout that lets a long error clip the toolbar at narrow widths; this task clears stale errors but does not change that layout.
- ULT-162 Allow the Thread mode with a parked question and clear its leftover error: it owns Thread's fork when no turn has finished; this task owns clearing the composer error and resetting the mode across every mode.

**Non-goals:**
- Do not change the composer footer layout or keep the toolbar visible beside a long error; ULT-61 owns that.
- Do not change how a successful mode send behaves: it still clears the draft and returns to Normal.
- Do not change the Thread fork behavior with a parked question; ULT-162 owns that.
- Do not change which modes are offered or why Send is blocked.

**Files:**
- `web/src/app/`: the composer's error clearing and the mode reset after a failed mode send.
- `web/src/sdk/types.ts`: the `ComposerMode` contract comment.
- `docs/extensions/renderers.md`: the composer mode failure behavior.

**Milestone:** m-6 Conversation improvements (proposed; the task has none).

### Choices I made

- A failed send in a chosen mode returns the composer to Normal, not only on success; the error stays visible in Normal so the user sees why the mode did not start. Reason: the task reports the failed mode staying selected as part of the bug, and Normal lets the next send go to the conversation.
- Choosing another mode clears any composer error, including a mode's file or image refusal. Reason: an error from one mode does not apply in another, and it hides that mode's block message.
- A failed send keeps the draft's text and attachments. Reason: the user retries or sends the draft another way; the browser already keeps them in the conversation draft.

### Acceptance criteria

1. A failed send in a chosen mode returns the composer to Normal and shows the error. Check: one fast test in `test/web/`: choose a mode whose `send` rejects, submit the draft, then assert the composer shows `data-composer-mode="normal"` and the error text.
2. Choosing another mode after a failed send clears the error. Check: one fast test in `test/web/`: after a failed send leaves its error in Normal, choose a second mode; the old error text is absent.
3. A mode's refusal of the draft's files clears when the user chooses another mode. Check: one fast test in `test/web/`: a mode without `files` refuses a draft with a file, then choosing Normal removes the refusal text.
4. When the newly chosen mode is blocked, its block message shows instead of the old error. Check: one fast test in `test/web/`: after a failed send, choose a mode with its own blocked reason; its blocked text appears and the old error is absent.
5. A successful send in a chosen mode still clears the draft and returns to Normal. Check: one fast regression test in `test/web/` that passes before and after the change: a mode whose `send` resolves leaves the draft empty and `data-composer-mode="normal"`.
6. A failed Normal send still shows its error in Normal. Check: one fast regression test in `test/web/` that passes before and after the change: with Normal chosen, a rejected submit shows the error text.
7. The new failure behavior is documented. Check: read `web/src/sdk/types.ts` and `docs/extensions/renderers.md`; both state that a failed mode send returns to Normal and that choosing another mode clears the error, so a stale error cannot hide another mode's state.
8. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Review was not independent: this is a small change in the composer module, and its behavior is clear from the report.

- Criterion 1 and 2 cover different results: mode reset with the error shown, and clearing when another mode is chosen. Kept separate.
- Criterion 4 overlaps criterion 2 but proves the blocked-message precedence reported in the task. Kept.
- Criterion 7 is a document observation, not a fast test, because the requirement is the contract text. Kept as an observation.
- Footer clipping at narrow widths is ULT-61, not this task. Recorded as a related task and non-goal.
- Thread's fork with no finished turn is ULT-162, not this task. Recorded as a related task and non-goal.
- The old `ComposerMode` contract says the mode and error stay on failure. The change replaces it, so the contract comment and the renderers page are in the Files list with criterion 7.

Documentation check: the lasting change is the composer mode failure behavior. Its documents are `web/src/sdk/types.ts` and `docs/extensions/renderers.md`; both are in the Files list and covered by criterion 7. No architecture pattern or settings key changes.

Refinement in progress, #301617. User decision (card 2965): after a send fails in a chosen composer mode, the composer keeps that mode selected. Choosing another mode clears the error. The earlier Draft 1 choice to return the failed mode to Normal is dropped. Reason: the failed mode keeps the folder and draft choices for a retry, and the user asked only that the error stop following to other modes.

Refinement in progress, #301617. User decision (card 2973): narrow ULT-162 so it covers only the Thread fork behavior. Change its title to "Allow the Thread mode with a parked question", remove its findings about the composer draft error and the failed Thread mode staying selected, and remove `web/src/app/composer.tsx` and `web/src/app/composer-modes.ts` from its scope. ULT-163 owns clearing the composer error across all modes. This edit to ULT-162 is written after ULT-163 is approved.
<!-- SECTION:NOTES:END -->

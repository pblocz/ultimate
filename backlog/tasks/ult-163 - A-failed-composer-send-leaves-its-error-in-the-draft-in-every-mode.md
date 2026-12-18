---
id: ULT-163
title: A failed composer send leaves its error in the draft in every mode
status: Done
assignee: []
created_date: '2026-12-18T12:52:40Z'
updated_date: '2026-12-18T13:37:38Z'
labels:
  - ui
milestone: m-6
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Choosing a different mode after a failed mode send clears the error and shows the new mode's own state. Check: fast tests in `test/web/`: a chosen mode whose `send` rejects shows its error and stays selected; choosing a second mode with its own blocked reason through the mode switch button or through Tab leaves the old error absent, selects the second mode, and shows its blocked text.
- [x] #2 A mode's refusal of the draft's files clears when the user chooses another mode. Check: one fast test in `test/web/`: a mode without `files` refuses a draft with a file, then choosing Normal through its mode switch button removes the refusal text.
- [x] #3 A successful send in a chosen mode still clears the draft and returns to Normal. Check: one fast regression test in `test/web/` that passes before and after the change: a mode whose `send` resolves leaves the draft empty and `data-composer-mode="normal"`.
- [x] #4 The error lifetime is documented. Check: read `web/src/sdk/types.ts` and `docs/extensions/renderers.md`; both state that a failed send keeps its mode and error, and that choosing another mode clears the error so a stale error cannot hide another mode's state.
- [x] #5 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

A failed send in a chosen composer mode (New, Thread, Branch, or any extension's mode) puts its error in the conversation draft. Every mode shares the draft, so the error stays visible after the user chooses Normal or another mode. It can hide why the chosen mode's Send is blocked and make other composer options look unavailable. The failed mode stays selected, and the user's folder and draft choices stay for a retry.

**Why:** "start a bug also for the not clearing, because that's blocking all the options of model thinking, like if I want to start a branch, the folders, etc." Success: after a failed send, choosing another mode gives that mode's own state without the old error.

### Outcome

Choosing another mode clears a failed send's error, so the newly chosen mode shows its own hint or blocked message. A failed send keeps its draft, its mode and its error until the next send or another mode choice.

### Approach

The composer clears the conversation draft's error when the user chooses a different mode by the mode switch or by Tab. A failed send keeps the chosen mode, its draft and its error; the error stays visible there until the next send or another mode choice. The `ComposerMode` contract comment and the composer renderers page state this error lifetime. No new pattern, extension point, or dependency is needed; the mode point and its providers stay as they are.

### Scope

**Size:** small change.

**Related tasks:**
- ULT-61 Keep the composer toolbar visible after a send error on phones: it owns the footer layout that lets a long error clip the toolbar at narrow widths; this task clears stale errors but does not change that layout.
- ULT-162 Allow the Thread mode with a parked question and clear its leftover error: its refinement branch #301331 will narrow it to Thread's fork when no turn has finished; this task owns clearing the composer error across every mode.

**Non-goals:**
- Do not change the composer footer layout or keep the toolbar visible beside a long error; ULT-61 owns that.
- Do not reset the chosen mode after a failed send; it stays selected with its draft and error.
- Do not change how a successful mode send behaves: it still clears the draft and returns to Normal.
- Do not change the Thread fork behavior with a parked question; ULT-162 owns that.
- Do not change which modes are offered or why Send is blocked.

**Files:**
- `web/src/app/`: clearing the composer error when the user chooses a different mode.
- `web/src/sdk/types.ts`: the `ComposerMode` contract comment for the error lifetime.
- `docs/extensions/renderers.md`: the composer mode error lifetime.

**Milestone:** m-6 Conversation improvements.

### Choices I made

- A failed send keeps its mode selected and its error visible there, so the user can change the mode's options and retry in place. Reason: user decision on card 2965; it also keeps the branch folder choice visible.
- Choosing another mode clears any composer error, including a mode's file or image refusal. Reason: an error from one mode does not apply in another, and it hides that mode's block message.
- Clicking the segment of the mode already chosen does not change the mode and does not clear the error. Reason: only a mode change makes the old error inapplicable.
- A failed send keeps the draft's text and attachments. Reason: the user retries or sends the draft another way; the browser already keeps them in the conversation draft.
<!-- SECTION:PLAN:END -->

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

Draft 2 (unapproved), #301617

### Problem

A failed send in a chosen composer mode (New, Thread, Branch, or any extension's mode) puts its error in the conversation draft. Every mode shares the draft, so the error stays visible after the user chooses Normal or another mode. It can hide why the chosen mode's Send is blocked and make other composer options look unavailable. The failed mode stays selected, and the user's folder and draft choices stay for a retry.

**Why:** "start a bug also for the not clearing, because that's blocking all the options of model thinking, like if I want to start a branch, the folders, etc." Success: after a failed send, choosing another mode gives that mode's own state without the old error.

### Outcome

Choosing another mode clears a failed send's error, so the newly chosen mode shows its own hint or blocked message. A failed send keeps its draft, its mode and its error until the next send or another mode choice.

### Approach

The composer clears the conversation draft's error when the user chooses a different mode by the mode switch or by Tab. A failed send keeps the chosen mode, its draft and its error; the error stays visible there until the next send or another mode choice. The `ComposerMode` contract comment and the composer renderers page state this error lifetime. No new pattern, extension point, or dependency is needed; the mode point and its providers stay as they are.

### Scope

**Size:** small change.

**Related tasks:**
- ULT-61 Keep the composer toolbar visible after a send error on phones: it owns the footer layout that lets a long error clip the toolbar at narrow widths; this task clears stale errors but does not change that layout.
- ULT-162 Allow the Thread mode with a parked question and clear its leftover error: it will be narrowed to Thread's fork when no turn has finished; this task owns clearing the composer error across every mode.

**Non-goals:**
- Do not change the composer footer layout or keep the toolbar visible beside a long error; ULT-61 owns that.
- Do not reset the chosen mode after a failed send; it stays selected with its draft and error.
- Do not change how a successful mode send behaves: it still clears the draft and returns to Normal.
- Do not change the Thread fork behavior with a parked question; ULT-162 owns that.
- Do not change which modes are offered or why Send is blocked.

**Files:**
- `web/src/app/`: clearing the composer error when the user chooses a different mode.
- `web/src/sdk/types.ts`: the `ComposerMode` contract comment for the error lifetime.
- `docs/extensions/renderers.md`: the composer mode error lifetime.

**Milestone:** m-6 Conversation improvements (proposed; the task has none).

### Choices I made

- A failed send keeps its mode selected and its error visible there, so the user can change the mode's options and retry in place. Reason: user decision on card 2965; it also keeps the branch folder choice visible.
- Choosing another mode clears any composer error, including a mode's file or image refusal. Reason: an error from one mode does not apply in another, and it hides that mode's block message.
- Clicking the segment of the mode already chosen does not change the mode and does not clear the error. Reason: only a mode change makes the old error inapplicable.
- A failed send keeps the draft's text and attachments. Reason: the user retries or sends the draft another way; the browser already keeps them in the conversation draft.

### Acceptance criteria

1. Choosing a different mode after a failed mode send clears the error and shows the new mode's own state. Check: fast tests in `test/web/`: a chosen mode whose `send` rejects shows its error and stays selected; choosing a second mode with its own blocked reason through the mode switch button or through Tab leaves the old error absent, selects the second mode, and shows its blocked text.
2. A mode's refusal of the draft's files clears when the user chooses another mode. Check: one fast test in `test/web/`: a mode without `files` refuses a draft with a file, then choosing Normal through its mode switch button removes the refusal text.
3. A successful send in a chosen mode still clears the draft and returns to Normal. Check: one fast regression test in `test/web/` that passes before and after the change: a mode whose `send` resolves leaves the draft empty and `data-composer-mode="normal"`.
4. The error lifetime is documented. Check: read `web/src/sdk/types.ts` and `docs/extensions/renderers.md`; both state that a failed send keeps its mode and error, and that choosing another mode clears the error so a stale error cannot hide another mode's state.
5. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review of Draft 1 by `refinement-review` (subagent). Findings and results:

- Failed mode reset was the draft's own choice, not the user's decision. Result: user chose to keep the failed mode selected on card 2965; Outcome, Approach, Choices and criteria 1 to 3 revised.
- ULT-162 still claimed error clearing in its title, findings and scope. Result: user chose to narrow ULT-162 on card 2973; recorded in notes and written after ULT-163 approval.
- Criteria did not name the user path for choosing a mode. Result: fixed; criterion 1 names the mode switch and Tab, and uses the segment's click path.
- Harness wait after a rejected send and draft file setup were minor. Result: test waits for the rejection to settle; the file test attaches a file to the draft.
- `composer-modes.ts` header says a choice lasts until a send succeeds or the user chooses again. Result: true under the user's decision; no edit needed.
- Clicking the already chosen mode segment. Result: recorded under Choices; only a mode change clears the error.
- Milestone m-6 was only proposed. Result: remains proposed on the approval card.
- Approach named the order of resetting and showing the error: removed.
- Criterion 4 repeated criterion 2's clearing check: folded into criterion 1.
- Criterion 6 tested unchanged Normal failure behavior: removed.
- Self-review prose restated criteria: removed from the plan; this report holds the review result.

Documentation check: the lasting decision is the composer error lifetime. Its documents are `web/src/sdk/types.ts` and `docs/extensions/renderers.md`; both are in the Files list and covered by criterion 4. No architecture pattern, extension point, or settings key changes.

Refinement in progress, #301617. Sent the user's decision to narrow ULT-162 to its refinement branch #301331 (message 2976), so that branch updates its own title, findings and scope. This replaces the earlier note that said the ULT-162 edit would be written after ULT-163 approval.

Approved by the user on 2026-12-18 in #301617. Draft 2 (unapproved), #301617 was approved.

Rejected: returning the failed mode to Normal: the user chose on card 2965 to keep the failed mode selected so the folder and draft choices stay for a retry.

Refinement review of Draft 1 resolved: the failed-mode reset was rejected by user card 2965; narrowing ULT-162 was approved by user card 2973 and sent to its refinement branch #301331; criteria name the mode switch and Tab paths; one regression guard covers a successful mode send; the contract and renderer docs are in the Files list with criterion 4; milestone m-6 was approved on the approval card.

### Plan

#### Problem

A failed send in a chosen composer mode (New, Thread, Branch, or any extension's mode) puts its error in the conversation draft. Every mode shares the draft, so the error stays visible after the user chooses Normal or another mode. It can hide why the chosen mode's Send is blocked and make other composer options look unavailable. The failed mode stays selected, and the user's folder and draft choices stay for a retry.

**Why:** "start a bug also for the not clearing, because that's blocking all the options of model thinking, like if I want to start a branch, the folders, etc." Success: after a failed send, choosing another mode gives that mode's own state without the old error.

#### Outcome

Choosing another mode clears a failed send's error, so the newly chosen mode shows its own hint or blocked message. A failed send keeps its draft, its mode and its error until the next send or another mode choice.

#### Approach

The composer clears the conversation draft's error when the user chooses a different mode by the mode switch or by Tab. A failed send keeps the chosen mode, its draft and its error; the error stays visible there until the next send or another mode choice. The `ComposerMode` contract comment and the composer renderers page state this error lifetime. No new pattern, extension point, or dependency is needed; the mode point and its providers stay as they are.

#### Scope

**Size:** small change.

**Related tasks:**
- ULT-61 Keep the composer toolbar visible after a send error on phones: it owns the footer layout that lets a long error clip the toolbar at narrow widths; this task clears stale errors but does not change that layout.
- ULT-162 Allow the Thread mode with a parked question and clear its leftover error: its refinement branch #301331 will narrow it to Thread's fork when no turn has finished; this task owns clearing the composer error across every mode.

**Non-goals:**
- Do not change the composer footer layout or keep the toolbar visible beside a long error; ULT-61 owns that.
- Do not reset the chosen mode after a failed send; it stays selected with its draft and error.
- Do not change how a successful mode send behaves: it still clears the draft and returns to Normal.
- Do not change the Thread fork behavior with a parked question; ULT-162 owns that.
- Do not change which modes are offered or why Send is blocked.

**Files:**
- `web/src/app/`: clearing the composer error when the user chooses a different mode.
- `web/src/sdk/types.ts`: the `ComposerMode` contract comment for the error lifetime.
- `docs/extensions/renderers.md`: the composer mode error lifetime.

**Milestone:** m-6 Conversation improvements.

#### Choices I made

- A failed send keeps its mode selected and its error visible there, so the user can change the mode's options and retry in place. Reason: user decision on card 2965; it also keeps the branch folder choice visible.
- Choosing another mode clears any composer error, including a mode's file or image refusal. Reason: an error from one mode does not apply in another, and it hides that mode's block message.
- Clicking the segment of the mode already chosen does not change the mode and does not clear the error. Reason: only a mode change makes the old error inapplicable.
- A failed send keeps the draft's text and attachments. Reason: the user retries or sends the draft another way; the browser already keeps them in the conversation draft.

Implementation #304082, tip 12bba2a5e (base c771882b7). Files: `web/src/app/composer.tsx` (chooseMode helper used by the mode switch button and Tab), `web/src/sdk/types.ts` (ComposerMode comment), `docs/extensions/renderers.md`, `test/web/composer.test.ts`. No drift from the approved plan.

Criterion 1: `test/web/composer.test.ts`, two tests: "keeps a failed mode send selected with its error, and choosing another mode by the switch clears it for that mode" and "clears a failed mode send error when Tab chooses the next mode". Each checks a mode whose `send` rejects keeps `data-composer-mode="test.fail"` and shows `boom`; choosing the second mode with `blocked: 'Blocked by the provider'` by the switch button or by Tab removes `boom`, sets `data-composer-mode="test.blocked"` and shows the blocked text. Before the change both failed with `boom` still present after the mode change (base run: 3 failed, 7 passed). After the change the file passes (10 passed). A third test, "keeps the error when the chosen mode is chosen again", checks the chosen-segment choice.
Criterion 2: `test/web/composer.test.ts`, "clears a mode refusal of the draft files when the user chooses Normal". It stores a draft file, a mode without `files` refuses the send with "Files stay here: remove them to send to Branch", then choosing Normal by the mode switch button removes that text and shows `data-composer-mode="normal"`. Before the change it failed with "Files stay here" still present; after the change it passes.
Criterion 3: `test/web/composer.test.ts`, regression test "clears the draft and returns to Normal after a chosen mode send succeeds". It passed on the base revision in the 7-passed part of the base run and passes after the change: `data-composer-mode="normal"` and the editor's value is empty.
Criterion 4: observed in `web/src/sdk/types.ts` lines 353 to 356: "On failure the draft, the mode and the error stay. Choosing another mode clears the error, so a stale error cannot hide the new mode's state." Observed in `docs/extensions/renderers.md` in the Composer renderers paragraph: "A failed mode send keeps its draft, its mode and its error; choosing another mode clears the error, so a stale error cannot hide the new mode's state."
Checks: `pnpm test --run test/web/composer.test.ts test/web/composer-modes.test.ts test/web/composer-send.test.ts` (17 passed); `pnpm exec vp check web/src/app/composer.tsx web/src/sdk/types.ts` (no warnings, lint errors or type errors); `pnpm exec vp lint test/web/composer.test.ts` (0 errors). Mutation: `pnpm test:mutation --mutate web/src/app/composer.tsx:247-256,web/src/app/composer.tsx:388-388,web/src/app/composer.tsx:619-619 --testFiles test/web/composer.test.ts` (8 mutants, 8 killed, 0 survived, 0 timeout, 0 no coverage, 100%).
Criterion 5: pending review.

Criterion 5: met. Tip 2064fee49 adds a documentation-only commit that rewraps the renderers.md sentence after the review; the reviewed behavior and test evidence are unchanged from 12bba2a5e, and the reviewer approved the full range c771882b7..2064fee49.

Review, #304593, range c771882b7..12bba2a5e: APPROVED
- [P3] Long paragraph line, docs/extensions/renderers.md:183: fixed in 2064fee49
- [P3] Review section missing from task notes: recorded in this note
Decisions: none

Review follow-up, #304593, range 12bba2a5e..2064fee49: APPROVED
- No open findings. The P3 line length is fixed. Reviews now cover c771882b7..2064fee49.
Decisions: none

Landing check fix: the first submit of 2064fee49 failed `pnpm check` on formatting in `test/web/composer.test.ts`. Ran `pnpm exec vp check --fix test/web/composer.test.ts` (no warnings, lint errors or type errors), reran `pnpm test --run test/web/composer.test.ts` (10 passed), and committed 8c5e35d10, which reflows one object literal only. Tip is now 8c5e35d10.

Review follow-up, #304593, range 2064fee49..8c5e35d10: APPROVED
- No open findings. The commit reflows one test object literal only. Reviews now cover c771882b7..8c5e35d10.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-18T13:30:22Z

---

Landing audit #304700 checked 2064fee: passed.
- Criterion 1: met. Commit 12bba2a5e adds two tests in test/web/composer.test.ts: one chooses the second mode by the mode switch button, one chooses it by Tab. Each one first shows `boom` with `data-composer-mode="test.fail"` from a rejecting mode, then asserts `boom` is absent, `data-composer-mode="test.blocked"` and `Blocked by the provider`. The commit message records that both failed on the base revision and that pnpm test --run test/web/composer.test.ts test/web/composer-modes.test.ts test/web/composer-send.test.ts passed with 17 tests after the change.
- Criterion 2: met. Commit 12bba2a5e adds the test `clears a mode refusal of the draft files when the user chooses Normal` in test/web/composer.test.ts. It stores a draft file, shows `Files stay here: remove them to send to Branch` from a mode without `files`, then clicks Normal through the mode switch button and asserts that the refusal text is absent and `data-composer-mode="normal"` is present. The commit message records the test failing before the change and the 17 passing tests after it.
- Criterion 3: met. Commit 12bba2a5e adds the fast regression test `clears the draft and returns to Normal after a chosen mode send succeeds` in test/web/composer.test.ts. It asserts `data-composer-mode="normal"` and an empty editor value. The commit message records that this test passed on the base revision and in the 17 passing tests after the change.
- Criterion 4: met. I read both files at the tip. `web/src/sdk/types.ts` in the ComposerMode comment says: `On failure the draft, the mode and the error stay. Choosing another mode clears the error, so a stale error cannot hide the new mode's state.` `docs/extensions/renderers.md` says: `A failed mode send keeps its draft, its mode and its error; choosing another mode clears the error, so a stale error cannot hide the new mode's state.` Commit 2064fee49 rewraps the renderers.md sentence only.
- Criterion 5: met. The task notes hold `Review, #304593, range c771882b7..12bba2a5e: APPROVED` and `Review follow-up, #304593, range 12bba2a5e..2064fee49: APPROVED`. Taken together, the ranges end at the submitted tip 2064fee49, which follows the second range directly. The records name no P0, P1 or P2 finding; the two P3 findings need no result, and both have one.

---

author: landing-audit
created: 2026-12-18T13:31:20Z

---

Landing audit #304700 checked 8c5e35d: passed.
- Criterion 1: met. Audit #304700 checked commit 2064fee. The commits since it, 2064fee..8c5e35d10, change neither the two mode-switch and Tab tests nor the task text, divergence or override reason that criterion 1 rests on. Commit 12bba2a5e adds both tests: each shows `boom` with `data-composer-mode="test.fail"` from a rejecting mode, then asserts `boom` is absent, `data-composer-mode="test.blocked"` and `Blocked by the provider`; its message records that both failed on the base revision and that the 17 tests passed after the change.
- Criterion 2: met. I checked this criterion again because commit 8c5e35d10 changes its test. I read the diff 2064fee...8c5e35d10: it reflows the stored draft file object literal only, from one line to six lines, with the same `id`, `name`, `size`, `mimeType` and `path` values. The assertions of the test `clears a mode refusal of the draft files when the user chooses Normal` are unchanged, and commit 8c5e35d10 records that `pnpm test --run test/web/composer.test.ts` passed with 10 tests after the reflow. Commit 12bba2a5e records the test failing before the change.
- Criterion 3: met. Audit #304700 checked commit 2064fee. The commit since it, 8c5e35d10, changes no line of the regression test `clears the draft and returns to Normal after a chosen mode send succeeds`, and no other source that criterion 3 rests on changed. Commit 12bba2a5e records that this test passed on the base revision and in the 17 passing tests after the change.
- Criterion 4: met. Audit #304700 checked commit 2064fee. The commit since it, 8c5e35d10, changes `test/web/composer.test.ts` only, so it changes neither `web/src/sdk/types.ts` nor `docs/extensions/renderers.md` that criterion 4 rests on. Both files at the tip state that a failed mode send keeps its draft, its mode and its error, and that choosing another mode clears the error so a stale error cannot hide the new mode's state.
- Criterion 5: met. I checked this criterion again because the task notes add a review section after the previous audit. The notes hold `Review, #304593, range c771882b7..12bba2a5e: APPROVED`, `Review follow-up, #304593, range 12bba2a5e..2064fee49: APPROVED` and `Review follow-up, #304593, range 2064fee49..8c5e35d10: APPROVED`. Taken together, the ranges end at the submitted tip 8c5e35d10. The records name no P0, P1 or P2 finding; the two P3 findings have results.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as c52a8ec39cdb7d99a494571c93dc120b2276b42e on ulti-agent-main (#24069), 4 commits.

The composer clears the conversation draft's error when the user chooses another mode by the mode switch button or by Tab, and a failed send keeps its draft, its mode and its error. The ComposerMode contract comment and docs/extensions/renderers.md state this error lifetime. Fast tests in test/web/composer.test.ts prove the switch and Tab paths, the file-refusal clearing and the successful mode send. The commit 8c5e35d10 only reflows one test object literal, and review #304593 covers the range c771882b7..8c5e35d10. The landing and push have not happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->

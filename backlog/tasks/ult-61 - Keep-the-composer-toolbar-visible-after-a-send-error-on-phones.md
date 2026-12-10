---
id: ULT-61
title: Keep the composer toolbar visible after a send error on phones
status: To refine
assignee: []
created_date: '2026-12-07T02:58:45Z'
updated_date: '2026-12-09T20:00:01Z'
labels:
  - ui
  - phone
milestone: m-1
dependencies: []
ordinal: 72000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
ULT-46 decision 10 leaves the phone composer footer layout to a separate task. At 390 px in Branch mode, a failed send keeps the draft and folder choice, but the footer error text clips the folder drop-down. See the preview in #43965 and the placement decision in message 656.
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
## Triage 2026-12-09, checked at 9ff17c9d

Origin: #43965, "Where should the phone composer footer task go?: Decoupling coding and Git workflows". Created in 3874c4aeb. Siblings: none.

Record: type none; no criteria and no plan; no open points.

Estimate: complexity 3, effort 3, uncertainty 3; likely split.
- The footer is in `web/src/app/composer.tsx` with its primitives in `web/src/components/ai/prompt-input.tsx`, and the clipped drop-down is `BranchFolderPicker` in `extensions/coding-workflow/branchmode.tsx`: two owner folders. One claim was not rendered in a browser, and which item gives way is the user's choice.

Claims tested:
- "At 390 px in Branch mode, a failed send keeps the draft and folder choice": holds. Evidence: `sed -n '552,566p' web/src/app/composer.tsx` shows the catch restores the draft text and calls `setError` at line 564, and `choose(...)` at `extensions/coding-workflow/branchmode.tsx:105` writes only the settings.
- "the footer error text clips the folder drop-down": holds by the code read. Evidence: `web/src/app/composer.tsx:670` makes the toolbar `min-w-0 overflow-hidden` and line 673 makes the error group `shrink-0 max-w-full`, so a long error takes the row and the picker, first in the toolbar, is clipped. The 390 px render was not opened.
- Title: claims more than the code shows. The footer has no phone-only rule; `web/src/sdk/viewport.ts:19-21` makes 390 px a `phone`, but any narrow window clips the same way.

Paths checked: `web/src/app/composer.tsx`, `web/src/components/ai/prompt-input.tsx`, `extensions/coding-workflow/branchmode.tsx`, `web/src/sdk/viewport.ts`.

Context:
- Today: the footer is one flex row with the toolbar slot first and the error group last; the toolbar shrinks and clips before the error text, Send and the actions, by the widths at `composer.tsx:668-677`.
- ULT-46 (Done) leaves this layout to this task: "the send error clips the picker, and ULT-61 in `m-1` tracks that layout issue", and "The user placed follow-up ULT-61 in Decoupling coding and Git workflows (#43965, message 656)".
- Decided: the user answered "Where should the phone composer footer task go?" with "Decoupling coding and Git workflows" (message 656 in #43965), so m-1 is the user's placement.
- related: ULT-46, shares `web/src/app/composer.tsx` and `extensions/coding-workflow/branchmode.tsx`; it added the picker, a different outcome.
- related: ULT-53, shares `web/src/app/composer.tsx`; images in a side chat, a different outcome.
- Milestone: m-1; it fits, because ULT-46 in it shares both files and the user placed this task in m-1.

Suggestions:
- type: `bug`, because the description states a defect, "the footer error text clips the folder drop-down", not new work.

Questions for the user:
- Which item gives way when the footer runs out of room at a narrow width: the error message holds one truncated line, or the picker and the actions move to a second row? The code shows the current order only, and both fixes keep the toolbar visible.

Not checked: the 390 px render in Branch mode with a forced send error, because this pass ran no browser; an e2e test that sets a phone viewport, opens Branch mode and fails a send would show it.
<!-- SECTION:NOTES:END -->

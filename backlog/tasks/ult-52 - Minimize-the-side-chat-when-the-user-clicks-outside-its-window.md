---
id: ULT-52
title: Minimize the side chat when the user clicks outside its window
status: Done
assignee: []
created_date: '2026-12-06T20:39:36Z'
updated_date: '2026-12-13T17:27:31Z'
labels:
  - ui
  - feature
milestone: m-5
dependencies: []
priority: medium
ordinal: 63000
complexity: 2
effort: 2
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "add another tasks to minimize the sidechat on click outide of its window".

Current behaviour, from the code: only the header button parks the side chat. `extensions/side-chat/web.tsx:310` calls `onPark` from the minimize button, and the README says minimize parks the chat, which stays open in the sidebar and as a chip above main's composer. A click on main outside the sheet does nothing.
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
## Triage 2026-12-09, checked at 3660126c

Origin: #32629, "after this add another tasks to minimize the sidechat on click outide of its window". Created in f0a962017. Siblings: ULT-51.

Record: type none; no criteria and no plan; no open points.

Estimate: complexity 2, effort 2, uncertainty 3; one branch.
- One owner folder, `extensions/side-chat/`, and 3 files in it: `web.tsx`, `README.md` and `test/web/side-chat.test.ts`.
- The open point is which clicks must park the chat. One point needs the user, and this note corrects one false claim.

Claims tested:
- "A click on main outside the sheet does nothing": holds. Evidence: `grep -n -E 'pointer-events-none|pointer-events-auto|setFront\(null\)' extensions/side-chat/web.tsx` shows the depth view as `pointer-events-none` (line 224) with the sheet as `pointer-events-auto` (line 240), and `grep -rn 'addEventListener' extensions/side-chat/` finds it only in test files, so no click listener for clicks outside the sheet exists.
- "only the header button parks the side chat": false. Evidence: `setFront(null)` also runs at web.tsx:124 (`MainBlocked`, the "Back to main" button above the composer), at web.tsx:228 (the "show main" strip on a phone) and at web.tsx:480 (a click on the sidebar row of the chat that is in front).
- "`extensions/side-chat/web.tsx:310` calls `onPark` from the minimize button": holds. Evidence: `grep -n onPark extensions/side-chat/web.tsx` returns lines 260, 277, 283 and 310, and line 310 is `onClick={onPark}` in the header.
- "the README says minimize parks the chat, which stays open in the sidebar and as a chip above main's composer": holds. Evidence: `grep -n -iE 'park|minimi' extensions/side-chat/README.md` returns line 8 with that sentence.
- Title: the title and the description agree.

Paths checked: `extensions/side-chat/web.tsx`, `extensions/side-chat/README.md`, `extensions/side-chat/test/web/side-chat.test.ts`.

Context:
- Today: the depth view is a `pointer-events-none` layer over main (web.tsx:224). The sheet is a `pointer-events-auto` section (web.tsx:240), so main stays clickable under the dim and a click on it does not park the front side chat. Only buttons park it: the header minimize button (web.tsx:310), "Back to main" above the composer (web.tsx:124), the "show main" strip on a phone (web.tsx:228), and the sidebar row of the chat that is in front (web.tsx:480).
- The installed copy matches the checkout: `diff -q /opt/ultimate/extensions/side-chat/web.tsx extensions/side-chat/web.tsx` prints nothing, and the same command on `README.md` prints nothing.
- related: ULT-51, shares `extensions/side-chat/web.tsx`; its outcome is Discard in a changed side chat, not the park path.
- related: ULT-64.1, shares `extensions/side-chat/README.md`; its outcome is which conversations can message the user.
- Milestone: m-5 Side chat improvements; it fits, because ULT-47, ULT-51 and ULT-58 in it have the side chat subject.

Suggestions:
- type: `feature`, because the labels are `ui` and `feature` and the work adds a park path, while the task has no type.

Questions for the user:
- Which clicks must park the chat: a click anywhere in main, a click on main's own controls such as the composer or the sidebar, and does the rule apply on a phone where the sheet covers the width? The description says "a click outside its window", and the code shows that main stays interactive under the sheet, so the reach of the rule is not settled.

Not checked: the change itself, because triage writes no code. No test was run, because no behaviour claim needs a repro: the missing listener is the evidence for the absence claim.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed without implementation. ULT-95.2 replaces side chat, whose sheet floats over the main conversation, with threads in the right panel. The panel does not cover the source and has nothing to minimize, so a click outside its window has no meaning.
<!-- SECTION:FINAL_SUMMARY:END -->

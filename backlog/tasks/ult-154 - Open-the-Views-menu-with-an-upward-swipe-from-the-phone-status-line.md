---
id: ULT-154
title: Open the Views menu with an upward swipe from the phone status line
status: To refine
assignee: []
created_date: '2026-12-17T19:28:03Z'
updated_date: '2026-12-17T20:53:00Z'
labels:
  - ui
  - phone
dependencies: []
type: feature
ordinal: 185000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Let's create a task to add a new gesture. So we have the left and right scroll for the sidebar. We actually add the right um gesture for opening the side menu on the other surfaces, but I want I think I want the like gesture from the bottom up to open the um the views menu on mobile or on yeah on mobile so basically when you scroll up from let's say from the bottom part so the where you have the like the the bottom part where you have the status line All the chat menus and all that, when you scroll up there, open the views."

Problem. On a phone, the Views menu opens with a tap on the Views button at the bottom left, or with a rightward swipe on content that has no left drawer. The user wants a direct gesture from the bottom: a swipe up that starts on the bottom part of the phone UI, where the status line row is (the Views button, the composer's status, the phone status items and the More status button), opens the Views menu.

What this project has today. The sideways drawer gestures live in `web/src/app/swipe.ts`: a rightward swipe opens the sidebar, a leftward swipe opens the panel, and a released drag commits past 64 px or with a flick faster than 0.5 px/ms (after 12 px of travel). `useViewsSwipe` in `web/src/app/views.tsx` uses the same rules for a rightward swipe that opens Views on surfaces with no left drawer. The phone bottom row is `PhoneStatusLine` in `web/src/app/primitives.tsx` (marked `data-ui="status-line"`). The Views menu is a Radix dropdown that opens upwards (`side="top"`).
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
Refinement in progress, #285133. Normal path accepted by the user ("Continue") after I proposed it: an upward swipe that starts anywhere on the phone bottom row opens the Views menu after release, on every phone view including Agent. The menu does not follow the finger. The shared swipe thresholds apply rotated: 12 px to decide, mostly vertical upward, 64 px or a 0.5 px/ms flick to commit, a rest over 350 ms abandons, downward opens nothing. The existing exclusions (an open menu or popover, a text selection, inputs) apply, and taps on the row's buttons still open their own controls. Finding: the bottom row is `PhoneStatusLine` in `web/src/app/primitives.tsx` (`data-ui="status-line"`), the rightward Views swipe is `useViewsSwipe` in `web/src/app/views.tsx`, and both gestures can reuse the rules in `web/src/app/swipe.ts`. Related task: ULT-91 (Done) built the bottom row and the rightward Views swipe. Proposed milestone: m-6 "Conversation improvements", which holds ULT-91. No dependencies or dependents.

Refinement in progress, #285133. Refinement review findings resolved in the draft:
- Fixed (evidence gap 1): the Approach now keeps the upward gesture's decision in a plain function with touch data, so a fast test calls it directly; the hook only wires listeners. No DOM test dependency.
- Fixed (evidence gap 2): the threshold, direction and long-press cases live in fast tests only; the e2e tests keep one opening case per surface kind and one negative on the transcript.
- Fixed (evidence gap 3): criteria 2 and 3 name the new vertical entry point, so the fast tests fail before the change.
- Fixed (evidence gap 4): the outside-bottom-row start and the open menu/popover/drawer blocker are separate criteria.
- Fixed (evidence gap 5): criterion 1 names which e2e file holds the Agent case and which holds the Backlog case; the tap assertions sit in a separate e2e test that passes on the base revision, and a fast test asserts a touch with no movement does not open.
- Fixed (gap 2): an open drawer blocks the upward swipe, as it blocks the rightward Views swipe; added to criterion 5.
- Fixed (gap 3): a choice says any point of the bottom row starts the swipe; a non-goal says the task does not prevent the phone OS from taking a gesture at the screen's bottom edge.
- Fixed (too much): thresholds appear once, in the criteria; the Choices section no longer repeats them; the Approach drops mechanism details and the process reason; criterion 7 (existing gestures) is one line naming the two test files.
- No change (gap 1): the bottom row is a sibling of the surface content, which the Files list and Approach cover.
Documentation check: docs/extensions/surfaces.md holds the gesture statement in the Files list with criterion 8. No caring design document exists; the swipe.ts header comment is code and changes with the code. No document can be landed from this branch.

Refinement in progress, #285133. User change request (message 2802): most checks in the draft were end-to-end tests, against the policy that most checks are fast tests. Draft fix: criteria 1 to 6 now use fast tests at the gesture boundary with fake touch events (the Views gesture and the vertical rules), one end-to-end test in `test/e2e/swipe-web.test.ts` stays as the integration check for real touches and taps, and the existing fast tests of the sideways rules in `test/web/swipe.test.ts` stay unchanged as the regression check. Scope unchanged. The stale finding about e2e threshold repeats is resolved by removing the repeated e2e cases.
<!-- SECTION:NOTES:END -->

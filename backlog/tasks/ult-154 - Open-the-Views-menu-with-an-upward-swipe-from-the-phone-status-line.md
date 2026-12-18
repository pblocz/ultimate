---
id: ULT-154
title: Open the Views menu with an upward swipe from the phone status line
status: Done
assignee: []
created_date: '2026-12-17T19:28:03Z'
updated_date: '2026-12-17T21:35:06Z'
labels:
  - ui
  - phone
milestone: m-6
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 On a phone, an upward swipe that starts on the bottom row opens the Views menu, with a left drawer in the layout (Agent) and without one. Check: a fast test drives the Views gesture with fake touch events; an upward drag of 70 px from the bottom row requests opening, both with and without a left sidebar in the layout.
- [x] #2 An upward flick faster than 0.5 px/ms opens Views after 12 px of travel, and a short slow drag under 64 px does not. Check: fast tests call the vertical gesture rules; a 30 px upward drag faster than 0.5 px/ms requests opening, and a 40 px slow drag does not.
- [x] #3 A downward swipe, a mostly sideways movement, and a rest longer than 350 ms before moving do not open Views. Check: fast tests call the vertical gesture rules; a downward drag, a drag mostly sideways, and one whose finger rests longer than 350 ms each request no opening.
- [x] #4 An upward swipe that starts on content above the bottom row, or while a menu, popover or drawer is open, does not open Views. Check: fast tests drive the gesture with a touch that starts on a content element, and with each of an open menu, an open popover and an open drawer; each requests no opening.
- [x] #5 A touch on the bottom row that does not move opens nothing from the swipe gesture. Check: a fast test sends touchstart and touchend at one point on the bottom row; the gesture requests no opening.
- [x] #6 The sideways drawer rules and the rightward Views swipe keep their behavior. Check: the existing fast tests in `test/web/swipe.test.ts` pass unchanged, and a fast test of the Views gesture asserts that a rightward drag requests opening on a surface without a left sidebar, and not on Agent.
- [x] #7 Real touches on the phone bottom row work in the browser: an upward swipe opens Views, and taps on the row's buttons still open their controls. Check: one phone touch end-to-end test in `test/e2e/swipe-web.test.ts`: a real upward drag from the bottom row opens the Views menu on Agent, a tap on More status opens its popover, and a tap on Views opens the Views menu.
- [x] #8 `docs/extensions/surfaces.md` states that an upward swipe from the phone bottom row opens Views, and that it works on every phone surface, including one with a left drawer. Check: read the Switching section and find both statements.
- [x] #9 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

On a phone, the Views menu opens with a tap on the Views button at the left of the bottom status row, or with a rightward swipe on a surface without a left drawer. A user who holds the phone with a thumb near the bottom cannot open Views with a gesture from the bottom row, where the status line sits.

**Why:** "when you scroll up from let's say from the bottom part ... where you have the status line ... when you scroll up there, open the views." Success: an upward swipe that starts on the bottom row opens the Views menu on a phone.

### Outcome

An upward swipe that starts on the phone bottom row opens the Views menu on every phone view, including Agent.

### Approach

The phone bottom row is `PhoneStatusLine` in `web/src/app/primitives.tsx`, marked `data-ui="status-line"`. The drawer swipes and the rightward Views swipe share the rules in `web/src/app/swipe.ts`. Extend those rules to a vertical axis, and keep the upward gesture's decision in a plain function that takes the touch data and returns whether to open, so a fast test calls it directly. The hook in `web/src/app/views.tsx` only wires the touch listeners. The menu opens after release, as the rightward Views swipe does.

Fast tests drive the vertical rules and the Views gesture with fake touch events, with no browser. One phone touch end-to-end test in `test/e2e/swipe-web.test.ts` proves the real touch and tap path in Chromium, and the existing phone touch end-to-end tests run as a regression check. `docs/extensions/surfaces.md` names the gesture in its Switching section.

### Scope

**Size:** small change.

**Non-goals:**
- Do not make the Views menu follow the finger.
- Do not close Views with a downward swipe, or add a swipe inside the open menu.
- Do not change the rightward Views swipe, the drawer gestures or the desktop status line.
- Do not start the gesture on the surface content above the bottom row.
- Do not try to prevent the phone OS from taking a gesture at the screen's bottom edge.

**Files:**
- `web/src/app/`: the shared swipe rules, the Views gesture and, when needed, the phone status line.
- `docs/extensions/surfaces.md`: the Switching section.

### Decisions

1. An upward swipe from the phone bottom row opens the Views menu, on every phone view including Agent. [user]

### Choices I made

- Open the menu after release, not following the finger: the rightward Views swipe opens after release, and following the finger needs a drag-controlled dropdown.
- Any point of the bottom row starts the swipe, including its buttons and status items: the row is one target, and a tap on a button still opens its own control.
- Open nothing while a drawer is open: the rightward Views swipe already does this, so both Views swipes behave the same.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-17 in #285133 (Approve and request implementation). The user approved milestone m-6 "Conversation improvements".

Refinement review report (shown with the approved draft):
- User finding (message 2802), most checks were end-to-end tests: fixed. Criteria 1 to 6 are fast tests with fake touch events; one e2e test remains as the integration check in criterion 7.
- Evidence gap 1, no fast-test harness for the hook: fixed. The Approach keeps the decision in a plain function, and the fast test drives the gesture directly.
- Evidence gap 2, e2e repeated the fast threshold cases: fixed. The threshold, direction and long-press cases are in fast tests only.
- Evidence gap 3, the flick and short-drag fast test could pass before the change: fixed. Criteria 2 and 3 call the new vertical function.
- Evidence gap 4, two start conditions in one check: fixed. Criterion 4 checks the outside-row start and the open menu, popover or drawer blocker separately inside one fast test per condition.
- Evidence gap 5, ambiguous e2e file and fragile base check: fixed. Criterion 7 holds the only new e2e test, and the tap assertions are part of it; criterion 5 holds the fast no-movement check.
- Documentation gap: none. `docs/extensions/surfaces.md` is in the Files list with criterion 8; no other document states these gestures, and the header comment of `web/src/app/swipe.ts` is code.
- Gap 1, the bottom row is outside the surface content root: no change. The Approach and Files list cover the bottom row, and the implementer reads the code.
- Gap 2, open drawer not named: fixed. Criterion 4 and a choice cover it.
- Gap 3, start point and bottom-edge OS gesture: fixed. A choice says any point of the bottom row starts the swipe, and a non-goal covers the phone OS edge gesture.
- Too much, thresholds repeated in Approach, Choices and criteria: fixed. The thresholds appear once, in criteria 2 and 3.
- Too much, mechanism and process reasons in Approach: fixed. Removed.
- Too much, the old criterion 7 repeated non-goals: fixed. Criterion 6 is one line with the fast regression checks.

Documentation check: the gesture statement in `docs/extensions/surfaces.md` is in the Files list with criterion 8. No lasting design decision needs another document, and no document can land from this branch.

No alternative approaches were rejected; one way to build the gesture made sense with the shared swipe rules.

Implementation at 6b7291bd5 on ultimate/2d418b-286107.

Changes: web/src/app/swipe.ts adds decideUp, ViewsPlace, TouchPoint, viewsStart, along and opensViews (the vertical rules and the shared Views gesture decision). web/src/app/views.tsx maps touch events and DOM checks into opensViews and exports useViewsSwipe for the fast test. docs/extensions/surfaces.md states the upward gesture in Switching. test/web/views-swipe.test.ts is the fast suite; test/e2e/swipe-web.test.ts adds the phone touch test.

Acceptance criteria:
1. test/web/views-swipe.test.ts: 'opens Views on an upward drag from the bottom row, with and without a left drawer' and 'opens Views with fake touches on the bottom row, with and without a left drawer' (70 px upward drag from the bottom row, with and without a left drawer). Pass at 6b7291bd5.
2. 'opens Views on a fast upward flick past the decide distance, not on a short slow drag' (30 px in 40 ms opens; 40 px in 200 ms does not) and 'decides an upward swipe after the decide distance, only on a mostly vertical upward move'. Pass.
3. 'opens nothing on a downward drag, a mostly sideways drag, or a long rest before moving' and 'abandons a vertical swipe that rests longer than the long press'. Pass.
4. 'opens nothing from the content above the bottom row, or with an open menu, popover or drawer' and 'opens nothing from content above the bottom row or with an open menu, popover or drawer' (content start; popper for an open menu and an open popover; open left and right drawers). Pass.
5. 'opens nothing when a touch on the bottom row does not move' (pure and hook: touchstart and touchend at one point). Pass.
6. test/web/swipe.test.ts 6 tests pass unchanged; 'keeps the rightward Views swipe off Agent and on content with no left drawer' and 'keeps the rightward swipe for content with no left drawer' pass.
7. pnpm test:e2e test/e2e/swipe-web.test.ts: 2 tests pass, including 'opens Views with an upward swipe from the phone bottom row and keeps taps on the row' (upward drag from the bottom row on Agent opens the Views menu; a tap on More status opens its popover; a tap on Views opens the Views menu).
8. docs/extensions/surfaces.md Switching states: "An upward swipe from the phone bottom row opens **Views** on every phone surface, including one with a left drawer."
9. Review pending.

Checks: pnpm exec vp check web/src/app/swipe.ts web/src/app/views.tsx (pass); pnpm exec vp check --no-fmt test/web/views-swipe.test.ts test/e2e/swipe-web.test.ts (pass); pnpm test --run test/web/views-swipe.test.ts test/web/swipe.test.ts test/web/views.test.ts test/web/views-mark.test.ts (25 tests pass); pnpm test:e2e test/e2e/swipe-web.test.ts (2 tests pass).

Mutation: changed ranges of 580a145a2..6b7291bd5 with test/web/views-swipe.test.ts: 140 killed, 0 survived, 0 no coverage, 1 ignored static mutant (web/src/app/swipe.ts:108 ArrowFunction, ignoreStatic) covered by the opensViews tests 'opens Views on an upward drag from the bottom row, with and without a left drawer' and 'keeps the rightward Views swipe off Agent and on content with no left drawer'.

Drift: none from the approved plan. useViewsSwipe is exported from web/src/app/views.tsx so the fast test can drive it with fake touch events.

Tip 69cb50ff1 adds the two comment fixes after review; the implementation evidence for 6b7291bd5 stands. Mutation on the changed ranges of 580a145a2..69cb50ff1 with test/web/views-swipe.test.ts: 140 killed, 0 survived, 0 no coverage, 1 ignored static mutant (web/src/app/swipe.ts:108 ArrowFunction, ignoreStatic). Checks at 69cb50ff1: pnpm exec vp check web/src/app/swipe.ts web/src/app/views.tsx pass; pnpm test --run test/web/views-swipe.test.ts test/web/swipe.test.ts test/web/views.test.ts 24 tests pass.

Review, #286599, range 580a145a..6b7291bd5: APPROVED
- [P3] Failing-run evidence is a missing-export TypeError, test/web/views-swipe.test.ts: no change: the new exports did not exist on the base, and the mutation run shows the assertions can fail.
- [P3] No base-revision run of the refactored rightward Views swipe in the hook, web/src/app/views.tsx:26-69: no change: useViewsSwipe was not exported on the base.
- [P3] Open menu and open popover cases use the same assertion, test/web/views-swipe.test.ts: kept: criterion 4 names both cases and Radix uses one popper wrapper for both.
- [P3] Stale comments on Views and speed, web/src/app/views.tsx:129 and web/src/app/swipe.ts:43: fixed in 69cb50ff1.
- [P3] points is not capped at 8 samples, web/src/app/views.tsx:54: no change: the array is cleared when the touch ends.
Decisions: none

Review follow-up, #286599, range 6b7291bd5..69cb50ff1: APPROVED
- Finding 4 fixed in 69cb50ff1; findings 1, 2, 3 and 5 have no change. Whole reviewed range: 580a145a2770fa62747d0ca90b33aef3acac06b4..69cb50ff1.
Blocking findings: none. New findings: none.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T21:30:04Z

---

Landing audit #286727 checked 69cb50f: passed.
- Criterion 1: met. Commit 6b7291bd5 records that test/web/views-swipe.test.ts 'opens Views on an upward drag from the bottom row, with and without a left drawer' and 'opens Views with fake touches on the bottom row, with and without a left drawer' pass, with a 70 px upward drag and with and without a left drawer. The test file holds these tests.
- Criterion 2: met. Commit 6b7291bd5 records that 'opens Views on a fast upward flick past the decide distance, not on a short slow drag' passes: a 30 px flick in 40 ms requests opening and a 40 px slow drag does not.
- Criterion 3: met. Commit 6b7291bd5 records that the tests for a downward drag, a mostly sideways drag and a rest longer than 350 ms pass, and 'abandons a vertical swipe that rests longer than the long press' passes.
- Criterion 4: met. Commit 6b7291bd5 records that 'opens nothing from the content above the bottom row, or with an open menu, popover or drawer' and the hook test of the same name pass.
- Criterion 5: met. Commit 6b7291bd5 records that 'opens nothing when a touch on the bottom row does not move' passes, for the plain function and for the hook with touchstart and touchend at one point.
- Criterion 6: met. Commit 6b7291bd5 records that test/web/swipe.test.ts passes unchanged and that the rightward Views swipe tests pass for content with no left drawer and not for Agent.
- Criterion 7: met. Commit 6b7291bd5 records that `pnpm test:e2e test/e2e/swipe-web.test.ts` passes its 2 tests. The new test drags upward from the phone bottom row to open the Views menu on Agent, then taps More status for its popover and Views for the Views menu.
- Criterion 8: met. The diff adds this line to the Switching section of docs/extensions/surfaces.md: 'An upward swipe from the phone bottom row opens **Views** on every phone surface, including one with a left drawer.'
- Criterion 9: met. The notes hold 'Review, #286599, range 580a145a..6b7291bd5: APPROVED' and 'Review follow-up, #286599, range 6b7291bd5..69cb50ff1: APPROVED'. The ranges end at the submitted tip 69cb50ff1. No P0 to P2 finding exists; the P3 finding that changed code is 'fixed in 69cb50ff1', a commit in the target to tip range.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 5e834c081840217b1e0012e2ebb17e05f0edadc1 on ulti-agent-main (#24069), 3 commits.

The branch adds an upward swipe from the phone bottom row that opens the Views menu, with the vertical swipe rules in web/src/app/swipe.ts and the touch wiring in web/src/app/views.tsx. Fast tests cover the thresholds, the direction and rest cases, the start and blocker exclusions, the no-movement touch and the unchanged rightward Views swipe. One end-to-end test proves the real touch and the taps on the row in Chromium. docs/extensions/surfaces.md states the gesture on every phone surface. The review covers the tip 69cb50ff1 and has no blocking finding. The landing and the push have not happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->

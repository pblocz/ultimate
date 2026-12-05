---
id: ULT-1
title: Open the chats and the panel with a sideways swipe on a phone
status: Done
assignee: []
created_date: '2026-12-05T18:37:08Z'
updated_date: '2026-12-05T18:37:08Z'
labels:
  - ui
  - phone
dependencies: []
priority: high
type: feature
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: I want to add a gesture to open the side drawers easier. On a phone the chats sidebar and the right panel open only from the header buttons. The drawers already close with a swipe, so they should open with one too. The user rejected an edge zone: the swipe starts anywhere on the conversation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A rightward swipe anywhere on the conversation opens the chats drawer and follows the finger
- [x] #2 A leftward swipe anywhere opens the right panel and follows the finger
- [x] #3 A vertical scroll never opens a drawer
- [x] #4 A swipe that starts in the composer, an input, a sideways scroller, a live selection or an open popover does not move a drawer
- [x] #5 A release under 64 px springs back
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decision: swipe from anywhere, not an edge zone; the user rejected the edge. Risk named at the time: iOS back swipe in a Safari tab and Android system gestures.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A sideways swipe anywhere on the conversation opens the chats (rightwards) and the right panel (leftwards), and follows the finger; the existing drag closes them. The rules live in web/src/app/swipe.ts: DECIDE 12 px, twice as sideways as vertical, COMMIT 64 px, FLICK 0.5 px/ms, LONG_PRESS 350 ms, plus blocked() for inputs, the composer, sideways scrollers, a live selection and open popovers. Verified: pnpm check, test/web (322), test/e2e/swipe-web.test.ts 3/3, test/e2e/ordinary-web.test.ts. Not verified: accidental opens during a fast scroll and Android gesture navigation, which are ULT-2. Landed in ulti-agent-main as e51bbba9.
<!-- SECTION:FINAL_SUMMARY:END -->

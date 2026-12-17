---
id: ULT-154
title: Open the Views menu with an upward swipe from the phone status line
status: To refine
assignee: []
created_date: '2026-12-17T19:28:03Z'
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

---
id: ULT-2
title: Check the drawer swipe on a real phone
status: To Do
assignee: []
created_date: '2026-12-05T18:37:22Z'
updated_date: '2026-12-05T18:52:17Z'
labels:
  - phone
dependencies: []
priority: high
type: task
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The swipe landed and works in the running app, but three behaviours were never exercised on a device. A fast vertical scroll with a sideways tilt could open a drawer. Android gesture navigation uses both edges. A Safari tab uses the left edge to go back in history. The numbers that decide these are in web/src/app/swipe.ts.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A fast vertical scroll of a long conversation opens no drawer
- [ ] #2 On Android the swipe works and the system back gesture still works at both edges
- [ ] #3 In a Safari tab the left-edge swipe still goes back, and a swipe from the middle opens the chats
- [ ] #4 A failed check changes the numbers in web/src/app/swipe.ts and the change is named in ULT-1
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Removed: the user did not ask for this task. The untested phone cases it described stay recorded in ULT-1's final summary. Archived so it leaves the board while the reason stays.
<!-- SECTION:NOTES:END -->

---
id: ULT-37
title: Start a go-back before the message you pick, not after it
status: To refine
assignee: []
created_date: '2026-12-06T14:13:55Z'
updated_date: '2026-12-06T16:29:36Z'
labels:
  - ui
  - lineage
dependencies: []
priority: medium
type: feature
ordinal: 45000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I want to add a task to modify or properly implement the go back to here feature. At the moment when you click it goes to the point after the message, which is not really useful, as if you make a mistake when types it will always be there. On pi you can actually go back to any point, even mid turn agent messages."

## Today

The hover action on a message passes that message's entry ID as the point to go back to. The context is cut at that entry, so the message stays and everything after it leaves the context. `views()` in `extensions/lineage/rewind.ts` sends the entries whose ID is above the point to the set-aside path. A prompt typed by mistake therefore stays, and only the turn after it is set aside.

The action is a message action (`extensions/lineage/web.tsx`, `messageActions: [GoBackAction]`), so it sits only on a rendered message.

## The two options

1. A go-back starts before the selected message. The message that carries the button is also set aside, so a mistaken prompt leaves the context.
2. A go-back starts at any point. The user picks any entry, including an assistant message in the middle of a turn, and the context ends there. This is what pi does.

Option 1 keeps the action where it is today. Option 2 needs a control that is not attached to message text, because a point in the middle of a turn is not always a rendered message. One design can carry both: the default point is before the message, and another point is available from a divider or a gutter.

## Open question

Which option, and when both, how the user picks a point that is not a message.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

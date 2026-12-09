---
id: ULT-78
title: Pin a conversation to the top of the sidebar
status: To refine
assignee: []
created_date: '2026-12-09T21:09:38Z'
updated_date: '2026-12-09T21:11:00Z'
labels:
  - ui
  - sidebar
milestone: m-6
dependencies: []
priority: medium
type: feature
ordinal: 93000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "let's create a task for pinning a conversation in the sidebar. The reason for that is that right now conversations are all at the bottom and they can just get lost. Conversations are supposed to be more of a temporary thing, but if it's kind of a longer conversation when we are when I'm discussing an idea, I might want to pin it to the top to kind of be As a kind of proxy standing conversation for a bit, so I can then finish the conversation and unpin it."

A pinned chat stays at the top of the sidebar list, above the chats sorted by latest activity, until the user unpins it.

Today the ordinary chat list is the last section of the sidebar (`extensions/sidebar/ordinary.tsx`). It sorts the chats by their latest input or answer, shows up to 5 recent chats unfolded, and folds the older ones under a **Conversations** header. Nothing holds a chat in place, so a chat that the user returns to moves down as other chats get activity.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

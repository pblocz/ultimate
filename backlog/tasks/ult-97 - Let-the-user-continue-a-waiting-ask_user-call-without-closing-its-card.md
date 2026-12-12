---
id: ULT-97
title: Let the user continue a waiting ask_user call without closing its card
status: To refine
assignee: []
created_date: '2026-12-12T02:27:03Z'
labels: []
milestone: m-4
dependencies: []
ordinal: 121000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the ULT-66 refinement (#107681). Today a waiting `ask_user` call ends only on the answer, the dismissal, the timeout or Stop. A user who wants to give the agent another instruction, and keep the question for later, must dismiss the card or stop the turn, and Stop ends the whole turn.

The user's words, choosing this follow-up: "maybe we could even have an action to unblock a card if needed", and "Keep ULT-66 to the flag and file the card action separately".

What it does: a control on an open card releases the call that waits on it, so its turn continues as if no answer came. The card stays open and answerable; a later answer arrives as an input, as it does for a card whose call is gone. A release that meets an answer in the same commit must be settled once, so the call reads one outcome and the card is not left open after an answer.

The existing fallback already covers a card whose call ended (`extensions/messages/parked.ts`, `send.ts`); this task adds the user's way to end the wait on purpose, and the control that offers it.

Related: ULT-66 added `ask_user { wait: false }`, so a caller can ask without waiting in the first place; it owns the call's own choice, not the user's.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

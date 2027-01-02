---
id: ULT-220
title: Show the permission request card in the asking conversation's transcript
status: To refine
assignee: []
created_date: '2027-01-02T11:44:23Z'
labels:
  - ui
milestone: m-9
dependencies: []
ordinal: 273000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asked (conversation #413002):

"Hey, shouldnt the clinpermission not show the cards in the chat? It only shows on the inbox"

The problem, checked in conversation #413002:
- `request_permission` (`extensions/cli-permissions/request-permission.ts`) posts its card as a message to the user through `messages.park`, the same path as `ask_user`.
- The Inbox lists every message that waits on the user, from the message log. It shows the permission card and its answer card.
- In the transcript of the asking conversation, a tool call draws with the renderer that `tools` of a web extension registers for its tool name. `extensions/messages/web.tsx` registers `agent_message`, `ask_user`, `report_user` and `branch` only. No renderer exists for `request_permission`. So the chat shows the generic tool card and not the card.
- `MessageCall` (`extensions/messages/cards.tsx`) reads the bubble text from the call's `text` argument. `request_permission` has no `text` argument. Its card text is the message's `text` on the message log.

The user approved the fix on the card at message 4092: "Capture this fix as a ledger task and implement it?: Yes".
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

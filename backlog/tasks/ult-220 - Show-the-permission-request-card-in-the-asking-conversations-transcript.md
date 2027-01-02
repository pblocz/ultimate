---
id: ULT-220
title: Show the permission request card in the asking conversation's transcript
status: To implement
assignee: []
created_date: '2027-01-02T11:44:23Z'
updated_date: '2027-01-02T11:44:55Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `tools.request_permission` in `extensions/messages/web.tsx` is registered with the same `MessageCall` renderer as `ask_user`. Check: a fast test reads the default export of `extensions/messages/web.tsx` and asserts that `tools.request_permission === tools.ask_user`.
- [ ] #2 A `request_permission` call of the shown conversation renders the message card of its message, not the generic tool card: the card text from the message on the log, the message id, and `awaiting your reply` while the message waits. Check: a fast render test of `tools.request_permission` with args `{ command, patterns, reason }` and a delivered message on the board that matches the call id and holds the card text: the markup holds the message text, the message id and `awaiting your reply`, and it holds not the core content.
- [ ] #3 The bubble text comes from the message on the log when the call has no `text` argument; a running call whose message is not on the log yet shows the pending line. Check: the render test of criterion 2 holds the text of the message record with no `text` in the args; a second render with `status: 'running'` and no message on the log holds `Writing you a message…`.
- [ ] #4 After the user answers, the card stays with the answer under it, as an `ask_user` card does. Check: a fast render test of `tools.request_permission` with the message `answered` and the user's reply on the log: the markup holds the reply text under the message card.
- [ ] #5 A failed call that posted no message still shows the generic tool card with its error. Check: a fast render test of `tools.request_permission` with `status: 'error'` and no message on the log: the markup holds the core content.
- [ ] #6 The existing message cards do not change. Check: the existing tests in `extensions/messages/test/web/` pass without edits.
- [ ] #7 The documentation gives the new behavior. Check: `extensions/messages/README.md` names `request_permission` among the calls that render as an outgoing message card in the UI section, and `extensions/cli-permissions/README.md` says in "Permission request" that the card shows in the asking conversation's transcript and in the Inbox.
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

The permission request card of `request_permission` shows in the Inbox only. In the chat of the asking conversation, the call draws with the generic tool card. The user expects the card in the chat, as the `ask_user` question card shows there.

**Why:** the user asked in conversation #413002: "Hey, shouldnt the clinpermission not show the cards in the chat? It only shows on the inbox". Success: when an agent calls `request_permission` in a conversation, the user sees the card and its options in that conversation's transcript and can answer it there. The Inbox stays as it is.

### Outcome

A `request_permission` call renders in the asking conversation's transcript as the message card of its message: its text, the answer card under it, its open state, and the user's answer after the answer. The Inbox is unchanged.

### Approach

- `extensions/messages/web.tsx`: add `request_permission: MessageCall` to the `tools` map. `messages` already renders the `branch` tool card of another extension, and this tool posts its message through `messages.park`, so the card belongs to `messages`.
- `extensions/messages/cards.tsx`: `MessageCall` takes the bubble text from the call's `text` argument. Use the message's `text` from the log when the message exists, else the call's `text` argument, else nothing (the pending line shows while the call runs). The card text then shows for `request_permission`, whose call has no `text` argument. `ask_user`, `report_user` and `agent_message` keep their behavior: their message text equals their `text` argument.
- `extensions/messages/README.md`: name `request_permission` in the card bullet of the UI section.
- `extensions/cli-permissions/README.md`: add a sentence in "Permission request": the card shows in the asking conversation's transcript, as the `ask_user` card does, and in the Inbox.

### Scope

**Size:** one branch, one module (`messages`), and a README sentence in `cli-permissions`.

**Non-goals:**
- Do not change `messages.park`, the permission card's text, its questions or its answers.
- Do not change the Inbox, the questions answer card or the server code of `cli-permissions`.
- Do not add a renderer of its own for the permission card.

**Files:**
- `extensions/messages/`: `web.tsx`, `cards.tsx`, `README.md`, and the new web test under `test/web/`.
- `extensions/cli-permissions/README.md`.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user in conversation #413002, on the card at message 4092: "Capture this fix as a ledger task and implement it?: Yes". The card named the fix: register `request_permission` with the same `MessageCall` renderer, and let the card use the message text from the log because the call has no `text` argument. No separate refinement branch ran, at the user's instruction to capture the task and implement it.
<!-- SECTION:NOTES:END -->

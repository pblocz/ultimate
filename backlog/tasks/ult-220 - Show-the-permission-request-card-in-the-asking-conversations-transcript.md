---
id: ULT-220
title: Show the permission request card in the asking conversation's transcript
status: Done
assignee: []
created_date: '2027-01-02T11:44:23Z'
updated_date: '2027-01-02T11:54:56Z'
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
- [x] #1 `tools.request_permission` in `extensions/messages/web.tsx` is registered with the same `MessageCall` renderer as `ask_user`. Check: a fast test reads the default export of `extensions/messages/web.tsx` and asserts that `tools.request_permission === tools.ask_user`.
- [x] #2 A `request_permission` call of the shown conversation renders the message card of its message, not the generic tool card: the card text from the message on the log, the message id, and `awaiting your reply` while the message waits. Check: a fast render test of `tools.request_permission` with args `{ command, patterns, reason }` and a delivered message on the board that matches the call id and holds the card text: the markup holds the message text, the message id and `awaiting your reply`, and it holds not the core content.
- [x] #3 The bubble text comes from the message on the log when the call has no `text` argument; a running call whose message is not on the log yet shows the pending line. Check: the render test of criterion 2 holds the text of the message record with no `text` in the args; a second render with `status: 'running'` and no message on the log holds `Writing you a message…`.
- [x] #4 After the user answers, the card stays with the answer under it, as an `ask_user` card does. Check: a fast render test of `tools.request_permission` with the message `answered` and the user's reply on the log: the markup holds the reply text under the message card.
- [x] #5 A failed call that posted no message still shows the generic tool card with its error. Check: a fast render test of `tools.request_permission` with `status: 'error'` and no message on the log: the markup holds the core content.
- [x] #6 The existing message cards do not change. Check: the existing tests in `extensions/messages/test/web/` pass without edits.
- [x] #7 The documentation gives the new behavior. Check: `extensions/messages/README.md` names `request_permission` among the calls that render as an outgoing message card in the UI section, and `extensions/cli-permissions/README.md` says in "Permission request" that the card shows in the asking conversation's transcript and in the Inbox.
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

Evidence (commit cade31a19):
- Criterion 1: extensions/messages/test/web/permission-call.test.ts "registers request_permission with the same MessageCall renderer as ask_user" reads the default export of extensions/messages/web.tsx and asserts tools.request_permission === tools.ask_user. Failed on d94c53e06 (5 failed, tools.request_permission is undefined); passed after the change.
- Criterion 2: same test file "renders a request_permission call as the message card of its message, with the text from the log" renders tools.request_permission with args { command, patterns, reason } and a delivered message with call call-perm on the board: markup holds the card text from the message, data-message-outgoing="12", "awaiting your reply", and not the core content. Passed.
- Criterion 3: the criterion 2 test holds the message text with no text in args; "shows the pending line while a running request_permission call has no message on the log yet" renders status running with an empty log and holds "Writing you a message…". Passed.
- Criterion 4: "keeps the card with the user answer under it after the user answers" renders an answered message and the user reply (id 13, text "Allow once"): markup holds the card text, data-compact-answer="13", and the reply text after the card text. Passed.
- Criterion 5: "keeps the generic tool card with its error for a failed call that posted no message" renders status error with an empty log and holds the core content (data-unknown-call="call-perm"). Passed.
- Criterion 6: pnpm test extensions/messages/test/web passed: 9 files, 54 tests, with no edit to existing test files.
- Criterion 7: extensions/messages/README.md names request_permission among the calls that render as an outgoing card in the UI Cards bullet; extensions/cli-permissions/README.md "Permission request" says the card shows in the asking conversation's transcript, as the ask_user card does, and in the Inbox.
Commands: pnpm exec vp check --no-fmt extensions/messages/web.tsx extensions/messages/cards.tsx extensions/messages/test/web/permission-call.test.ts passed. Mutation: pnpm test:mutation --mutate extensions/messages/cards.tsx:434-434,extensions/messages/web.tsx:243-243 with the five web test files: 4 mutants in cards.tsx, all Killed; web.tsx line 243 produced no mutants.
Files: within the Files list. Divergence: None.

Review, #415746, range d94c53e06a7fd6d7d6e060b83355dcf914b2faaa..cade31a190d633bbadf2bf42db044c77a1a83cc7: APPROVED
- No blocking or non-blocking findings. Reviewer noted the criterion 6 result comes from the recorded run and did not rerun it; no test covers a case where the `text` argument and the log message differ, and the four mutants on the changed line were killed.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2027-01-02T11:48:36Z

---

Landing audit #415818 checked cade31a: passed.
- Criterion 1: met. Commit cade31a19 adds request_permission: MessageCall to the tools map of extensions/messages/web.tsx. The test 'registers request_permission with the same MessageCall renderer as ask_user' asserts tools.request_permission === tools.ask_user, and the commit message records 5 failed before the change and 5 passed after it.
- Criterion 2: met. The test 'renders a request_permission call as the message card of its message, with the text from the log' renders the call with { command, patterns, reason } and a delivered message that holds the card text. It asserts the card text, data-message-outgoing="12", 'awaiting your reply', and no data-unknown-call. The commit message records that it passed.
- Criterion 3: met. The test of criterion 2 holds the text of the message record and the call args have no text field. The test 'shows the pending line while a running request_permission call has no message on the log yet' asserts 'Writing you a message…' for status running with an empty log. The commit message records that it passed.
- Criterion 4: met. The test 'keeps the card with the user answer under it after the user answers' renders an answered message and a user reply with id 13. It asserts the card text, the reply text after the card text, and data-compact-answer="13". The commit message records that it passed.
- Criterion 5: met. The test 'keeps the generic tool card with its error for a failed call that posted no message' renders status error with an empty log and asserts data-unknown-call="call-perm" and the core content. The commit message records that it passed.
- Criterion 6: met. The commit message records pnpm test extensions/messages/test/web with 9 files and 54 tests passed. The diff ulti-agent-main...cade31a19 changes no existing test file.
- Criterion 7: met. extensions/messages/README.md names request_permission among the calls that render as an outgoing card in the Cards bullet, and extensions/cli-permissions/README.md says in Permission request that the card shows in the asking conversation's transcript, as the ask_user card does, and in the Inbox.
- Criterion 8 (not in the task): met. Review #415746 covers range d94c53e06..cade31a19, which ends at the submitted tip, and it records APPROVED with no P0 to P2 findings. The task lists no review criterion, so this criterion is added.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 59b8fb6e6303aaad664b35ec505dcb93feb4c1e9 on ulti-agent-main (#24069), 2 commits.

The branch registers request_permission with the same MessageCall renderer as ask_user and takes the card text from the message on the log when the call has no text argument. A new fast test file extensions/messages/test/web/permission-call.test.ts proves criteria 1 to 5. The existing messages web tests passed without edits, and both README files document the new behavior. The code review #415746 approved the submitted tip with no findings. The landing and its full checks have not run yet.
<!-- SECTION:FINAL_SUMMARY:END -->

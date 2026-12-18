---
id: ULT-162
title: Allow the Thread mode with a parked question
status: Done
assignee: []
created_date: '2026-12-18T12:50:07Z'
updated_date: '2026-12-18T14:47:42Z'
labels: []
milestone: m-6
dependencies: []
ordinal: 196000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I got this while I was trying to start a thread and a card was parked, but I noticed that even after replying the message didn't clear and it was there in both the thread and the normal reply. So I think one, we should be allowed to start a thread even if a card is parked... if we start a thread and there is a parked card we just either consider it closed or even thread from before the parked card... but the other thing is the bug of why that message is not clearing, even after changing to the normal reply, I could not send a steering message, for example."

Decision (user): when the conversation has no finished answer and a question card is parked, the Thread mode forks at the newest complete message entry before the parked card (a message entry whose tool calls all have results). The thread carries the history up to that message, the draft becomes its first input, and the card in the source stays open and unchanged.

Findings (18 December 2026, on #296700):
- Thread mode without a selected message calls StartAction without `at`. `lastAnswer` in `extensions/threads/server.ts` looks for a finished submission and throws `This conversation has no finished turn to fork yet` when the run is parked on an ask_user card and has never finished a turn. Starting a thread from a message's thread icon works because it names the message (`at`).

Scope (narrowed by the user, card 2973 in #301617): the Thread fork behavior only. `extensions/threads/` and its tests. ULT-163 ("A failed composer send leaves its error in the draft in every mode") owns the composer draft error and clearing the error across modes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 While a question card is parked in a conversation whose run has no finished answer, a Thread mode send starts a thread forked at the newest complete message entry before the card, with the draft as the thread's first input, and the source transcript is unchanged. Check: one fast test over the extension harness in `extensions/threads/test/threads.test.ts` parks a real `ask_user` card after a complete assistant message that called a tool with its result; it sends a thread and asserts the thread's recorded fork origin is the tool result that closes the complete message, the draft is the thread's first input, the source's entry ids and count are unchanged, and the parked tool call is still the last entry. The test fails before the change with `no finished turn`.
- [x] #2 A conversation with a finished answer still forks at the newest finished answer, even when a complete message follows it before a parked card. Check: one fast regression test over the harness with a finished answer, a later complete message and a parked `ask_user` card asserts the fork origin is the finished answer; it passes before and after the change.
- [x] #3 A conversation with no complete message still refuses the Thread mode send with `This conversation has no finished turn to fork yet`. Check: the existing fast test over the harness with a source that has no message entry asserts the refusal; it passes before and after the change.
- [x] #4 The threads documentation and comments state the fallback. Without `at`, the action forks at the newest finished answer, or at the newest complete message entry when there is no finished answer; while a card is parked that entry is the message before the card, and the card stays open. Check: read the Action, composer-mode and Tests sections of `extensions/threads/README.md`, the `StartAction` comment in `extensions/threads/refs.ts` and the `useThreadMode` comment in `extensions/threads/web.tsx`; each states the rule.
- [x] #5 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

While a question card is parked, the Thread mode of a conversation's composer refuses to start a thread when the conversation has no finished answer. With no message chosen, Thread mode calls the start action without `at`, and the action looks for the newest finished answer. A conversation whose run has not finished has none, so the send fails with `This conversation has no finished turn to fork yet`. Starting a thread from a message's thread icon works because it names the message (`at`).

**Why:** the user tried to start a thread while a card was parked. Success: with a card parked and no finished answer, Thread mode starts a thread before the card, posts the draft as the thread's first input, and leaves the card in the source open and unchanged.

### Outcome

With a question card parked and no finished answer, Thread mode starts a thread at the newest complete message entry before the card, posts the draft as the thread's first input, and leaves the card in the source open and unchanged.

### Approach

Thread mode is provided by `extensions/threads/web.tsx` and calls `StartAction` without `at`. The action in `extensions/threads/server.ts` keeps using the newest finished answer when one exists. When the source has no finished answer, it forks at the newest complete message entry in the source and at the entry that closes it, with the existing `closingEntry` step for messages that called tools. A message entry is complete when it is a message of the source (the kinds `StartAction` already accepts) and every tool call it makes has a tool result after it. A message entry with a pending tool call, such as the parked question, is skipped and the search continues to the earlier message. While a card is parked, the newest complete message is the last message before the card. The thread inherits the history up to that message and its closing tool results, as it does for a message chosen with the thread icon. The source card and the source transcript are not changed. If the source has no complete message, the action keeps its current refusal.

### Scope

**Size:** small change, one module.

**Non-goals:**
- Do not change the composer's draft error, its mode selection after a failed send, or clearing its error: ULT-163 owns the composer error across all modes.
- Do not change or close the parked question card in the source, and do not add a note to the source.
- Do not make the thread icon on the parked question's own message start a thread: its tool call has no result yet.
- Do not change how a send while a run is parked is delivered: a Normal send queues in `pi.inbox` as a steer and the run reads it after the card is answered.
- Do not change how the composer sends on a touch keyboard: Enter inserts a new line and the send button sends.

**Files:**
- `extensions/threads/`: the fallback fork point in the start action, the updated README and code comments, and tests.

**Related tasks:**
- ULT-163 A failed composer send leaves its error in the draft in every mode: owns the composer draft error and clearing it across every mode, which the user's card 2973 in #301617 removed from this task. No order requirement.

**Milestone:** m-6 Conversation improvements.

### Decisions

1. When the conversation has no finished answer and a card is parked, the Thread mode forks at the newest complete message entry before the parked card (a message entry whose tool calls all have results), and the thread carries the history up to it. [user] (card 2958; rejected: the last user input, because the thread would inherit none of the run's work.)
2. The card in the source stays open and unchanged. [user]
3. The draft becomes the thread's first input. [user]

### Choices I made

- The fallback applies to any conversation with no finished answer. While a card is parked, the newest complete message is the last message before the card.
- A message entry counts as complete when every tool call it makes has a tool result after it; the fork origin is the entry that closes it, as for a message chosen with the thread icon.
- A conversation with a finished answer keeps forking at the newest finished answer; the fallback applies only where there is no finished answer.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #301331. Fork point (user, card 2958): when a conversation has no finished answer and a question card is parked, Thread mode forks at the newest complete message entry before the parked card (a message entry whose tool calls all have results). Recorded as: the previous draft said "before the current run", which in #296700 left no message entry, because a reset precedes the run's input. In #296700 the newest complete message before the parked card is the assistant's last step, the ULT-160 notes edit (entry 301450, closed by tool result 301454). The thread carries the history up to that step, the draft becomes its first input, and the card in the source stays open and unchanged. Rejected: the last user input ("Start work on ledger task ULT-160.", entry 296728), because the thread would inherit none of the run's work.

Refinement in progress, #301331. User answer (card 2967): not sure what happened when trying to send a steering message in Normal after the failed Thread send; the question was unanswered. Code check: a Normal Send is enabled with text and the server accepts a Normal send while a card is parked as a queued steer. Result: the task keeps a fast guard test for the Normal send path, does not change steer delivery while parked or the touch keyboard's Enter key, and does not claim to fix an unknown block.

Refinement in progress, #301331. Refinement review findings and results (one independent review by refinement-review on Draft 1):
- Evidence gap, the user: the Normal-send criterion was only a guard and did not explain the steering symptom. Result: the user answered "I am not sure" on card 2967; the task keeps the guard (criterion 5) and states that it does not change steer delivery while parked or claim to fix an unknown block.
- Evidence gap, minor: criteria built the parked card by hand. Result: criterion 1 parks a real ask_user card with the harness's faux tool call, and criterion 2 uses a parked ask_user card too.
- Evidence gap, minor: the error-clearing test covered only the mode-switch click and the test's localStorage stub returned null, so a failed send would clear the draft text. Result: criterion 4 covers the mode switch and Tab and asserts the draft text stays through the failure.
- Documentation gap, the user: web/src/sdk/types.ts says "On failure the draft, the mode and the error stay". Result: web/src/sdk/types.ts is in Files; criterion 7 reads its ComposerMode comment with docs/extensions/renderers.md.
- Documentation gap, minor: the threads README, refs.ts and web.tsx comments describe the old fork rule. Result: criterion 6 reads the README's Action, composer-mode and Tests sections and the StartAction and useThreadMode comments.
- Gaps, minor: the fallback applies to any conversation with no finished answer, not only a parked card. Result: the Approach, Choices and criterion 6 state the general rule; while a card is parked, the newest complete message is the message before the card.
- Gaps, answered: a thread forked at a user input has no work history. Result: this follows from the user's choice on card 2958; no change.
- Gaps, minor: the source-unchanged criterion could pass before the change without a thread starting. Result: the source-unchanged checks are in criterion 1 with the thread start; the separate criterion is removed.
- Too much: criteria 1 to 4 start the harness once each. Result: no change. extensionHarness opens the durable runtime and extension manager without a Vite server or web bundle, so it is not the one full server start per suite that docs/testing.md limits; the existing threads.test.ts opens a fixture per test and the new tests follow it.
- Too much: the refusal-text bullet repeated criterion 4. Result: the bullet is removed; criterion 3 covers the refusal.

Correction to the previous note: in the general-rule finding, while a card is parked the newest complete message is the message before the card.

## Draft 1 (unapproved), #301331

### Problem

While a question card is parked, the Thread mode of a conversation's composer cannot start a thread. With no message chosen, Thread mode asks the server for the last finished answer. A conversation whose run has not finished has none, so the send fails with `This conversation has no finished turn to fork yet`. The red error stays in the conversation's draft when the user chooses Normal, because the draft is shared by Normal and Thread and only the next send or a reload clears it. While the card is parked, a Normal send is accepted and queued as a steer, but the waiting run reads it only after the card is answered.

**Why:** the user tried to start a thread while a card was parked, saw the error stay in both Thread and Normal, and could not send a steering message after changing to Normal. Success: with a card parked, Thread mode starts a thread before the card and leaves the card open and unchanged. The error from a failed send clears when the user chooses another mode, and a Normal send reaches the conversation as a steer.

### Outcome

With a question card parked and no finished answer, Thread mode starts a thread at the newest complete message entry before the card, posts the draft as the thread's first input, and leaves the card in the source open and unchanged. Choosing another composer mode clears the draft's leftover error.

### Approach

The core composer (`web/src/app/composer.tsx`) keeps one draft per conversation; its `error` field is shared by Normal and every mode. Clear the draft's error when the selected composer mode changes, in one place that serves the mode switch and Tab.

Thread mode is provided by `extensions/threads/web.tsx` and calls `StartAction` without `at`. The action in `extensions/threads/server.ts` uses the newest finished answer when one exists. When the source has no finished answer, the action forks at the newest complete message entry in the source and at the entry that closes it, with the existing `closingEntry` step for messages that called tools. A message entry is complete when it is a message of the source (the kinds `StartAction` already accepts) and every tool call it makes has a tool result after it. A message entry with a pending tool call, such as the parked question, is skipped and the search continues to the earlier message. While a card is parked, the newest complete message is the last message before the card. The thread inherits the history up to that message and its closing tool results, as it does for a message chosen with the thread icon. The source card and the source transcript are not changed. If the source has no complete message, the action keeps its current refusal.

### Scope

**Size:** one branch.

**Non-goals:**
- Do not change how a send while a run is parked is delivered: a Normal send queues in `pi.inbox` as a steer and the run reads it after the card is answered.
- Do not change how the composer sends on a touch keyboard: Enter inserts a new line and the send button sends.
- Do not change which composer mode stays selected after a failed send: a mode stays chosen until a send succeeds or the user chooses again.
- Do not change or close the parked question card in the source, and do not add a note to the source.
- Do not make the thread icon on the parked question's own message start a thread: its tool call has no result yet.
- Do not change the composer footer layout on phones; ULT-61 owns it.

**Files:**
- `web/src/app/composer.tsx`: clear the draft's error when the selected mode changes.
- `web/src/app/composer-modes.ts`: the mode selection the clearing follows, if the clearing needs it.
- `web/src/sdk/types.ts`: the `ComposerMode` comment says a failed send's error stays; it now clears when the user chooses another mode.
- `extensions/threads/`: the fallback fork point in the action, the updated README and code comments, and tests.
- `docs/extensions/renderers.md`: the composer mode contract states the error-clearing rule.

**Related tasks:**
- ULT-61 Keep the composer toolbar visible after a send error on phones: changes the composer footer layout when an error is long. This task clears the error when the mode changes and leaves the layout unchanged. Either task can go first.

**Milestone:** m-6 Conversation improvements (proposed; the task has none today).

### Decisions

1. When the conversation has no finished answer and a card is parked, the Thread mode forks at the newest complete message entry before the parked card (a message entry whose tool calls all have results), and the thread carries the history up to it. [user] (card 2958; rejected: the last user input, because the thread would inherit none of the run's work.)
2. The card in the source stays open and unchanged. [user]
3. The draft becomes the thread's first input. [user]

### Choices I made

- The fallback applies to any conversation with no finished answer. While a card is parked, the newest complete message is the last message before the card.
- A message entry counts as complete when every tool call it makes has a tool result after it; the fork origin is the entry that closes it, as for a message chosen with the thread icon.
- A conversation with a finished answer keeps forking at the newest finished answer; the fallback applies only where there is no finished answer.
- Choosing another mode clears the draft's error; the draft text stays as it is. The error clears in one place that serves the mode switch and Tab.
- A failed send keeps its chosen mode, because a mode stays chosen until a send succeeds or the user chooses again.
- A Normal send while the card is parked stays a queued steer. The task keeps a guard test for the Normal send path after a failed mode send, but it does not change how the steer is delivered.

### Acceptance criteria

1. While a question card is parked in a conversation whose run has no finished answer, a Thread mode send starts a thread forked at the newest complete message entry before the card, with the draft as the thread's first input, and the source transcript is unchanged. Check: one fast test over the extension harness in `extensions/threads/test/threads.test.ts` parks a real `ask_user` card after a complete assistant message that called a tool with its result; it sends a thread and asserts the thread's recorded fork origin is the tool result that closes the complete message, the draft is the thread's first input, the source's entry ids and count are unchanged, and the parked tool call is still the last entry. The test fails before the change with `no finished turn`.
2. A conversation with a finished answer still forks at the newest finished answer, even when a complete message follows it before a parked card. Check: one fast regression test over the harness with a finished answer, a later complete message and a parked `ask_user` card asserts the fork origin is the finished answer; it passes before and after the change.
3. A conversation with no complete message still refuses the Thread mode send with `This conversation has no finished turn to fork yet`. Check: the existing fast test over the harness with a source that has no message entry asserts the refusal; it passes before and after the change.
4. After a mode's send fails, the error shows in the draft; choosing another mode clears it, from the mode switch or with Tab, and the draft text stays. Check: one fast web test in `test/web/composer.test.ts` renders the Composer with a test mode whose send rejects, sends a text draft, asserts the error text shows and the draft text stays, then chooses Normal in the mode switch and asserts the error is gone and the mode reads Normal. It sets the mode again, fails a send and sends Tab to the editor, and asserts the error is gone. The test keeps the draft text through the failure.
5. After that failed mode send, choosing Normal lets the user send the draft to the conversation while the run is busy: the send is submitted with the steer mode. Check: one fast regression test in `test/web/composer.test.ts` renders a busy conversation, fails a mode send, chooses Normal, submits the form, and asserts the call to `/api/conversations/<id>/submit` carries the draft text and `whenBusy: 'steer'`; it passes before and after the change.
6. The threads documentation and comments state the fallback. Without `at`, the action forks at the newest finished answer, or at the newest complete message entry when there is no finished answer; while a card is parked that entry is the message before the card, and the card stays open. Check: read the Action, composer-mode and Tests sections of `extensions/threads/README.md`, the `StartAction` comment in `extensions/threads/refs.ts` and the `useThreadMode` comment in `extensions/threads/web.tsx`; each states the rule.
7. The composer mode contract states that a failed mode send's error clears when the user chooses another mode. Check: read the `ComposerModes` paragraph in `docs/extensions/renderers.md` and the `ComposerMode` comment in `web/src/sdk/types.ts`; both state the rule.
8. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

## Refinement review

One independent review by `refinement-review` on Draft 1 before approval. Every check runs before submission; no criterion needs or includes a post-landing check.

- **A Normal send while busy was only a guard and did not explain the steering symptom (Evidence gap, the user).** The user answered "I am not sure" on card 2967. Result: the task keeps a fast guard test for the Normal send path (criterion 5) and states in the non-goals and Choices that it does not change steer delivery while parked or claim to fix an unknown block.
- **The parked card was built by hand in the tests (Evidence gap, minor).** Result: criterion 1 parks a real `ask_user` card with the fixture's faux tool call; criterion 2 also uses a parked `ask_user` card.
- **The error-clearing test covered only the mode-switch click, and the localStorage stub would clear the draft text after a failed send (Evidence gap, minor).** Result: criterion 4 covers the mode switch and Tab and asserts the draft text stays through the failure.
- **`web/src/sdk/types.ts` became false and was not in Files (Documentation gap, the user).** Result: `web/src/sdk/types.ts` is in Files, and criterion 7 reads its `ComposerMode` comment with `docs/extensions/renderers.md`.
- **The threads README, `refs.ts` and `web.tsx` comments described the old fork rule (Documentation gap, minor).** Result: criterion 6 reads the README's Action, composer-mode and Tests sections and both code comments.
- **The fallback applies to any conversation with no finished answer, not only a parked card (Gaps, minor).** Result: the Approach, Choices and criterion 6 state the general rule; while a card is parked, the newest complete message is the message before the card.
- **A thread forked at a user input has no work history (Gaps, answered).** Result: this follows from the user's choice on card 2958; no change.
- **The source-unchanged check could pass before the change without a thread starting (Gaps, minor).** Result: the source-unchanged checks are in criterion 1 with the thread start; the separate criterion is removed.
- **Criteria 1 to 4 start the harness once each (Too much).** Result: no change. `extensionHarness` opens the durable runtime and extension manager without a Vite server or web bundle, so it is not the one full server start per suite that `docs/testing.md` limits; the existing `threads.test.ts` opens a fixture per test and the new tests follow it.
- **The refusal-text bullet repeated criterion 4 (Too much).** Result: the bullet is removed; criterion 3 covers the refusal.

Documentation check: no lasting decision is missing. The fallback fork point goes in `extensions/threads/README.md` and the code comments (criterion 6). The composer mode error-clearing rule goes in `docs/extensions/renderers.md` and `web/src/sdk/types.ts` (criterion 7). `docs/architecture/conversations-and-branches.md` stays true: a thread keeps the history up to its fork point, has no worktree and no lifecycle of its own.

Refinement in progress, #301331. Scope change (user, card 2973 in #301617; verified in #301617 entries 303772 and 303860): narrow ULT-162 to the Thread fork behavior only. The title changes to "Allow the Thread mode with a parked question"; the findings about the composer draft error and the failed Thread mode staying selected are removed, together with the composer send scope; web/src/app/composer.tsx and web/src/app/composer-modes.ts leave the scope. ULT-163 owns clearing the composer error across every mode. The fork decision remains the user's choice on card 2958: when there is no finished answer and a card is parked, fork at the newest complete message entry before the parked card.

Refinement in progress, #301331. With the narrowing, the finding about a Normal send queuing as a steer while a card is parked also leaves ULT-162's description: it is composer send behavior, not the Thread fork, and the user was not sure what happened to that steering message (card 2967). The user's original words stay in the description. The composer error clearing is ULT-163.

## Draft 2 (unapproved), #301331

### Problem

While a question card is parked, the Thread mode of a conversation's composer refuses to start a thread when the conversation has no finished answer. With no message chosen, Thread mode calls the start action without `at`, and the action looks for the newest finished answer. A conversation whose run has not finished has none, so the send fails with `This conversation has no finished turn to fork yet`. Starting a thread from a message's thread icon works because it names the message (`at`).

**Why:** the user tried to start a thread while a card was parked. Success: with a card parked and no finished answer, Thread mode starts a thread before the card, posts the draft as the thread's first input, and leaves the card in the source open and unchanged.

### Outcome

With a question card parked and no finished answer, Thread mode starts a thread at the newest complete message entry before the card, posts the draft as the thread's first input, and leaves the card in the source open and unchanged.

### Approach

Thread mode is provided by `extensions/threads/web.tsx` and calls `StartAction` without `at`. The action in `extensions/threads/server.ts` keeps using the newest finished answer when one exists. When the source has no finished answer, it forks at the newest complete message entry in the source and at the entry that closes it, with the existing `closingEntry` step for messages that called tools. A message entry is complete when it is a message of the source (the kinds `StartAction` already accepts) and every tool call it makes has a tool result after it. A message entry with a pending tool call, such as the parked question, is skipped and the search continues to the earlier message. While a card is parked, the newest complete message is the last message before the card. The thread inherits the history up to that message and its closing tool results, as it does for a message chosen with the thread icon. The source card and the source transcript are not changed. If the source has no complete message, the action keeps its current refusal.

### Scope

**Size:** small change, one module.

**Non-goals:**
- Do not change the composer's draft error, its mode selection after a failed send, or clearing its error: ULT-163 owns the composer error across all modes.
- Do not change or close the parked question card in the source, and do not add a note to the source.
- Do not make the thread icon on the parked question's own message start a thread: its tool call has no result yet.
- Do not change how a send while a run is parked is delivered: a Normal send queues in `pi.inbox` as a steer and the run reads it after the card is answered.
- Do not change how the composer sends on a touch keyboard: Enter inserts a new line and the send button sends.

**Files:**
- `extensions/threads/`: the fallback fork point in the start action, the updated README and code comments, and tests.

**Related tasks:**
- ULT-163 A failed composer send leaves its error in the draft in every mode: owns the composer draft error and clearing it across every mode, which the user's card 2973 in #301617 removed from this task. No order requirement.

**Milestone:** m-6 Conversation improvements (proposed; the task has none today).

### Decisions

1. When the conversation has no finished answer and a card is parked, the Thread mode forks at the newest complete message entry before the parked card (a message entry whose tool calls all have results), and the thread carries the history up to it. [user] (card 2958; rejected: the last user input, because the thread would inherit none of the run's work.)
2. The card in the source stays open and unchanged. [user]
3. The draft becomes the thread's first input. [user]

### Choices I made

- The fallback applies to any conversation with no finished answer. While a card is parked, the newest complete message is the last message before the card.
- A message entry counts as complete when every tool call it makes has a tool result after it; the fork origin is the entry that closes it, as for a message chosen with the thread icon.
- A conversation with a finished answer keeps forking at the newest finished answer; the fallback applies only where there is no finished answer.

### Acceptance criteria

1. While a question card is parked in a conversation whose run has no finished answer, a Thread mode send starts a thread forked at the newest complete message entry before the card, with the draft as the thread's first input, and the source transcript is unchanged. Check: one fast test over the extension harness in `extensions/threads/test/threads.test.ts` parks a real `ask_user` card after a complete assistant message that called a tool with its result; it sends a thread and asserts the thread's recorded fork origin is the tool result that closes the complete message, the draft is the thread's first input, the source's entry ids and count are unchanged, and the parked tool call is still the last entry. The test fails before the change with `no finished turn`.
2. A conversation with a finished answer still forks at the newest finished answer, even when a complete message follows it before a parked card. Check: one fast regression test over the harness with a finished answer, a later complete message and a parked `ask_user` card asserts the fork origin is the finished answer; it passes before and after the change.
3. A conversation with no complete message still refuses the Thread mode send with `This conversation has no finished turn to fork yet`. Check: the existing fast test over the harness with a source that has no message entry asserts the refusal; it passes before and after the change.
4. The threads documentation and comments state the fallback. Without `at`, the action forks at the newest finished answer, or at the newest complete message entry when there is no finished answer; while a card is parked that entry is the message before the card, and the card stays open. Check: read the Action, composer-mode and Tests sections of `extensions/threads/README.md`, the `StartAction` comment in `extensions/threads/refs.ts` and the `useThreadMode` comment in `extensions/threads/web.tsx`; each states the rule.
5. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

## Refinement review

Review was not independent for Draft 2: this is now a small change in one module (`extensions/threads/`), and its behavior is clear from the user's choice on card 2958.

The independent review of Draft 1 found and resolved the findings that still apply: the parked card is a real `ask_user` card in the fast test, the source-unchanged checks sit with the thread start in criterion 1, the README and the code comments are named in the documentation criterion, and the general rule applies to any conversation with no finished answer. The findings about the composer error tests, the draft error clearing, `web/src/app/composer.tsx`, `web/src/app/composer-modes.ts` and `docs/extensions/renderers.md` leave with the composer scope that ULT-163 owns (user's card 2973 in #301617).

Documentation check: the fallback fork point goes in `extensions/threads/README.md` and the action and mode comments (criterion 4). `docs/architecture/conversations-and-branches.md` stays true: a thread keeps the history up to its fork point, has no worktree and no lifecycle of its own. No post-landing check; every check runs before submission.

Approved by the user on 2026-12-18 in #301331. The approved plan is the task's plan and the 5 acceptance criteria are the criteria. The approved draft is Draft 2 (unapproved), #301331, narrowed to the Thread fork behavior by the user's card 2973 in #301617. Milestone m-6 Conversation improvements was approved on the card.

Rejected: fork at the last user input before the parked card ("Start work on ledger task ULT-160."): the thread would inherit none of the run's work (user, card 2958).
Rejected: start an empty aside thread with no inherited history: the thread would not carry the conversation context (user, card 2933).
Rejected: start the thread and close the parked card in the source: the waiting run would get a dismissal and the question would be lost (user, card 2933).
Rejected: keep the composer draft error clearing and the failed mode selection in ULT-162: ULT-163 owns the composer error across every mode (user, card 2973 in #301617).

Refinement review: for Draft 2 the review was not independent because the change is one module (`extensions/threads/`) and the behavior is settled by the user's card 2958. The findings from Draft 1's independent review that still apply are resolved: the fast test parks a real `ask_user` card (criterion 1); the source-unchanged checks sit with the thread start (criterion 1); the README and the code comments are named in criterion 4; the general no-finished-answer rule is stated in the Approach and Choices. The composer findings left with the narrowed scope to ULT-163 (card 2973 in #301617). Documentation check: the fallback fork point goes in `extensions/threads/README.md` and the action and mode comments (criterion 4); `docs/architecture/conversations-and-branches.md` stays true.

Implementation, #305207. Commit 457108582.

Acceptance evidence:
1. Fast test in extensions/threads/test/threads.test.ts, "forks at the newest complete message before a parked question when there is no finished answer": before the change (base d648b8635 server.ts and logic.ts, new tests only) it failed with "This conversation has no finished turn to fork yet"; after the change it passes. It parks a real ask_user card, asserts the fork origin is the tool result that closes the complete tool-calling assistant message, the draft is the thread's first input, the source entry ids are unchanged, the parked tool call is still the last entry, and the card is still delivered.
2. Fast regression test in extensions/threads/test/threads.test.ts, "keeps forking at the newest finished answer when a complete message and a parked card follow it": passed on the base revision and passes after the change; asserts the fork origin is the finished answer.
3. Existing fast test in extensions/threads/test/threads.test.ts, "refuses a start with nothing to fork at, and an entry that is not a message": passed on the base revision and passes after the change; it asserts the /no finished turn/ refusal for a source with no message entry.
4. Read at 457108582: extensions/threads/README.md Action, composer-mode and Tests sections, the StartAction comment in extensions/threads/refs.ts, and the useThreadMode comment in extensions/threads/web.tsx state the fallback (newest finished answer, or newest complete message entry when there is no finished answer; while a card is parked, the message before the card, and the card stays open). The README logic section also lists messageCalls, resultCalls and isCompleteMessage.
5. Review: recorded below after the review.

Checks:
- pnpm test --run extensions/threads/ -> 29 passed.
- pnpm exec vp lint extensions/threads/ -> 0 warnings and 0 errors.
- pnpm exec vp check --no-fmt extensions/threads/ -> pass.
- Mutation: pnpm test:mutation --mutate extensions/threads/logic.ts:14-42,extensions/threads/refs.ts:6-8,extensions/threads/server.ts:12-12,18-22,44-61,126-127,131-133,135,137-138,extensions/threads/web.tsx:227-230 --testFiles extensions/threads/test/logic.test.ts,extensions/threads/test/threads.test.ts -> 55 mutants, 55 killed, 0 survived, 0 no coverage, 0 timeout, 0 ignored (the comment-only ranges in refs.ts and web.tsx have no mutants).

Drift from the approved plan:
- The pure entry checks (messageCalls, resultCalls, isCompleteMessage) live in extensions/threads/logic.ts with unit tests in extensions/threads/test/logic.test.ts; the action keeps the scan in extensions/threads/server.ts. All files stay under extensions/threads/.
- Added a harness test for a complete message in an older scan page (105 filler entries) and the pure helper tests, to cover pagination and entry-shape branches for the mutation check.
- No scope change and no new dependency.

Review, #305933, range d648b8635..457108582: NEEDS CHANGES
- [P2] Fallback can select a message inherited from the parent conversation, extensions/threads/server.ts:52-55,131-135: fixed in f64ec3fb0. The scan now skips entries whose conversationId is not the source; new regression test "refuses a branch with only inherited messages as having no finished turn" fails on 457108582 with '#48 is not a message of #49' and passes on f64ec3fb0.
- [P2] README Tests section does not state that a send without at prefers the newest finished answer, extensions/threads/README.md:62-66: fixed in f64ec3fb0.
Decisions: none

Review follow-up, #305933, range 457108582..f64ec3fb0: APPROVED
- Both earlier findings are fixed; the whole range d648b8635..f64ec3fb0 is approved.
Decisions: none

Final verification at f64ec3fb0:
- pnpm test --run extensions/threads/ -> 30 passed.
- pnpm exec vp lint extensions/threads/ -> 0 warnings and 0 errors.
- pnpm exec vp check --no-fmt extensions/threads/ -> pass.
- Mutation over d648b8635..f64ec3fb0 changed ranges with extensions/threads/test/logic.test.ts and extensions/threads/test/threads.test.ts -> 58 killed, 0 survived, 0 no coverage, 0 timeout, 0 ignored.
Acceptance criterion 5 is met: the last Review section covers the submitted tip f64ec3fb0 and each P0 to P2 finding is fixed.

Review follow-up, #305933, range f64ec3fb0..d319f95d9: APPROVED
- d319f95d9 applies vp fmt only; both earlier findings remain fixed; the whole range d648b8635..d319f95d9 is approved.
Decisions: none

Final checks at d319f95d9:
- pnpm test --run extensions/threads/ -> 30 passed.
- pnpm exec vp fmt -> finished on 1163 files (formatted extensions/threads/server.ts and extensions/threads/test/threads.test.ts).
- pnpm exec vp lint extensions/threads/ -> 0 warnings and 0 errors.
- pnpm exec vp check --no-fmt extensions/threads/ -> pass.
- Mutation re-run over the d648b8635..d319f95d9 changed line ranges at d319f95d9 with extensions/threads/test/logic.test.ts and extensions/threads/test/threads.test.ts -> 58 killed, 0 survived, 0 no coverage, 0 timeout, 0 ignored.
Acceptance criterion 5 is met: the last Review follow-up covers the submitted tip d319f95d9 and each P0 to P2 finding is fixed.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-18T14:40:39Z

---

Landing audit #306405 checked f64ec3f: passed.
- Criterion 1: met. The fast test `forks at the newest complete message before a parked question when there is no finished answer` in extensions/threads/test/threads.test.ts parks a real ask_user card after a complete tool-calling message. It asserts the fork origin is the closing tool result, the draft is the thread's first input, the source entry ids are unchanged, and the parked call is last. Commit 457108582 records that it failed before the change with 'This conversation has no finished turn to fork yet' and passes after it.
- Criterion 2: met. The fast test `keeps forking at the newest finished answer when a complete message and a parked card follow it` in extensions/threads/test/threads.test.ts asserts the fork origin is the finished answer. Commit 457108582 records that it passed before and after the change.
- Criterion 3: met. The existing fast test `refuses a start with nothing to fork at, and an entry that is not a message` in extensions/threads/test/threads.test.ts asserts the /no finished turn/ refusal for a source with no message entry. Commit 457108582 records that it passed before and after the change.
- Criterion 4: met. Read at f64ec3fb0: extensions/threads/README.md Action, composer-mode and Tests sections, the StartAction comment in extensions/threads/refs.ts and the useThreadMode comment in extensions/threads/web.tsx each state the fallback (newest finished answer, or newest complete message entry when there is none; while a card is parked, the message before the card, and the card stays open).
- Criterion 5: met. Review #305933 covers d648b8635..457108582 and its follow-up covers 457108582..f64ec3fb0, so the reviewed ranges end at the submitted tip f64ec3fb0. Both P2 findings are 'fixed in f64ec3fb0' (in the target..tip range), and the follow-up approves the whole range.

---

author: landing-audit
created: 2026-12-18T14:42:38Z

---

Landing audit #306405 checked d319f95: passed.
- Criterion 1: met. Re-checked because d319f95d9 changed extensions/threads/test/threads.test.ts and extensions/threads/server.ts by formatting only. The fast test `forks at the newest complete message before a parked question when there is no finished answer` and the recorded failing run before the change and passing run after it are unchanged.
- Criterion 2: met. Re-checked because d319f95d9 changed the test file and server.ts by formatting only. The fast test `keeps forking at the newest finished answer when a complete message and a parked card follow it` and its recorded pass before and after the change are unchanged.
- Criterion 3: met. Re-checked because d319f95d9 changed the test file and server.ts by formatting only. The existing fast test `refuses a start with nothing to fork at, and an entry that is not a message` and its recorded pass before and after the change are unchanged.
- Criterion 4: met. Reused Audit #306405 checked commit f64ec3f. Compared the commits f64ec3f..d319f95d9 and the task notes: d319f95d9 touches neither extensions/threads/README.md, the StartAction comment in extensions/threads/refs.ts nor the useThreadMode comment in extensions/threads/web.tsx, so those sources still state the fallback.
- Criterion 5: met. The Review section #305933 covers d648b8635..457108582 and its follow-ups cover 457108582..f64ec3fb0 and f64ec3fb0..d319f95d9, so the reviewed ranges end at the submitted tip d319f95d9. Both P2 findings are `fixed in f64ec3fb0` (in the target..tip range), and the last follow-up approves the whole range.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as e2e7a3a95e40af14239f2142a995494addec2c68 on ulti-agent-main (#24069), 4 commits.

The submitted tip d319f95d9 reformats extensions/threads/server.ts and extensions/threads/test/threads.test.ts only; the Thread fork fallback and its tests are unchanged. The earlier audit's evidence for the fallback, the finished-answer case and the refusal still holds. The README and the action and composer-mode comments state the fallback. A recorded review follow-up covers the submitted tip d319f95d9, and both P2 findings are fixed in f64ec3fb0. Scope stays inside extensions/threads/.
<!-- SECTION:FINAL_SUMMARY:END -->

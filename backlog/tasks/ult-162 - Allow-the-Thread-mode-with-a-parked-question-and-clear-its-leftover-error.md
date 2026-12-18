---
id: ULT-162
title: Allow the Thread mode with a parked question and clear its leftover error
status: To refine
assignee: []
created_date: '2026-12-18T12:50:07Z'
updated_date: '2026-12-18T13:18:38Z'
labels: []
dependencies: []
ordinal: 196000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I got this while I was trying to start a thread and a card was parked, but I noticed that even after replying the message didn't clear and it was there in both the thread and the normal reply. So I think one, we should be allowed to start a thread even if a card is parked... if we start a thread and there is a parked card we just either consider it closed or even thread from before the parked card... but the other thing is the bug of why that message is not clearing, even after changing to the normal reply, I could not send a steering message, for example."

Decision (user): the Thread mode forks at the newest complete message entry before the current run when there is no finished turn. The thread carries the history up to that message, the draft becomes its first input, and the card in the source stays open and unchanged.

Findings (18 December 2026, on #296700):
- Thread mode without a selected message calls StartAction without `at`. `lastAnswer` in `extensions/threads/server.ts` looks for a finished submission and throws `This conversation has no finished turn to fork yet` when the run is parked on an ask_user card and has never finished a turn. Starting a thread from a message's thread icon works because it names the message (`at`).
- The red text is the conversation draft's `error` in `web/src/app/composer.tsx`. The draft is shared by Normal and Thread, and switching mode does not clear it. It clears only when the next send starts or on a reload.
- A failed Thread send leaves Thread selected; only a successful send returns the composer to Normal.
- While a card is parked, a Normal send is accepted and queued in `pi.inbox` as a steer, but it cannot affect the waiting turn until the card is answered. The state had no queued steer submission for #296700.

Scope: `web/src/app/composer.tsx`, `web/src/app/composer-modes.ts`, `extensions/threads/` and their tests.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #301331. Fork point (user, card 2958): when a conversation has no finished answer and a question card is parked, Thread mode forks at the newest complete message entry before the parked card (a message entry whose tool calls all have results). Recorded as: the previous draft said "before the current run", which in #296700 left no message entry, because a reset precedes the run's input. In #296700 the newest complete message before the parked card is the assistant's last step, the ULT-160 notes edit (entry 301450, closed by tool result 301454). The thread carries the history up to that step, the draft becomes its first input, and the card in the source stays open and unchanged. Rejected: the last user input ("Start work on ledger task ULT-160.", entry 296728), because the thread would inherit none of the run's work.

Refinement in progress, #301331. User answer (card 2967): not sure what happened when trying to send a steering message in Normal after the failed Thread send; the question was unanswered. Code check: a Normal Send is enabled with text and the server accepts a Normal send while a card is parked as a queued steer. Result: the task keeps a fast guard test for the Normal send path, does not change steer delivery while parked or the touch keyboard's Enter key, and does not claim to fix an unknown block.
<!-- SECTION:NOTES:END -->

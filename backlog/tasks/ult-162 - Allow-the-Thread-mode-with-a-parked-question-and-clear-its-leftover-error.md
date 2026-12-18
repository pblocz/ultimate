---
id: ULT-162
title: Allow the Thread mode with a parked question and clear its leftover error
status: To refine
assignee: []
created_date: '2026-12-18T12:50:07Z'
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

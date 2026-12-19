---
id: ULT-170
title: Show a blocking ask_user question in the input strip
status: To refine
assignee: []
created_date: '2026-12-19T01:58:15Z'
updated_date: '2026-12-19T16:11:49Z'
labels:
  - ui
  - conversations
milestone: m-6
dependencies: []
type: enhancement
ordinal: 205000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "the previous message card at the top does not show ask_user questions, specifically the blocking ones that are kind of like a turn."

Today the input strip at the top of the transcript shows the last input entry whose row top reached the reading line. An input entry is a `pi.user` entry or an entry with `input: true` (`isInput` in `lib/entries.ts`). An ask_user question renders under the outgoing `ask_user` tool-call card, which is an assistant entry, so the strip skips it.

Checked in conversation #313018: the question card "Approve and request implementation" is on screen while the strip shows "You | Since we are here, let's start the refinement now...".

A blocking `ask_user` (`wait` defaults to true) parks the call until the answer and puts the conversation in the waiting state. The run stops at that question and continues with the answer, so the card works like a turn boundary. A `wait: false` question returns at once and stays a step inside the turn.

The offscreen-question marks at the top already point to an open question that is out of view. The strip row itself never names the question.

Related: ULT-147 (Done) "Show the last input the agent is replying to in the top strip", ULT-158 (Done) "Move the pinned input strip into the transcript core and follow the turn you read", ULT-141 (Done), and ULT-97 (To refine) "Let the user continue a waiting ask_user call without closing its card".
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
Refinement in progress, #322022. Decision (user, message 3164; approves the mock and proposal): a blocking ask_user question shows in the input strip from its card's top at the reading line onward, in the source card's style (sender as its card names it, card accent fill and hairline edge, 14 px question icon) with the first question's text on one line (the message text when the card asks no questions). The row stays while the reader reads the answer and the agent's continuation. A click jumps to the question card. A wait: false ask_user question and a call refused before any card shows stay skipped. The strip's look, place and the offscreen-question marks stay unchanged. The mock is saved at /home/node/refine/ULT-170/mock.png with source /home/node/refine/ULT-170/mock.html.
Refinement in progress, #322022. Answer to the user's note on message 3164 (a wait: false card replied to puts a follow-up message): that follow-up is a board.message from the user with input: true, so the strip already shows it under You when its row reaches the reading line (from ULT-158). This task does not change that; only the wait: false question card itself stays skipped.
<!-- SECTION:NOTES:END -->

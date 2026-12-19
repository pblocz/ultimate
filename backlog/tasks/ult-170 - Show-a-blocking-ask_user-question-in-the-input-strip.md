---
id: ULT-170
title: Show a blocking ask_user question in the input strip
status: To refine
assignee: []
created_date: '2026-12-19T01:58:15Z'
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

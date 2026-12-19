---
id: ULT-170
title: Show a blocking ask_user question in the input strip
status: To refine
assignee: []
created_date: '2026-12-19T01:58:15Z'
updated_date: '2026-12-19T16:20:39Z'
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

Refinement in progress, #322022. Independent refinement review (refinement-review subagent) findings and draft fixes:
(1) The earlier criterion 6 (a wait: false answer shows under You) could pass on the base revision and did not check the merge order: fixed. The wait: false answer behavior stays in Choices; criterion 6 now checks that a blocking question card followed by a later user input shows the question while the input is below the line, and shows You with the input's words once the input reaches the line.
(2) Criteria 4 and 5 (wait: false card, refused call) could pass with an inert provider: fixed. Each fixture now includes a blocking question card with its message above the line and asserts that this question row wins, so the facet must be active and the skipped call must not win.
(3) Criterion 7 mixed the new reveal payload with the preserved accessible name: fixed. The accessible name is removed from criterion 7 and named in criterion 10 with the existing regression cases.
(4) Criterion 8 mixed the new row look with the preserved 32/34 px heights and muted arrow: fixed. Criterion 8 names only the new parts of the row.
(5) Criteria 8 and 9 did not name how the preview gets a blocking question card: fixed. Both name the preview fixture: a parked blocking question card seeded by sending @ultimate a prompt that asks it to call ask_user and wait.
(6) Criterion 3 tested two of the five states named in Choices: fixed. Criterion 3 now tests open, a stopped call with its open message, answered and dismissed. Choices and Approach use one condition: a blocking ask_user call (wait is not false) whose message is in the log, the record its card renders from.
(7) Criterion 10 said "pass as they do on the base revision": fixed. It now says "pass after the change with their assertions unchanged".
(8) Documentation gap: none. contracts.md, slots.md and extensions/messages/README.md are in Files with criterion 11.
(9) Non-goal "document" wording could forbid the documentation edits: fixed. It now says "stored document".
(10) Too much removed: helper names from Choices, component names from Approach, the mock storage sentence, the repeated skip rule from Choices (one clause in Approach now), the accent helper name in criterion 2 (now the same accent classes as the sender's message card), and the row detail from contracts/slots in criterion 11 (kept in the messages README).
(11) Gaps: the card-state rule is fixed above; the point's hook shape is left to the implementer; compact mode works with the core-owned tool call element selector, so no change.
Self-check: criteria 1 to 7 are fast web tests and fail before the change; criteria 8 and 9 are preview observations obtainable before submission; criterion 10 is the regression check for the existing input-strip tests; criterion 11 is the document observation; criterion 12 is the standard review criterion. No post-landing checks. Size: two modules (core web and extensions/messages), one branch; no dependency or milestone change.
<!-- SECTION:NOTES:END -->

---
id: ULT-170
title: Show a blocking ask_user question in the input strip
status: Done
assignee: []
created_date: '2026-12-19T01:58:15Z'
updated_date: '2026-12-19T17:06:59Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 When a blocking `ask_user` question card's top reaches the reading line and no later turn boundary reached it, the strip shows the question line instead of the earlier input; while the card's top is below the line, the strip keeps the earlier input. Check: one fast web test with the messages facet installed renders a typed user input above the line and an assistant entry that holds a blocking `ask_user` call and its card message; with the card top at the line and 1 px below it the strip shows the question line and not the user's text, and with the card top below the line it shows the user's message.
- [x] #2 The question row takes the question card's style: the sender as the card names it, the same accent fill, edge and label classes as that sender's message card, a 14 px question icon in the accent, and one line of the first question's text without Markdown marks; when the card asks no questions, it shows the first line of the message text. Check: one fast web test renders the question line through the messages provider for `@ultimate` and for a branch conversation, with and without a question list; it asserts each sender label, the same accent classes as the sender's message card, the question icon in the accent, and the plain one-line text without marks.
- [x] #3 A blocking question keeps its row in every state its card renders in: open, including a stopped or timed-out call whose card stays open, answered and dismissed. Check: one fast web test with the messages facet installed renders an open message, a stopped call with its open message, an answered message and a dismissed message; each shows the same question row.
- [x] #4 A `wait: false` `ask_user` question is skipped: when its card reached the line it does not win the strip. Check: one fast web test with the messages facet installed and an earlier user input, a blocking question card and a later `wait: false` card, all above the line, shows the blocking question row and neither the `wait: false` question nor the earlier input.
- [x] #5 A blocking `ask_user` call that was refused before any card showed is skipped: its entry does not win the strip. Check: one fast web test with the messages facet installed, an earlier user input, a blocking question card with its message and a later blocking `ask_user` call with an error result and no message, all above the line, shows the question row that has a card and neither the refused call nor the earlier input.
- [x] #6 The last reached anchor in transcript order wins: a blocking question card followed by a later user input shows the question while the input is below the line, and shows `You` with the input's words once the input reaches the line. Check: one fast web test with the messages facet installed places a blocking question card above the line and a later user input at and then 1 px above the line; it asserts the question row first and then `You` with the input's words.
- [x] #7 A click on the question row asks the transcript to reveal the question card and keeps showing the question: the click emits `ultimate:reveal-entry` with the shown conversation id, the assistant entry id and the `ask_user` tool call id. Check: one fast web test fires the click handler of the question row, asserts the event payload, and renders the strip again to see the same question.
- [x] #8 In the branch preview, the question row matches the approved mock at desktop width and at 390 px width: the sender label, the accent fill and hairline edge, the 14 px question icon in the accent, and one line of question text cut with an ellipsis. Check: preview screenshots at both widths of a parked blocking question card seeded by sending @ultimate a prompt that asks it to call `ask_user` and wait, compared with `../assets/ULT-170/mock.png`.
- [x] #9 In the branch preview, a click on the question row lands the question card directly below the strip: the card's top is 0 to 1 px below the strip's bottom and the strip keeps showing the question. Check: in the same seeded preview, scroll until the question row shows with the card above the line, click the strip, and measure the card's top against the strip's bottom; the strip still shows the question.
- [x] #10 Today's strip lines, selection, show or hide rule, click event and accessible name, and slot order stay the same for typed user inputs, user messages and answers from the inbox or an answer card, messages and replies from another conversation, subagent instructions and reports, lander reports, automation fires and system inputs, with the strip above the offscreen-question marks. Check: the existing fast web input-strip test cases for those sources, the reading-line selection, the click event and the slot order pass after the change with their assertions unchanged.
- [x] #11 The documentation describes the rule and the row: the input strip section and core web point list in `docs/extensions/contracts.md` and the input strip section in `docs/extensions/slots.md` state that a blocking `ask_user` question card counts as a turn boundary, that `wait: false` and refused calls do not, the unchanged look and click, and the core web point next to `InputSummary`; the `messages` README also states the sender, accent, icon and text of the row and which calls count. Check: read those three documents; each states these facts.
- [x] #12 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The input strip at the top of a transcript shows the input of the turn the reader reads. It counts a typed user message and every entry that the harness placed as an input (`isInput` in `lib/entries.ts`). A blocking `ask_user` question is not an input entry: its card renders inside the assistant entry that holds the `ask_user` tool call, so the strip skips it. While the reader scrolls through the question card and the agent's continuation, the strip still shows the earlier user message under `You`. A `wait: false` `ask_user` returns at once and stays a step inside the turn; a blocking call parks at the question and continues with the answer, so its card works like a turn boundary.

**Why:** In the user's words: "the previous message card at the top does not show ask_user questions, specifically the blocking ones that are kind of like a turn." Success: while the reader is on a blocking question card or the continuation that follows it, the strip names the question in the card's own style, and a click goes to the card.

### Outcome

The input strip shows a blocking `ask_user` question from its card's top at the reading line onward, in the card's sender, accent and question icon with one line of the question, and a click jumps to the question card.

### Approach

The core strip keeps its reading-line rule, its look and its place between the pinned prompt card and the offscreen-question marks. `messages` owns the `ask_user` tool, its card and the message log, so it decides which assistant entries count as turn boundaries and supplies their strip lines. The core web SDK declares a web point next to `InputSummary` for extra turn anchors: an anchor names an entry, a tool call inside it and one `InputLine`. `messages` fills it for a blocking `ask_user` call (`wait` is not false) whose message is in the log, the same record its card renders from. A `wait: false` call and a call refused before any card showed give no anchor. The core knows only the entry and the tool call to measure and reveal, not the `ask_user` tool.

Selection merges the input entries and the anchors in transcript order: the strip picks the last one whose box top reached the reading line, within the same 1 px tolerance. For an anchor the box is the card inside the tool call, not the assistant entry's whole row, so text above the call does not switch the strip early. An anchor with no element in the view or a zero-height element is skipped, as an input row is today. A click emits `ultimate:reveal-entry` with the conversation id, the entry id and the tool call id, which the transcript already uses to reveal a question card; the card lands directly below the strip and the strip keeps showing the question.

The question row takes the question card's sender and accent, an accent-coloured 14 px question icon, and one line of the first question's text without Markdown marks, or the message text when the card asks no questions. The row stays the same after the user answers or dismisses the question, because the card is the turn's record. The approved look is in `../assets/ULT-170/mock.png` (source `../assets/ULT-170/mock.html`).

### Scope

**Size:** one branch, two modules: the core web code (`web/`) and `extensions/messages`, plus the docs that describe them.

**Non-goals:**
- Do not change which entries count as inputs (`isInput` in `lib/entries.ts`) or the server uses of that rule.
- Do not change the strip lines of another source: typed user messages, user messages and answers from the inbox or an answer card, messages and replies from another conversation, subagent instructions and reports, lander reports, automation fires and system inputs.
- Do not change the strip's place, its 32 px desktop and 34 px phone look, the 150 px and 120 px label cuts, the show and hide rule or the accessible name `Jump to the input`.
- Do not change the question card, its answer card, the question state or the offscreen-question marks.
- Do not show a `wait: false` question, a call refused before its card showed, the question's answer text, or a separate open or answered state in the strip.
- Do not add a setting, server facet, stored document, event or stored state.

**Files:**
- `web/src/app/input-strip.tsx`: merge input entries and turn anchors, measure a card inside a tool call, render the question row, and reveal the entry with its tool call.
- `web/src/sdk/types.ts` and `web/src/sdk/index.ts`: the core web point for turn anchors and its types, next to `InputSummary`.
- `extensions/messages/web.tsx`: fill the point with blocking `ask_user` question anchors and their lines from the message log and call arguments.
- `extensions/messages/README.md`: the question line and which `ask_user` calls count.
- `docs/extensions/contracts.md`: the input strip section and the core web point list.
- `docs/extensions/slots.md`: the input strip section.

**Related tasks:**
- ULT-97 Let the user continue a waiting ask_user call without closing its card: it changes how a waiting call ends and the card stays a turn boundary for this strip. No order requirement.

### Decisions

1. A blocking `ask_user` question shows in the strip from its card's top at the reading line onward, and its row stays while the reader reads the answer and the agent's continuation. [user]
2. The row takes the question card's style: the sender as the card names it, the card's accent in fill, edge and label, a 14 px question icon in the accent, and one line of the first question's text without Markdown marks; with no questions it shows the message text. [user]
3. A `wait: false` question and a call refused before any card showed stay skipped; the strip's look, place, show or hide rule and the offscreen-question marks stay unchanged. [user]
4. A click jumps to the question card, which lands directly below the strip, and the strip keeps showing the question. [user]
5. The `messages` extension supplies which question cards count and their lines; the core strip stays generic and does not know the `ask_user` tool. [user]

### Choices I made

- Measure the question card itself (the tool call's element) rather than the assistant entry's whole row: an assistant message that writes text before its `ask_user` call switches the strip only when the card reaches the line.
- Merge the anchors in transcript order with the input entries: the last reached anchor wins, by the same rule and 1 px tolerance as today.
- Keep one row for a question card in every state its card renders in (open, including a stopped or timed-out call, answered and dismissed): the card stays the turn's record, so the strip adds no state word.
- Show the answer to a `wait: false` card as today: the answer arrives as an input entry from the user (`board.message`, `input: true`), which the strip shows under `You` when its row reaches the line. This task changes no part of that.
- Reuse `ultimate:reveal-entry` with the entry id and the tool call id instead of a new event: messages navigation already reveals question cards that way.
<!-- SECTION:PLAN:END -->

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

Draft 1 (unapproved), #322022 — the full plan, criteria and Refinement review for approval.

# ULT-170 Show a blocking ask_user question in the input strip

### Problem

The input strip at the top of a transcript shows the input of the turn the reader reads. It counts a typed user message and every entry that the harness placed as an input (`isInput` in `lib/entries.ts`). A blocking `ask_user` question is not an input entry: its card renders inside the assistant entry that holds the `ask_user` tool call, so the strip skips it. While the reader scrolls through the question card and the agent's continuation, the strip still shows the earlier user message under `You`. A `wait: false` `ask_user` returns at once and stays a step inside the turn; a blocking call parks at the question and continues with the answer, so its card works like a turn boundary.

**Why:** In the user's words: "the previous message card at the top does not show ask_user questions, specifically the blocking ones that are kind of like a turn." Success: while the reader is on a blocking question card or the continuation that follows it, the strip names the question in the card's own style, and a click goes to the card.

### Outcome

The input strip shows a blocking `ask_user` question from its card's top at the reading line onward, in the card's sender, accent and question icon with one line of the question, and a click jumps to the question card.

### Approach

The core strip keeps its reading-line rule, its look and its place between the pinned prompt card and the offscreen-question marks. `messages` owns the `ask_user` tool, its card and the message log, so it decides which assistant entries count as turn boundaries and supplies their strip lines. The core web SDK declares a web point next to `InputSummary` for extra turn anchors: an anchor names an entry, a tool call inside it and one `InputLine`. `messages` fills it for a blocking `ask_user` call (`wait` is not false) whose message is in the log, the same record its card renders from. A `wait: false` call and a call refused before any card showed give no anchor. The core knows only the entry and the tool call to measure and reveal, not the `ask_user` tool.

Selection merges the input entries and the anchors in transcript order: the strip picks the last one whose box top reached the reading line, within the same 1 px tolerance. For an anchor the box is the card inside the tool call, not the assistant entry's whole row, so text above the call does not switch the strip early. An anchor with no element in the view or a zero-height element is skipped, as an input row is today. A click emits `ultimate:reveal-entry` with the conversation id, the entry id and the tool call id, which the transcript already uses to reveal a question card; the card lands directly below the strip and the strip keeps showing the question.

The question row takes the question card's sender and accent, an accent-coloured 14 px question icon, and one line of the first question's text without Markdown marks, or the message text when the card asks no questions. The row stays the same after the user answers or dismisses the question, because the card is the turn's record. The approved look is in `../assets/ULT-170/mock.png` (kept before approval at `/home/node/refine/ULT-170/mock.png`, source `mock.html`; attached after approval).

### Scope

**Size:** one branch, two modules: the core web code (`web/`) and `extensions/messages`, plus the docs that describe them.

**Non-goals:**
- Do not change which entries count as inputs (`isInput` in `lib/entries.ts`) or the server uses of that rule.
- Do not change the strip lines of another source: typed user messages, user messages and answers from the inbox or an answer card, messages and replies from another conversation, subagent instructions and reports, lander reports, automation fires and system inputs.
- Do not change the strip's place, its 32 px desktop and 34 px phone look, the 150 px and 120 px label cuts, the show and hide rule or the accessible name `Jump to the input`.
- Do not change the question card, its answer card, the question state or the offscreen-question marks.
- Do not show a `wait: false` question, a call refused before its card showed, the question's answer text, or a separate open or answered state in the strip.
- Do not add a setting, server facet, stored document, event or stored state.

**Files:**
- `web/src/app/input-strip.tsx`: merge input entries and turn anchors, measure a card inside a tool call, render the question row, and reveal the entry with its tool call.
- `web/src/sdk/types.ts` and `web/src/sdk/index.ts`: the core web point for turn anchors and its types, next to `InputSummary`.
- `extensions/messages/web.tsx`: fill the point with blocking `ask_user` question anchors and their lines from the message log and call arguments.
- `extensions/messages/README.md`: the question line and which `ask_user` calls count.
- `docs/extensions/contracts.md`: the input strip section and the core web point list.
- `docs/extensions/slots.md`: the input strip section.

**Related tasks:**
- ULT-97 Let the user continue a waiting ask_user call without closing its card: it changes how a waiting call ends and the card stays a turn boundary for this strip. No order requirement.

### Decisions

1. A blocking `ask_user` question shows in the strip from its card's top at the reading line onward, and its row stays while the reader reads the answer and the agent's continuation. [user]
2. The row takes the question card's style: the sender as the card names it, the card's accent in fill, edge and label, a 14 px question icon in the accent, and one line of the first question's text without Markdown marks; with no questions it shows the message text. [user]
3. A `wait: false` question and a call refused before any card showed stay skipped; the strip's look, place, show or hide rule and the offscreen-question marks stay unchanged. [user]
4. A click jumps to the question card, which lands directly below the strip, and the strip keeps showing the question. [user]
5. The `messages` extension supplies which question cards count and their lines; the core strip stays generic and does not know the `ask_user` tool. [user]

### Choices I made

- Measure the question card itself (the tool call's element) rather than the assistant entry's whole row: an assistant message that writes text before its `ask_user` call switches the strip only when the card reaches the line.
- Merge the anchors in transcript order with the input entries: the last reached anchor wins, by the same rule and 1 px tolerance as today.
- Keep one row for a question card in every state its card renders in (open, including a stopped or timed-out call, answered and dismissed): the card stays the turn's record, so the strip adds no state word.
- Show the answer to a `wait: false` card as today: the answer arrives as an input entry from the user (`board.message`, `input: true`), which the strip shows under `You` when its row reaches the line. This task changes no part of that.
- Reuse `ultimate:reveal-entry` with the entry id and the tool call id instead of a new event: messages navigation already reveals question cards that way.

### Acceptance criteria

1. When a blocking `ask_user` question card's top reaches the reading line and no later turn boundary reached it, the strip shows the question line instead of the earlier input; while the card's top is below the line, the strip keeps the earlier input. Check: one fast web test with the messages facet installed renders a typed user input above the line and an assistant entry that holds a blocking `ask_user` call and its card message; with the card top at the line and 1 px below it the strip shows the question line and not the user's text, and with the card top below the line it shows the user's message.
2. The question row takes the question card's style: the sender as the card names it, the same accent fill, edge and label classes as that sender's message card, a 14 px question icon in the accent, and one line of the first question's text without Markdown marks; when the card asks no questions, it shows the first line of the message text. Check: one fast web test renders the question line through the messages provider for `@ultimate` and for a branch conversation, with and without a question list; it asserts each sender label, the same accent classes as the sender's message card, the question icon in the accent, and the plain one-line text without marks.
3. A blocking question keeps its row in every state its card renders in: open, including a stopped or timed-out call whose card stays open, answered and dismissed. Check: one fast web test with the messages facet installed renders an open message, a stopped call with its open message, an answered message and a dismissed message; each shows the same question row.
4. A `wait: false` `ask_user` question is skipped: when its card reached the line it does not win the strip. Check: one fast web test with the messages facet installed and an earlier user input, a blocking question card and a later `wait: false` card, all above the line, shows the blocking question row and neither the `wait: false` question nor the earlier input.
5. A blocking `ask_user` call that was refused before any card showed is skipped: its entry does not win the strip. Check: one fast web test with the messages facet installed, an earlier user input, a blocking question card with its message and a later blocking `ask_user` call with an error result and no message, all above the line, shows the question row that has a card and neither the refused call nor the earlier input.
6. The last reached anchor in transcript order wins: a blocking question card followed by a later user input shows the question while the input is below the line, and shows `You` with the input's words once the input reaches the line. Check: one fast web test with the messages facet installed places a blocking question card above the line and a later user input at and then 1 px above the line; it asserts the question row first and then `You` with the input's words.
7. A click on the question row asks the transcript to reveal the question card and keeps showing the question: the click emits `ultimate:reveal-entry` with the shown conversation id, the assistant entry id and the `ask_user` tool call id. Check: one fast web test fires the click handler of the question row, asserts the event payload, and renders the strip again to see the same question.
8. In the branch preview, the question row matches the approved mock at desktop width and at 390 px width: the sender label, the accent fill and hairline edge, the 14 px question icon in the accent, and one line of question text cut with an ellipsis. Check: preview screenshots at both widths of a parked blocking question card seeded by sending @ultimate a prompt that asks it to call `ask_user` and wait, compared with `../assets/ULT-170/mock.png`.
9. In the branch preview, a click on the question row lands the question card directly below the strip: the card's top is 0 to 1 px below the strip's bottom and the strip keeps showing the question. Check: in the same seeded preview, scroll until the question row shows with the card above the line, click the strip, and measure the card's top against the strip's bottom; the strip still shows the question.
10. Today's strip lines, selection, show or hide rule, click event and accessible name, and slot order stay the same for typed user inputs, user messages and answers from the inbox or an answer card, messages and replies from another conversation, subagent instructions and reports, lander reports, automation fires and system inputs, with the strip above the offscreen-question marks. Check: the existing fast web input-strip test cases for those sources, the reading-line selection, the click event and the slot order pass after the change with their assertions unchanged.
11. The documentation describes the rule and the row: the input strip section and core web point list in `docs/extensions/contracts.md` and the input strip section in `docs/extensions/slots.md` state that a blocking `ask_user` question card counts as a turn boundary, that `wait: false` and refused calls do not, the unchanged look and click, and the core web point next to `InputSummary`; the `messages` README also states the sender, accent, icon and text of the row and which calls count. Check: read those three documents; each states these facts.
12. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review by the `refinement-review` subagent of Draft 1, with these results:
- Criterion 6 (wait: false answer) could pass on the base revision and did not check merge order: Fixed. Criterion 6 is now the merge-order check; the wait: false answer behavior stays in Choices.
- Criteria 4 and 5 could pass with an inert provider: Fixed. Both fixtures now include a blocking question card with its message above the line and assert its row wins.
- Criterion 7 mixed the new reveal payload with the preserved accessible name: Fixed. Criterion 7 checks the payload and the kept question; the accessible name is in criterion 10.
- Criterion 8 mixed new look with preserved heights and arrow: Fixed. Criterion 8 names only the new row parts.
- Criteria 8 and 9 did not name the preview fixture: Fixed. Both name a parked blocking question card seeded by sending @ultimate a prompt that asks it to call `ask_user` and wait.
- Criterion 3 tested two of the five states: Fixed. Criterion 3 covers open, stopped call with its open message, answered and dismissed; Approach and Choices use one condition (a blocking call whose message is in the log).
- Criterion 10 said "as on the base revision": Fixed. It says "with their assertions unchanged".
- Documentation gap: No gap. The three documents are in Files with criterion 11.
- Non-goal "document" wording could forbid the documentation edits: Fixed. It says "stored document".
- Too much removed: helper names from Choices, component names from Approach, the mock storage sentence, the repeated skip rule from Choices, the accent-helper name in criterion 2, and the row detail from contracts/slots in criterion 11.
- Card states: fixed above. The point's hook shape is left to the implementer. Compact mode works with the core tool call element; no change.
All checks can be obtained before submission: criteria 1 to 7 are fast web tests that fail before the change, criteria 8 and 9 are preview observations, criterion 10 is the existing regression tests, criterion 11 is a document read, and criterion 12 is the standard review criterion. No end-to-end test is planned. No post-landing check.

Approved by the user on 2026-12-19 in #322022, approving the draft labeled "Draft 1 (unapproved), #322022", with Approve and request implementation.
Rejected: showing the question only while it waits: the user approved the row that stays after the answer.
Rejected: showing the card's message text instead of the first question's text: the user approved the first question's text, with the message text when there is no question list.
Refinement review outcome for Draft 1: all 8 evidence findings fixed; 3 gap notes resolved (the card-state rule uses a blocking call whose message is in the log; the point's hook shape is left to the implementer; compact mode works with the core tool call element); 3 documentation notes applied (the three documents are in Files with criterion 11; the row details live in the messages README; the non-goal says stored document); 6 excess-detail items removed. The full criteria and review are in the Draft 1 note.
The approved mock is attached at ../assets/ULT-170/mock.png with its source at ../assets/ULT-170/mock.html.
No follow-up tasks. No dependency or milestone change. Size: one branch, two modules (core web and extensions/messages).

Implementation, tip 602a51c1c76fb16373fb003475ba84d7a821d6e8. All changed files are in the task Files list plus their tests.

Acceptance evidence:
1. test/web/input-strip.test.ts "shows a blocking ask_user question once its card top reaches the reading line": user input above the line and an assistant entry with a blocking ask_user call and its card; card top line+2 shows the user's text, card top at line and line+1 shows "Approve ULT-170?" and not the user's text. Passes at 602a51c1c.
2. extensions/messages/test/web/input-strip.test.ts "provides a question anchor with the sender, accent, question icon and first question text" and "names a branch question sender as its card does, in the conversation accent": through the messages provision for @ultimate (#7) and branch #14, with and without a question list; asserts labels @ultimate and Fix the flaky test / #14, tint classes equal accentOf (the message card accent fill, edge and tone), lucide-message-circle-question with size-3.5 shrink-0 in the accent name, plain one-line text without Markdown marks, and the first non-blank line of the message text when there are no questions. Passes at 602a51c1c.
3. "keeps the question row in every state its card renders in": delivered open/stopped call with no result, delivered timed-out call with result, answered and dismissed cases each show the same question row and no extension error. Passes.
4. "skips a wait: false ask_user question": earlier user input, blocking question card and later wait:false card all above the line shows the blocking question row and neither the wait:false question nor the user's text. Passes.
5. "skips a refused ask_user call with no card": earlier user input, blocking question card with its message and later blocking ask_user call with an error result and no message, all above the line, shows the blocking question row and neither the refused context nor the user's text. Passes.
6. "picks a later user input over an earlier question once the input reaches the line": card above the line with the later user input below shows the question; input top at line and line-1 shows You with the input's words. Passes.
7. "reveals a question card on a click and keeps showing the question": click emits ultimate:reveal-entry with { conversationId: 7, entryId: 2, toolCallId: 'call-q' }; a second render shows the same question. Passes.
8. Preview observation: scratch branch server running this worktree on 127.0.0.1:4791 with a temporary home (cleaned after the check). Seed: sent @ultimate (#68) the prompt "Call ask_user now with a blocking confirm question whose text is exactly: Approve ULT-170 as ready to implement? Wait for my answer. Do not do anything else." Entry #100 holds the parked ask_user card. Measured strip button: 32 px desktop, 34 px phone at 390 px edge to edge; label @ultimate; classes bg-purple-500/[0.07] and border-purple-500/25; icon class lucide-message-circle-question size-3.5 shrink-0 text-purple-700 dark:text-purple-300; one line "Approve ULT-170 as ready to implement?" cut with truncate; matches ../assets/ULT-170/mock.png. Screenshots: ../assets/ULT-170/preview-desktop.png and ../assets/ULT-170/preview-phone.png.
9. Preview click: before the click the card top was 144.75 px with strip bottom 154 px; after clicking the strip button (Jump to the input), the strip container bottom was 158 px and the card top 158.25 px (delta 0.25 px, within 0 to 1 px), and the strip kept showing "@ultimate Approve ULT-170 as ready to implement?".
10. pnpm test --run test/web/input-strip.test.ts extensions/messages/test/web/input-strip.test.ts at 602a51c1c passes 5 files, 40 tests, with every existing input-strip case and assertion unchanged (the harness gained cards, board and snapshot helpers; existing cases keep their assertions). pnpm test --run test/web/input-strip.test.ts extensions/messages extensions/sidebar extensions/questions passes 29 files, 234 tests.
11. Docs: docs/extensions/contracts.md adds TurnAnchors next to InputSummary and the input strip section states the turn-boundary rule, wait:false and refused exclusion, unchanged look and click, and the core point; docs/extensions/slots.md input strip section states the same rule and unchanged look/click; extensions/messages/README.md states the sender, accent, question icon, text, and which ask_user calls count.
12. Review below is APPROVED on tip 602a51c1c.

Drift: none. All changed files are in the task Files list or serve the task as tests.

Review, #326768, range 6ca0331ee..602a51c1c: APPROVED
- [P3] reachedInput is now only used by tests, web/src/app/input-strip.tsx:79: no change: kept exported so the existing direct reading-line regression cases pass with unchanged assertions.
- [P3] questionInput repeats the accent rule of useAccentOf, extensions/messages/web.tsx:179: no change: the loop needs one hook-free accent choice for several messages, and cards.tsx is outside the task Files list.
- [P3] useReachedStep measures layout twice per render, web/src/app/input-strip.tsx:178: no change: useSyncExternalStore needs a snapshot and the component needs the selected step; the reads are cheap and the previous hook also measured twice.
- [P3] messages.find runs per ask_user block, extensions/messages/web.tsx:219: no change: the log is bounded and ask_user calls are few.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T16:59:00Z

---

Landing audit #327151 checked 602a51c: passed.
- Criterion 1: met. Commit 602a51c1c adds the core test 'shows a blocking ask_user question once its card top reaches the reading line': with the card top at line+2 the strip shows the user's text, and at line and line+1 it shows 'Approve ULT-170?' and not the user's text. The task notes record it passing.
- Criterion 2: met. The messages tests 'provides a question anchor with the sender, accent, question icon and first question text' and 'names a branch question sender as its card does, in the conversation accent' assert the labels @ultimate and 'Fix the flaky test' / #14, the accentOf fill, edge and name, the MessageCircleQuestionIcon with size-3.5 in the accent, and the plain one-line text without marks, with and without a question list. The task notes record them passing.
- Criterion 3: met. The core test 'keeps the question row in every state its card renders in' covers delivered with no result, delivered with a timed-out result, answered and dismissed, and each shows the same question row with no extension error. The task notes record it passing.
- Criterion 4: met. The core test 'skips a wait: false ask_user question' places an earlier user input, a blocking card and a later wait: false card above the line and shows only the blocking question row. The task notes record it passing.
- Criterion 5: met. The core test 'skips a refused ask_user call with no card' places a blocking card with its message and a later call with an error result and no message, and shows only the blocking question row. The task notes record it passing.
- Criterion 6: met. The core test 'picks a later user input over an earlier question once the input reaches the line' shows the question while the input is below the line, then You with the input's words at the line and 1 px above it. The task notes record it passing.
- Criterion 7: met. The core test 'reveals a question card on a click and keeps showing the question' fires the click, asserts ultimate:reveal-entry with { conversationId: 7, entryId: 2, toolCallId: 'call-q' }, and renders the same question again. The task notes record it passing.
- Criterion 8: met. The task notes record the preview observation on the branch worktree server for a parked blocking question at desktop and 390 px widths, with the label, 32 px and 34 px heights, accent fill and edge, question icon and one-line cut text, compared with mock.png. The screenshots preview-desktop.png and preview-phone.png are in the ledger assets folder.
- Criterion 9: met. The task notes record the preview click measurement: after clicking the strip the card top was 158.25 px against a strip bottom of 158 px, and the strip kept showing the question.
- Criterion 10: met. The task notes record the passing runs of test/web/input-strip.test.ts and extensions/messages/test/web/input-strip.test.ts plus sidebar and questions at commit 602a51c1c. The diff removes no existing assertion from either input-strip test file.
- Criterion 11: met. The diff to docs/extensions/contracts.md, docs/extensions/slots.md and extensions/messages/README.md states that a blocking ask_user card is a turn boundary, that wait: false and refused calls are not, the unchanged look and click, the TurnAnchors point next to InputSummary, and the row's sender, accent, icon and text.
- Criterion 12: met. The notes hold 'Review, #326768, range 6ca0331ee..602a51c1c: APPROVED', which ends at the submitted tip 602a51c1c; the review holds four P3 findings and no P0 to P2 finding.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as fc3ccffaeadc5d2bbd19a9fb5a93a8b5c975dd38 on ulti-agent-main (#24069), 2 commits.

The input strip now shows a blocking ask_user question card from its top at the reading line onward, through the new core web point TurnAnchors that the messages extension fills for a blocking call whose message is in the log. The strip keeps its look, place, reading-line rule and accessible name, skips wait: false and refused calls, and reveals the card with its tool call id on a click. Fast web tests prove criteria 1 to 7 and the unchanged existing input-strip cases, the three documents describe the rule and row, and a code review covers the tip with only P3 findings. The preview checks ran on a scratch branch server with a temporary home, and the screenshots are kept in the ledger assets.
<!-- SECTION:FINAL_SUMMARY:END -->

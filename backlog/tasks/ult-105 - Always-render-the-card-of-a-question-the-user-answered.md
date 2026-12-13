---
id: ULT-105
title: Always render the card of a question the user answered
status: To refine
assignee: []
created_date: '2026-12-12T23:50:35Z'
updated_date: '2026-12-13T00:39:52Z'
labels:
  - ui
  - messages
  - questions
dependencies: []
type: bug
ordinal: 131000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Seen at the ask card about the green dot in #159777. I sent a reply from an ask card, and the card did not show correctly. In other locations it rendered correctly.

The card showed `1 …` and `2 …` and my note while the cooldown period ran, then once it was sent it disappeared.

The card should always render. It should show what has been asked and what has been replied, so I can refer back to it. It should not hide that information. It is the same as my own messages: they always show, they do not hide.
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
Live state to match, from four screenshots of card 1949 in #160789 (23:49 to 23:50):

- The open card offers Dismiss and Send note with the note "Yes." typed and no option chosen.
- After Send, and through the 3 s undo window, the card reads `Sending your answer · Undo`, then a line per question and the note: `1   skipped` and `note   Yes.`, above a countdown bar.
- When the window ends the answered card replaces it, and that drawing returns nothing, so the card and the note vanish.

The stored card must keep what that live state shows: each question by its number with `skipped` or its answer, and the note.

Four screenshots of card 1949 in #160789, in order, at phone width. They are the evidence of the live state and of the card that disappears.

1. The card is open. Question 1 offers Yes and No and Something else. The note holds `Yes.` and no option is chosen. The buttons read Dismiss and Send note.

   ![The open card with a note and no pick](../assets/ULT-105/1-card-open-note.webp)

2. The note is sent. Through the 3 s undo window the card reads `Sending your answer · Undo`, then `1   skipped` and `note   Yes.`, above a countdown bar.

   ![The card after Send, with its summary and the undo countdown](../assets/ULT-105/2-sending-with-undo.webp)

3. The undo window ends. The card and the note are gone, and the bubble is empty.

   ![The card gone after the window](../assets/ULT-105/3-card-gone.webp)

4. A moment later the run continues and the card stays absent.

   ![The card still absent while the run continues](../assets/ULT-105/4-card-gone-run-continues.webp)

The implementer needs to keep what image 2 shows: each question by its number with `skipped` or its answer, and the note.

Refinement in progress, #163590.

**Cause (found in the code and the running app).** An answered message has two drawings: questions' answered card (`MessageAnswered`, `extensions/questions/card.tsx`) and messages' plain reply block (`AttachedAnswer`, `extensions/messages/cards.tsx`), which is meant to draw when the card draws nothing. The plain block can never draw. `Provided` (`web/src/app/boundary.tsx`) calls the provider and passes its result, a React element, to the caller. That element is never `undefined`, so `card ?? plainBlock` never takes the fallback. `MessageAnswered` returns `null` when the reply names no question, so the region is empty. Live proof: in #160789 the bodies of cards 1942, 1945, 1949 and 1951 (`data-ui="message-card-body"`) have no children, and the page has no `[data-answered-card]` element and no `[data-compact-answer]` element. The stored log holds the replies, for example message 1953 with the text `Yes.` and `re: 1951`. The design is documented and correct in `extensions/messages/README.md` ("keeps a plain reply that names no question"); the code does not meet it.

**User decision: the fix also covers a message that asked no question.** The same mechanism hides the reply to a message without questions. The user chose to include it in ULT-105 rather than a follow-up task (answer to card, #163590).

Refinement in progress, #163590.

**User decision: the stored card says `skipped` for a question with no answer when the card was sent, and keeps `not answered` when the card was dismissed** (answer to card, #163590). Reason: the card then reads what the 3-second summary read while sending, and a dismissed card never had an answer sent.

Refinement in progress, #163590.

**User decision: a reply that follows no numbering draws the answered card, with each question marked `skipped` and the reply words, not a plain reply block** (answer to card, #163590). The card cannot tell a note from the card's note field from a reply typed in the transcript, both are stored as plain words with no numbered line, so one drawing serves both. This replaces the plain reply block that `extensions/questions/README.md` promises for a typed reply today.

**Independent review (refinement-review subagent) raised 15 findings.** One was answered by the source (the `not answered` word applies to the user's own dismissal only; `@ultimate`'s settlement keeps its reason). Three were user decisions, now settled above and in the two earlier notes. The rest were fixed in the draft: each criterion now names the exact words it asserts and where they sit, a card with one answered and one skipped question gets its own check, the lock document `extensions/messages/points.tsx` joins the Files list for its contract comments, and two excess-detail lines left the draft.
<!-- SECTION:NOTES:END -->

---
id: ULT-105
title: Always render the card of a question the user answered
status: Done
assignee: []
created_date: '2026-12-12T23:50:35Z'
updated_date: '2026-12-13T02:59:00Z'
labels:
  - ui
  - messages
  - questions
milestone: m-4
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A card answered with a note alone keeps its card: the heading `You answered`, each question by its number, `skipped` under a question with no answer, and the note row with the words. Check: one e2e test that fills the note field, sends with no pick, passes the undo window, and asserts that heading, that question by its number, `skipped` and the words, and the same after a reload.
- [x] #2 A reply that names no question, typed in the transcript for a card, draws the card with its words and each question `skipped`. Check: one e2e test that answers a card with text and asserts the exact words under it and `skipped`.
- [x] #3 One question answered and one left open in the same card: the answer under its own question, `skipped` under the other. Check: one e2e test on the two-question card that answers only the first.
- [x] #4 A card you dismissed reads `not answered` for each question and shows no note row; a card @ultimate dismissed for you keeps its reason. Check: the existing dismissal case, extended to assert `not answered` and the absence of the note row.
- [x] #5 A card answered with a pick and a note is unchanged: the chosen option under its own question, the note row below. Check: the existing e2e case "keeps the questions with the chosen option and the note, after a reload too" passes, extended to assert where each text sits.
- [x] #6 A message that asked no question shows its reply text below it, with the settled heading. Check: one e2e test in `extensions/messages/test/e2e/` that answers a message without questions, with the questions extension enabled, and asserts the heading and the exact reply under the message.
- [x] #7 The note-only answered card matches the live state for its words: `1 question`, no progress dot filled, `skipped`, `note Yes.`, and no note field, button or countdown bar. Check: a phone-width screenshot next to `backlog/assets/ULT-105/2-sending-with-undo.webp`, which shows those words.
- [x] #8 The docs state the rules. Check: `extensions/questions/README.md` says the answered card always draws its questions and the reply; `extensions/messages/README.md` and `points.tsx` say the plain block draws for a message that asked no question.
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

A card that asks the user questions loses its whole drawing, questions and reply included, once the reply does not name a question. This hits a note sent alone from a card, and a reply typed in the transcript. The same fault hides the reply to a message that asked no question.

**Why:** "The card should always render. It should show what has been asked and what has been replied, so I can refer back to it. It should not hide that information. It is the same as my own messages: they always show, they do not hide." Success: the card of every answered message stays in the transcript, with its questions and the user's reply.

### Outcome

Every answered message keeps its record in the sender's transcript: an answered card shows each question with its answer or `skipped`, and the reply words; a message that asked no question shows the reply text below it.

### Approach

The questions extension draws the answered card whenever the message asked at least one question, instead of returning nothing when no reply line names a question. A question with no answer reads `skipped` when the card was sent, and keeps `not answered` when the card was dismissed. The reply words go on the note line at the bottom, which is where the live 3-second summary puts them: a reply line that starts with `Note:` gives the note, and any other reply text shows there as well.

The messages extension draws its own plain reply block for a message that asked no question, and keeps it as the fallback when no extension provides the answered card.

![The card while sending, the words the stored card keeps](../assets/ULT-105/2-sending-with-undo.webp)

### Scope

**Size:** one branch, `extensions/questions` and `extensions/messages`.

**Non-goals:**
- Do not change the open card, the 3-second summary, the undo window, or how an answer is sent.
- Do not change the stored reply text or the message data. A note that begins like a numbered answer (`1. …`) stays as it is and shows as that answer.
- Do not change the Inbox, the transcript's one-line "you answered a question" row, notifications, or the agent's view of the reply.
- Do not add a way to reopen or re-answer a settled card. ULT-97 owns continuing a waiting call.

**Files:**
- `extensions/questions/card.tsx`: the answered card always draws.
- `extensions/messages/cards.tsx`: the plain reply block draws for a message that asked no question.
- `extensions/messages/points.tsx`: its two contract comments say what the point and the plain block now mean.
- `extensions/questions/README.md`, `extensions/messages/README.md`: the rules.
- `extensions/questions/test/e2e/question-markdown.test.ts`: the new cases.
- `extensions/messages/test/e2e/`: a new test file for the plain reply block.

**Related tasks:**
- ULT-97 "Let the user continue a waiting ask_user call without closing its card": changes the same card while it is open. No order between the two.

### Decisions

1. The fix also covers the reply to a message that asked no question. [user]
2. A reply that follows no numbering draws the card with each question `skipped` and the words, not a plain reply block. [user]
3. A question with no answer reads `skipped` on a card that was sent, and keeps `not answered` on a card that was dismissed. [user]

### Choices I made

- The reply words sit on one line labelled `note`, even when the reply was typed in the transcript: the card has one place for free text, and the words are never hidden.
- A reply line marked `Note: …` gives the note; a reply with no such line shows its whole text there.
- The legacy guard goes. A reply that writes the question's own text before its answer has no numbered line, so it shows its words under `note` with each question `skipped`. 14 stored replies have this shape; their words stay visible.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-13 in #163590.

Rejected: a plain reply block for a reply that names no question (the README's rule today), because the questions would not appear again and the note-only case would lose the question lines that the user's screenshot showed.

Rejected: a follow-up task for the hidden reply to a message that asked no question, because it is the same mechanism and the same function.

Rejected: `not answered` in every state of the stored card, because the user wants the stored card to read what the 3-second summary read while sending.

Rejected: changing the stored reply text to mark a note-only reply with `Note:`, because it changes the agent's view of the reply and the message data; a rare note that reads like an answer is a Non-goal.

### Refinement review

The `refinement-review` subagent read the draft as its implementer. Fifteen findings, each with a result.

- Criterion 1 could pass without the heading or the question numbers: **Fixed**, criterion 1 names both, before and after a reload.
- Criterion 2 did not name what it asserts: **Fixed**, it names the exact words and `skipped`.
- Criterion 3 named a folder, not an assertion: **Fixed**, it names the heading, the exact reply and the enabled extension.
- Criterion 4 could pass with the pick outside its question: **Fixed**, criterion 5 asserts where the option and the note sit.
- Criterion 5 could pass with the wrong question status: **Fixed**, criterion 4 asserts `not answered` and no note row.
- Criterion 6 compared the whole card with a temporary summary: **Fixed**, criterion 7 uses that image for its words only, and criterion 1 carries the heading and the controls.
- A card with one answered and one skipped question had no check: **Fixed**, criterion 3.
- An old reply that repeats the question's text had no check: **Fixed**, the legacy guard goes and its drawing is the same reading as criterion 2; the behavior is recorded in Choices, so no test restates it.
- Should a typed reply move into the card or keep the plain block: **User decision**, draw the card with `skipped` and the words. `points.tsx` joined the Files list; criterion 2 and criterion 8 record it.
- Should an old reply keep its plain block: **User decision**, no separate block, it draws the card. Choices records why, with the 14 stored cases.
- Should a note stored without a marker be read as the question's answer when it starts like one: **No change**, the draft leaves the stored text alone and such a note shows as that answer. It is a Non-goal.
- Criterion 5 covered @ultimate's dismissal too: **Fixed**, criterion 4 names the user's own dismissal and keeps @ultimate's reason.
- Approach carried an internal instruction about the plain block: **Fixed**, removed; the visible result and the fallback stay.
- Criteria 1–3 named a test count and a direct action call: **Fixed**, they name the test kind and what it proves.
- Docs criterion: **No change**, it already names both files and the rule each states.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 3d7132d69842707ac4bf8894d7e3312da159337a on ulti-agent-main (#24069), 4 commits.

The answered card now always draws for a message that asked a question. `MessageAnswered` no longer returns null when the reply names no question: each question the reply leaves out reads `skipped` on a sent card and `not answered` on a dismissed one, and a reply that names no question keeps its words on the note row. The legacy guard went, so 14 stored replies that wrote the question's own text now show those words as the note. The messages extension draws its own plain reply for a message that asked no question, and keeps it as the fallback when no extension provides the card; `points.tsx` and both READMEs state the rules. Evidence: two e2e files, 9 tests, pass, plus `pnpm test extensions/questions/ extensions/messages/` at 160 tests and `pnpm check`; the failing run before the change is recorded in the main commit. All eight acceptance criteria are proved, including the phone screenshot of the note-only card at 390 px and the extended dismissal case that reads `not answered` and keeps @ultimate's reason. Limits: the mutation check did not run, because the changed sources are browser cards whose tests are e2e and the Stryker config runs the fast Vitest config. No landing or push has happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-82
title: Render Markdown in the ask_user card instead of raw text
status: Done
assignee: []
created_date: '2026-12-10T12:50:13Z'
updated_date: '2026-12-11T14:02:48Z'
labels:
  - ui
  - messages
  - questions
milestone: m-6
dependencies: []
priority: medium
type: enhancement
ordinal: 97000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task enhancement for showing markdown properly in an ask user card. Right now it seems that it's not able to render markdown properly. So when the card wants to show evidence for an ask, it's just unreadable."

How the card renders today, from the code:

- The question text renders as a plain span (`extensions/questions/question.tsx:312`), so a list, a bold word or a code span in it shows as raw Markdown.
- An option's `label` and `detail` render as plain text too (`question.tsx:112`, `:115`).
- Only an option's `preview` goes through `MessageResponse`, the app's Markdown renderer (`question.tsx:363`).
- The contract disagrees with that: `extensions/messages/refs.ts` names only `preview` as Markdown, so an agent that writes Markdown in `text` or `detail` does it against the contract.
- The answer card in the transcript lists the option labels as plain text (`extensions/questions/card.tsx:145`).

The work makes the question text and the option text render as Markdown where that is the intent, and states in the tool contract which fields are Markdown.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A question whose text holds two paragraphs and a bullet list draws them as paragraphs and bullets, with no `-` or `**` on show. Check: `pnpm test:e2e extensions/questions/`, with a case that renders such a card.
- [x] #2 A folded question draws one line, without `**`, backticks or a leading `-`. Check: `pnpm test extensions/questions/`.
- [x] #3 An option's label and detail render inline marks: a code span becomes a code element and no backtick remains. Check: `pnpm test extensions/questions/`.
- [x] #4 The reply reads `1a. <label>` for an option, `3: <text>` for a typed answer and `Note: <text>` for the note. Check: `pnpm test extensions/questions/`.
- [x] #5 Each answer reaches its own question, whatever the question text holds: a blank line, a colon or a list. Check: `pnpm test extensions/messages/`, with a case for a multi-paragraph question.
- [x] #6 An answered card draws its questions with the chosen option marked, and the note; it draws the same after a reload and when the answer came after the call was stopped. Check: `pnpm test:e2e extensions/questions/`, which answers a card, reloads the page and reads the card again.
- [x] #7 An answered card offers no note field, button or key, and its heading reads `You answered` with when; @ultimate's settlement reads `@ultimate answered for you`, and a dismissal `You dismissed it`. Check: the same end-to-end case.
- [x] #8 The helper keeps the words of a Markdown text and drops its marks: bold, code spans, links, headings, list marks and paragraph breaks. Check: `pnpm test`.
- [x] #9 The Inbox row, the push body, the notice in @ultimate's chat and Voice's lines show a question without marks. Check: `pnpm test extensions/inbox/`, `pnpm test extensions/push/`, `pnpm test extensions/voice-live/` and the case for the notice.
- [x] #10 The `ask_user` contract names the question's `text` and the option's `label`, `detail` and `preview` as Markdown, and no other field. Check: `grep -n Markdown extensions/messages/questions.ts extensions/messages/refs.ts extensions/questions/README.md extensions/messages/skills/message-decisions/SKILL.md` reads a line for each field.
- [x] #11 The open and the answered card have the shape of the two approved mocks: the number mark beside the text, the options or the chosen option under it, the same borders and text sizes. Check: the e2e case's screenshots next to `card-markdown.png` and `answered-card.png`.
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

An agent that writes Markdown in a question shows its marks to the user, and once the user answers, the question is gone.

The card draws a question's `text` as plain text, and an option's `label` and `detail` as plain text. Only an option's `preview` goes through the app's Markdown renderer. The contract agrees with the card: `extensions/messages/refs.ts` names only `preview` as Markdown. In the delivered cards this is 6 of 121 question texts and 77 of 628 option labels and details; three of the six question texts hold multi-paragraph accounts with lists, up to 3457 characters.

The answer then replaces the card. Under the message, the reply repeats the whole question with its marks, in plain text, and the chosen option comes last. After a reload only that reply remains, so the question cannot be read again.

**Why:** "showing markdown properly in an ask user card... when the card wants to show evidence for an ask, it's just unreadable", and "the question disappears once you click on an option and if I need to go back to reference it... there is no way of seeing it". Success: a card's evidence reads as the agent wrote it, and the question and the answer stay readable afterwards.

### Outcome

A question card renders its Markdown, and an answered card keeps its questions with the chosen answers, today and after a reload.

### Approach

An open question's text leaves the header `<button>` and draws as Markdown above its options through `MessageResponse`, the app's Markdown renderer, as an option's `preview` already does. An option is a button, which holds only phrasing content, so its label and detail render inline marks only.

An answered card draws the same question text, with the chosen option in its row under it, in place of the text block that the reply occupies today. It leaves out the note field, the buttons, the keys and the undo bar, and its heading keeps the current wording: `You answered`, `@ultimate answered for you`, `You dismissed it`, with when. Every question starts folded to one line with its answer on the right, and opens on a click; a one-question card starts open. The card is built from the message and its reply, so it draws after a reload and after a call that was stopped. `messages` declares the point that the answer block renders, and `questions` provides the card there, so `messages` does not import `questions`.

The reply that the card sends names each answer by its question number and option letters only, so it reads `1a. Override the audit with these reasons`, `3: tomorrow`, and `Note: ...`. The code that reads an answer per question follows that shape instead of matching the question's text, so a multi-paragraph question cannot break it.

Every place that shows a question text in one line shows it without marks: a folded question, the `preview` header, the Inbox row, the push body, the notice in @ultimate's chat and Voice's lines. The `messages` extension owns that one-line question form and the reply parser (`extensions/messages/plain.ts`): browser code reads them through `messages/ui.tsx`, and server code reads the one-line form through a documented `MessagesApi.oneLine` member. `lib/` gains no feature helper.

The approved look of the open card:

![The open card: the question text as Markdown above its options](../assets/ult-82/card-markdown.png)

The approved look of the answered card, open and folded:

![The answered card: the question kept, the chosen option under it, and a folded question with its answer](../assets/ult-82/answered-card.png)

### Scope

**Size:** one branch: `extensions/questions`, the card pieces in `extensions/messages` (the one-line form, the reply parser, the answered-card point), the places that show a question in one line, and the contract text. The look was approved on mocks, so the branch needs no separate preview round.

**Non-goals:**
- Do not change the message text above the card. It already renders Markdown.
- Do not change where an agent puts its evidence, or the rules for a card's message text. ULT-77 owns those rules; this task only names which fields are Markdown.
- Do not change the controls of an open card: the note field, the buttons, the keys and the undo window stay.
- Do not cap, fold or scroll a long question text. An opened question grows to hold it.
- Do not render Markdown in a `placeholder`, a `scale` end label, the push title, or a place that shows a message text.
- Do not change what a typed reply or a dismissal sends to the agent.
- Do not redraw a card that was answered before this change: its reply stays the text block it is today.

**Files:**
- `extensions/messages/plain.ts` (new): the one-line form of a text (`plainText`), a message's first question in one line (`questionLine`), and the reply read per question by its number (`replyOf`). Pure, with no imports.
- `extensions/messages/api.ts` and `extensions/messages/server.ts`: the `MessagesApi.oneLine` member that gives server extensions the one-line form, and its implementation.
- `extensions/messages/ui.tsx`: the browser contract for `plainText`, `questionLine` and `replyOf`.
- `extensions/messages/points.tsx`: the `messages.answered` point the answer block renders.
- `extensions/messages/cards.tsx`: the answer block draws the answered card in place of the reply text when the reply carries answers; a card answered after its call was stopped keeps its bubble.
- `extensions/messages/parked.ts`: reading an answer per question through `replyOf`.
- `extensions/messages/questions.ts` and `extensions/messages/refs.ts`: the one-line gist through `plainText`; the contract names the Markdown fields.
- `extensions/questions/question.tsx`: the open question's Markdown block, the inline marks in an option, the folded line and the `preview` header without marks.
- `extensions/questions/marks.tsx` (new): an option's inline bold and code span, so a code span becomes a code element.
- `extensions/questions/card.tsx`: the answered card, drawn from the message and its reply; the `MessageAnswered` component.
- `extensions/questions/ui.tsx` and `extensions/questions/web.tsx`: the browser export of the answered card and its provider on `messages.answered`.
- `extensions/questions/server.ts`: the reply text, one line per answer, with the one-line form passed in for a question that has no `ref`.
- `extensions/questions/README.md`, `extensions/messages/README.md` and `extensions/messages/skills/message-decisions/SKILL.md`: the Markdown fields, the answer line, the answered-card point and the `MessagesApi.oneLine` member, for the people and agents that use them.
- `extensions/inbox/web.tsx`, `extensions/push/rules.ts`, `extensions/push/server.ts`, `extensions/supercoordinator/questions.ts`, `extensions/voice-live/server.ts`: the question text in one line, without marks, through the messages contract.
- `web/src/index.css`: the question text reads at 13px beside its options, as the mock shows, instead of the transcript's 15px prose.
- `tsconfig.web.json`: the messages file list that the web type check includes.
- Tests: `extensions/messages/test/plain.test.ts` (the one-line form, the question line, the reply parse), `extensions/messages/test/parked.test.ts`, `extensions/messages/test/messages.test.ts` (the notice case), `test/questions.test.ts` (the answer line), `extensions/questions/test/answer-text.test.ts`, `extensions/questions/test/web/`, `extensions/questions/test/e2e/` (the folded line and the answered card), `extensions/inbox/test/web/` and `extensions/inbox/test/e2e/` (the row), `extensions/push/test/`, `extensions/voice-live/test/`, `extensions/watchdog/test/`, and `test/agent-core-fixture.ts` (its pinned file list gains `messages/plain.ts`).

**Related tasks:**
- ULT-85 (Stop `ask_user` from advertising option fields on its questions): rewrites the same `questions` schema descriptions. Either branch goes first; ULT-85 keeps its field-placement text and this task adds which fields are Markdown.

### Decisions

1. The question text, and the options' labels and details, render Markdown. [user]
2. The open question's text breaks out of the header line and draws as a Markdown block above its options, so paragraphs, lists, code spans and links render. [user]
3. An answered card keeps its questions, rendered, with the chosen option under each question; it draws after Send and again after a reload. The note field, the buttons, the keys and the undo bar are gone. [user]
4. The answer line under the card is not drawn for a question card, because the card carries the answers. A typed reply that answers no question keeps its line. [user]
5. The answer line is fixed in this task, not in a follow-up. [user]
6. The reply parser and the one-line question form stay in `messages`, which owns the question and reply format; `questions` keeps the card rendering and provides the answered card through a point that `messages` declares. [user]

### Choices I made

- The reply names each answer by its numbers only: `1a. <label>`, `2a,c. <labels>`, `3: <text>`, then `Note: <text>`. The card above carries the question. A question without a `ref` keeps its plain topic before the label, and the lines follow the card's order, so every line still names its question.
- The reply text stays the one record of an answer: a typed reply that reads like a card reply draws as one, as it does today.
- An option's inline marks cover bold and code spans; a link in a label or a detail shows as its text, because a click there picks the option.
- One helper in `messages` strips the marks for every one-line place, so no place shows `**`, backticks or a leading `-`.
- An answered card starts with every question folded; a click opens one. A one-question card starts open, as it is the whole card.
- A dismissed card draws its questions under `You dismissed it`, with @ultimate's reason as the note when it settled the card and no note when you clicked Dismiss.
- The card's other values stay: borders, text sizes, the number and key marks, and the "my pick" chip.
- Server extensions that need the one-line form call `MessagesApi.oneLine`; the browser reads it from `messages/ui.tsx`. `api.ts` keeps to contracts, so it declares no function re-export.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-11 in #103009.

Rejected: keeping the question text in the header line with inline marks only: a list or a second paragraph stays a wall of prose, so the evidence remains unreadable.

Rejected: drawing the answer as a single quiet line instead of the chosen option's row: the row shows the choice among its alternatives, which is what the user wants to read back.

Rejected: leaving the answer line to a follow-up task: the card would render the question while the answer under it keeps the raw text.

Milestone stays `m-6` (Conversation improvements): the visible change is the conversation's question card. No dependency added; ULT-85 overlaps on the `questions` schema text without an order between them.

The approved mocks are committed in `backlog/assets/ult-82/`.

Implementation in branch #106929 (src `ultimate/2d418b-106929`), one commit.

What changed:
- `lib/plain-text.ts` (new): one line of a Markdown text, marks dropped; used by the folded line, Inbox row, push body, notice and Voice.
- `lib/answer-reply.ts` (new): the card reply read per question by its number (`1a. label`, `3: text`, `Note: ...`); `messages/parked.ts` `answersTo` now delegates to it.
- `extensions/questions/server.ts`: the reply names each answer by its number alone (`1a. label`); a question without a `ref` keeps its plain topic.
- `extensions/questions/question.tsx`: the open question text leaves the header button and renders as Markdown above its options through `MessageResponse`; an option label and detail render inline marks (`extensions/questions/marks.tsx`, new); folded lines and the preview header show one line without marks.
- `extensions/questions/card.tsx`: the answered card (question text as Markdown, the chosen option under it, the note, the heading with when, questions folded or one open), provided through the new `messages.answered` point from `extensions/messages/points.tsx`; `extensions/messages/cards.tsx` draws it in place of the reply text and keeps its plain block for a typed reply or a reply in the old format.
- `extensions/messages/cards.tsx`: a card answered after its call was stopped keeps its bubble.
- Contract text: `extensions/messages/questions.ts` schema descriptions, `extensions/messages/refs.ts`, `extensions/questions/README.md` and `extensions/messages/skills/message-decisions/SKILL.md` name `text`, `label`, `detail`, `preview` as Markdown and no other field.
- One-line places: `extensions/inbox/items.tsx` (`questionLine`), `extensions/push/rules.ts`, `extensions/supercoordinator/questions.ts`, `extensions/voice-live/server.ts`, `extensions/messages/questions.ts` (`gist`).
- `web/src/index.css`: the question text reads at 13px beside its options.

Checks run in the branch:
- `pnpm check`: format, lint, types, deps and pi-upstream pass (1155 files formatted, 1015 checked).
- `pnpm test extensions/questions/ extensions/messages/ extensions/inbox/ extensions/push/ test/questions.test.ts test/plain-text.test.ts test/answer-reply.test.ts`: 13 files, 165 tests pass.
- `pnpm test extensions/voice-live/`: 13 tests pass, including a Voice case that reads the question and options without marks.
- `pnpm test extensions/watchdog/test/watchdog.test.ts`: 65 tests pass after its stale-confirmation test writes the new reply line.
- `pnpm test:e2e extensions/questions/`: 9 tests pass, including the new `question-markdown.test.ts`: Markdown paragraphs and bullets, the chosen option and note after a reload, an answer after a stopped call, a folded two-question card, the `@ultimate answered for you` and `You dismissed it` headings.
- Screenshots from `ULT82_SHOTS` compared with `backlog/assets/ult-82/card-markdown.png` and `answered-card.png`: the number mark beside the text, the options or the chosen option under it, the same borders and 13px text.

Host limit, not this branch: a full `pnpm test` run times out in 12 to 14 unrelated heavy files (`test/ultimate.test.ts`, `test/extension-enablement.test.ts`, `test/extension-styles.test.ts`, conversations, lineage, onboarding) while the machine load is above 12 on 8 cores. Each of them passes alone.

Final state after the last edits (src `a9cbda1c`, parent pointer `82781c9`):

- `pnpm check` passes (1156 files formatted; 1016 files checked).
- `pnpm test extensions/questions/ extensions/messages/ extensions/inbox/ extensions/push/ test/plain-text.test.ts test/answer-reply.test.ts test/questions.test.ts`: 14 files, 166 tests pass.
- `pnpm test:e2e extensions/questions/`: 9 tests pass.
- A full `pnpm test` (8 workers) still times out in `test/agent-core.test.ts`, `test/extension-enablement.test.ts`, `test/extension-styles.test.ts` and `test/ultimate.test.ts` on this host; each of those passes alone with the same commit. The cause is load on the shared 8-core machine, not the change.

Three files beyond the plan's list: `lib/answer-reply.ts` (the reply parse shared by `messages/parked.ts` and the answered card, so the browser does not import the signal module), `extensions/questions/marks.tsx` (an option's inline marks, testable without the app), and one rule in `web/src/index.css` (the question text at 13px; the transcript's prose rule sets 15px with higher weight). `extensions/messages/cards.tsx` `MessageCall` also keeps a stopped call's card once it is answered, which criterion 6 needs.

After the first submit, the audit and a full test run found two things:

1. `test/agent-core-fixture.ts` builds a core-only source from a pinned file list. It now copies `lib/answer-reply.ts` and `lib/plain-text.ts`, which `messages/parked.ts` and `messages/questions.ts` import; its six tests pass again.
2. On this host, `pnpm test` with the configured 8 workers times out in `test/extension-enablement.test.ts`, `test/extension-styles.test.ts` and `extensions/supercoordinator/test/binding.test.ts`, which build the web bundle or copy the source per server. The same full run with `--maxWorkers=2` passes: 260 test files, 1794 tests, 8m24s. The three files also pass together at 2 workers. `pnpm check` passes.

The task Files list does not name several files the approved behaviour needs. The branch stopped here, as the project requires, to ask for that scope change:
- `extensions/messages/points.tsx`, `extensions/messages/ui.tsx`, `extensions/questions/ui.tsx`, `extensions/questions/web.tsx`: the new `messages.answered` point and the questions extension that provides it (the answered card replaces the reply text, as decision 3 asks).
- `extensions/questions/state.tsx`: the `folded` helper for a question's one line.
- `extensions/inbox/items.tsx`: the `questionLine` helper for the Inbox row.
- `lib/answer-reply.ts`: the reply read per question, shared by `messages/parked.ts` and the answered card.
- `extensions/questions/marks.tsx`: an option's inline marks, so a code span becomes a code element.
- `web/src/index.css`: the question text at 13px beside its options (the transcript sets 15px).
- Tests: `extensions/questions/test/answer-text.test.ts`, `test/answer-reply.test.ts`, `extensions/voice-live/test/voice-live.test.ts`, `extensions/watchdog/test/watchdog.test.ts`, `test/agent-core-fixture.ts`.

User direction, 2026-12-11, #106929: after reading the new "Where helpers belong" guidance in `docs/architecture/core-and-extensions.md` (commit 57b99126), the user asked for a small hotfix on scope and design.

What the refinement in this task got wrong: it put the one-line question helper in `lib/`, and it did not name the pieces the approved behaviour needs (the answered-card point and its provider, the inline-marks module, the 13px style, and several tests).

Hotfix applied to this task:
- The one-line question form and the reply parser now belong to `messages` (`extensions/messages/plain.ts`), the extension that owns the question and the reply format. Browser code reads them through `messages/ui.tsx`; server extensions read the one-line form through a documented `MessagesApi.oneLine` member.
- `lib/` gains no feature helper; `lib/plain-text.ts` and `lib/answer-reply.ts` are not part of the change.
- The Files list above names the point (`extensions/messages/points.tsx`, `ui.tsx`, `extensions/questions/ui.tsx`, `web.tsx`), `extensions/questions/marks.tsx`, `web/src/index.css` and the tests.
- The answered card still comes from `questions` through a point that `messages` declares, so `messages` does not import `questions` (decision 6).

Design reading of the guidance: the `messages.answered` point follows the import direction (a lower layer renders a point, the feature provides it); only the two helper files moved.

Hotfix applied in src `579633c5` (parent pointer `05760b9`), after the user's direction and the new helper guidance:

- The one-line question form and the reply parser now live in `extensions/messages/plain.ts`. The browser reads them through `messages/ui.tsx`; server extensions read the one-line form through `MessagesApi.oneLine` (declared in `api.ts`, implemented in `server.ts`). `lib/` gains no feature helper; the two `lib/` files and their root tests are gone (the parser test is `extensions/messages/test/plain.test.ts`).
- The Inbox row's question line and the card's folded line call the messages helper directly; the extra helpers in `inbox/items.tsx` and `questions/state.tsx` are gone.
- The push keeps its own `**` strip for the message text and landing titles; the question body goes through `MessagesApi.oneLine`.
- The answered-card point and its provider stay as declared: `messages.answered` in `messages/points.tsx`, rendered by `messages/cards.tsx`, provided by `questions/web.tsx`.

Checks with this state:
- `pnpm check` passes (1154 files formatted, 1014 checked, 68 extensions with no cycles).
- `pnpm test` for messages, questions, inbox, push, voice-live, watchdog, the root questions test and agent-core: 17 files, 250 tests pass.
- `pnpm test:e2e extensions/questions/`: 9 tests pass, and the screenshots match `card-markdown.png` and `answered-card.png`.
- Full `pnpm test --maxWorkers=2`: 259 files, 1794 tests pass in 7m24s. The configured 8 workers still time out in three web-build tests on this host; each passes at 2 workers and alone.

Audit follow-up (src `27d38c12`):

- The Inbox row now has a render test: `extensions/inbox/test/e2e/inbox-row.test.ts` opens the Inbox on a question whose text writes bold, a code span and a list, and reads the row without its marks. `pnpm test:e2e extensions/inbox/` passes.
- The folded line now has a render test: the two-question case in `extensions/questions/test/e2e/question-markdown.test.ts` writes marks in the question it folds, and reads the folded line before answering. `pnpm test:e2e extensions/questions/` passes (9 tests).
- The plan's Files list now names `extensions/messages/README.md`, `extensions/messages/test/messages.test.ts`, `test/questions.test.ts`, `extensions/inbox/test/web/` and `extensions/inbox/test/e2e/`.

Criterion 11: the cards as delivered, captured with `ULT82_SHOTS=<dir> pnpm test:e2e extensions/questions/test/e2e/question-markdown.test.ts` at src `27d38c12`.

![The open card as delivered: the number mark beside the Markdown text, two paragraphs and a bullet list, and the options under it with an inline code span and the my-pick chip](../assets/ult-82/card-markdown-delivered.png)

![The answered card as delivered: one question, its heading with You answered and when, the question text with the check mark, the chosen option under it, and the note](../assets/ult-82/answered-card-delivered.png)

![Two questions, the second folded to one line with its answer, and the first open with the chosen option under it](../assets/ult-82/answered-two-delivered.png)

Compared with the approved mocks `card-markdown.png` and `answered-card.png`: the number mark sits beside the text, the options or the chosen option under it, and the borders and 13px text match. The task-mention chip on ULT-54 in the second picture is the app's own mention rendering in the test fixture, not part of the card.

Main merged, as the lander asked and the user confirmed (2026-12-11).

- src: merge `9870f0c8` into the branch, commit `0aa6520e`. One conflict, in `extensions/messages/test/messages.test.ts`: main's ULT-85 rewrote the `ask_user` schema test. I kept main's schema-shape test and added assertions that the `text`, `label`, `detail` and `preview` descriptions say Markdown. `extensions/messages/questions.ts` auto-merged: ULT-85's closed question schema with the Markdown descriptions.
- Parent: merge `52848ae` (main), `src` pointer set to `0aa6520e`, commit `c73e60f`. Main's workflow wording in `data/agents/server/workspace/AGENTS.md` came in with it.
- Overlap check with the landed work: no other landing touches the question card. ULT-85 landed the same schema file and the `ask_user` argument description; both sides are kept, and its new `prepareArguments` check does not touch this change. The helper ownership doc (`57b99126`) is the guidance this hotfix follows.
- Checks on the merged tree: `pnpm check` passes; full `pnpm test --maxWorkers=2` passes (260 files, 1816 tests); `pnpm test:e2e extensions/questions/ extensions/inbox/` passes (10 tests), and the screenshots were captured again at `27d38c12` plus the merge.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as d2f1c48f6ce1c6f31f3464da1faf46da09eb0c1d on main (#30170), 5 commits.

The question card now draws a question's text and an option's label and detail as Markdown, the reply names each answer by its number alone, and an answered card keeps its questions with the chosen option and the note, after a reload and after a call that was stopped. The one-line question form and the reply parser live in extensions/messages/plain.ts, read by the browser through messages/ui.tsx and by server extensions through MessagesApi.oneLine, and lib/ gains no feature helper. The checks for the eleven criteria ran and passed, including the two end-to-end suites, the notice, push and Voice cases, and the delivered screenshots compared with the approved mocks. One limit remains: the full pnpm test suite passes with --maxWorkers=2 only, because the configured 8 workers time out in web-build tests on this shared host, and each of those files passes alone. Nothing is landed or pushed yet.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-110
title: >-
  The supercoordinator row says it waits on you for a card from another
  conversation
status: To refine
assignee: []
created_date: '2026-12-13T14:28:19Z'
updated_date: '2026-12-13T14:36:48Z'
labels:
  - ui
  - sidebar
  - messages
milestone: m-6
dependencies: []
priority: medium
type: bug
ordinal: 136000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "add a backlog task to remove the 'waiting on you' from the supercoordinator for unrelated cards. It already shows on the inbox and it is just confusing, as you don't know if the supercoordinator is waiting on a card or it is just showing anothers".

The problem: the @ultimate row in the sidebar says the amber `waits on you` when any question card waits on the user, also when another conversation asked the card. The user cannot tell whether @ultimate itself waits on a card or only shows a card of another conversation. The Inbox already lists these cards, so the row repeats the same fact under the wrong name.

The cause: `conversationState` in `src/extensions/messages/data.tsx` (lines 56-62) returns `waits` for a conversation of kind `primary` when `waitingOnUser(log) > 0`, that is, for any open question in the log. Every other conversation returns `waits` only for its own open question. `src/extensions/coding-workflow/sidebar.tsx` passes `kind: 'primary'` for the @ultimate row (`stateOf`, lines 307-325) and draws `stateWord(state)` at line 382. The same state colours the System lanes (`src/extensions/system/lanes.tsx`:233) and the conversation rows (`src/extensions/sidebar/row.tsx`:114, `src/extensions/sidebar/pinned.tsx`:141).

Why it is this way: the test `waits on the user over working while any question to the user is open for the primary agent` at `src/extensions/messages/test/web/messages.test.ts`:385 records the earlier reason. Before the Inbox existed, this word was the only sign that a branch had asked the user a question.

The intended result: the @ultimate row says `waits on you` only when @ultimate itself has an open question. A card from another conversation stays on that conversation's row and in the Inbox.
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
Refinement in progress, #20753. Findings from the code (2026-12-13):

- The rule lives in one place: `conversationState` in `extensions/messages/data.tsx`. Its condition is `kind === 'primary' ? waitingOnUser(log) > 0 : kind === 'other' && <own open question>`. The fix is one condition for every non-subagent kind: `kind !== 'subagent' && log.messages.some((m) => m.from === id && openQuestion(m))`. `kind === 'other'` would be wrong: it drops the primary's own card.
- Every view reads that function, so the System surface's primary lane follows with no other change. Its comment in `extensions/system/web.tsx` (`useStates`) says "only the primary agent can wait on you" and needs the new rule.
- `extensions/sidebar/row.tsx:57` and `extensions/sidebar/pinned.tsx:100` pass `kind: 'other'`; their tests (ordinary-row.test.ts:51, pinned.test.ts:88) do not exercise the primary and stay green.
- `extensions/coding-workflow/sidebar.tsx` has no test file. Its `stateOf` falls back to `waiting > 0 ? 'waits' : 'idle'` for @ultimate before its conversation exists (line 311), and `waiting` is the `waitingOnUser` count passed down from `Conversations` (lines 169, 174, 184, 188). With the new rule the fallback reads `idle` and the prop goes.
- `stateWord`'s `waiting` parameter (`N waiting on you`) has no caller with a count: sidebar.tsx:382, row.tsx:114, pinned.tsx:141, lander.tsx:127 and lanes.tsx:233 all pass one argument.
- Why the current rule exists: commit `8bce83ea6` "Rank open questions to the user over working on @ultimate's row and phone button" (#560838, 2026-11-10 21:14) fixed a row that said `working` and hid branch questions. The Inbox landed 34 minutes later (`995c52d42`, 21:48). The phone label that commit touched (`extensions/sidebar/ultimate.tsx`) no longer exists in v2; the phone's only signal is the amber count on the Views button (`WaitingQuestions` in `extensions/supercoordinator/shortcut.tsx`), which counts every open card and stays.
- The Inbox row already carries the count: `useInboxRow` in `extensions/inbox/web.tsx` draws `Inbox · N · oldest 2h` under @ultimate's row (`sidebar.under-ultimate`).
- No task depends on ULT-110. Overlap without order: ULT-40 "Explore one place for everything unread" (spike, To refine). Milestone m-6 "Conversation improvements" fits; no change.
- Docs that state the old rule: `extensions/coding-workflow/README.md` (the @ultimate row paragraph and the state list), `extensions/inbox/README.md` (Sidebar bullet), `extensions/questions/README.md` ("Where open questions wait"). No design document in `docs/` states it, so no design conflict.
<!-- SECTION:NOTES:END -->

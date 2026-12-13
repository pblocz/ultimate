---
id: ULT-110
title: >-
  The supercoordinator row says it waits on you for a card from another
  conversation
status: To refine
assignee: []
created_date: '2026-12-13T14:28:19Z'
updated_date: '2026-12-13T14:28:33Z'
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

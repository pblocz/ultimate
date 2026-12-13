---
id: ULT-110
title: >-
  The supercoordinator row says it waits on you for a card from another
  conversation
status: To implement
assignee: []
created_date: '2026-12-13T14:28:19Z'
updated_date: '2026-12-13T14:49:23Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Only @ultimate's own open question makes @ultimate's row `waits`; a card another conversation asked leaves it `working` while it works and `idle` when it does not. Check: one fast test in `extensions/messages/test/web/messages.test.ts` calls `conversationState` with `{id: 2, kind: 'primary', busy: true}` and a log holding two questions from conversations 5 and 6 to the user, and asserts `working`; with `runState: 'answered'` it asserts `idle`. Both assertions fail on the base revision, which returns `waits`.
- [ ] #2 A branch keeps `waits on you` for its own open question, also while it works, and never for another conversation's card. Check: the assertions in `waits for a non-subagent question of its own, never for a subagent or an unrelated conversation` and `waits on the user over working while a branch has its own question open` pass unchanged before and after the change.
- [ ] #3 The docs state the rule once: a conversation shows `waits on you` only for its own open question, and the Inbox row under @ultimate's carries the count. Check: `extensions/coding-workflow/README.md` (the @ultimate section and the state list), `extensions/inbox/README.md` (Sidebar), `extensions/questions/README.md` (Where open questions wait) and the `ConversationState` comment each say it, and none says that @ultimate waits for another conversation's card.
- [ ] #4 In a running instance with a card open from a conversation that is not @ultimate, @ultimate's row is not amber and says `working` or `idle`, the asking conversation's row says `waits on you`, and the Inbox row under @ultimate's shows `Inbox · 1`. Check: a screenshot of the sidebar in that state.
- [ ] #5 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

@ultimate's row in the sidebar says the amber `waits on you` when any conversation's question card is open with the user, not only when @ultimate's own card is open. The user cannot tell whether @ultimate waits on a card, or only shows a card that a branch or a chat asked. The Inbox lists every one of those cards, and an `Inbox · N · oldest …` row sits directly below @ultimate's row (`useInboxRow` in `extensions/inbox/web.tsx`, through the sidebar's `sidebar.under-ultimate` point), so the row repeats the same fact under the wrong name.

**Why:** the user's words: "It already shows on the inbox and it is just confusing, as you don't know if the supercoordinator is waiting on a card or it is just showing anothers". Success: @ultimate's row names @ultimate's own state only.

### Outcome

@ultimate's row says `waits on you` only when @ultimate itself asked the user a question. A card from another conversation stays on that conversation's row and in the Inbox.

### Approach

`conversationState` in `extensions/messages/data.tsx` holds the rule today as two branches: `kind === 'primary' ? waitingOnUser(log) > 0 : kind === 'other' && <its own open question>`. Replace them with one condition for every non-subagent kind:

`kind !== 'subagent' && log.messages.some((m) => m.from === id && openQuestion(m))`

`kind === 'other'` would be wrong for the replacement, because it would drop the primary's own card. The function stays the one owner of the state: the sidebar's conversation rows (`extensions/sidebar/row.tsx:57`), the pinned rows (`extensions/sidebar/pinned.tsx:100`), the branch flights (`extensions/coding-workflow/root.tsx:67`) and the System lanes (`extensions/system/web.tsx:54`) keep reading it, so the System surface's primary lane follows without other code.

The rule came from commit `8bce83ea6` "Rank open questions to the user over working on @ultimate's row and phone button" (#560838, 2026-11-10 21:14), which fixed a row that said `working` and hid the questions branches had asked the user. The Inbox landed 34 minutes later (`995c52d42`, 21:48). The phone label that commit also touched (`extensions/sidebar/ultimate.tsx`) does not exist in v2. The phone's signal now is the amber question count on the Views button (`WaitingQuestions`, `extensions/supercoordinator/shortcut.tsx`), which counts every open card and stays.

`extensions/coding-workflow/sidebar.tsx` also falls back to `waiting > 0 ? 'waits' : 'idle'` for @ultimate before its conversation exists (`stateOf`, line 311). That row cannot have asked a card, so it reads `idle`, and the `waiting` prop passed from `Conversations` (lines 169, 174, 184, 188) and its `waitingOnUser` call go.

`stateWord`'s `N waiting on you` form has no caller that passes a count: `sidebar.tsx:382`, `row.tsx:114`, `pinned.tsx:141`, `lander.tsx:127` and `lanes.tsx:233` each pass one argument, so remove the parameter and keep the bare word. The Inbox row is the one count.

Docs that state the old rule and change with it: `extensions/coding-workflow/README.md` (the @ultimate row paragraph and the state list), `extensions/inbox/README.md` (Sidebar bullet), `extensions/questions/README.md` ("Where open questions wait"), and the `ConversationState` comment in `extensions/messages/data.tsx`. The comment in `extensions/system/web.tsx` above `useStates` also states the old rule ("only the primary agent can wait on you").

### Scope

**Size:** small change

**Non-goals:**
- Do not change the Inbox: its items, its `Inbox · N · oldest …` row, its answers.
- Do not change the amber question count on the phone's Views button (`WaitingQuestions`).
- Do not change a branch's, an ordinary chat's or a side chat's `waits on you`.
- Do not change the marks, the colours or the order of the states.

**Files:**
- `extensions/messages/data.tsx`: one rule for every non-subagent kind; remove the unused count form of `stateWord`; the `ConversationState` comment.
- `extensions/messages/test/web/messages.test.ts`: replace the primary test with the new rule; keep the branch tests unchanged.
- `extensions/coding-workflow/sidebar.tsx`: the `stateOf` fallback before the conversation exists; drop the `waiting` prop and its `waitingOnUser` call. This file has no test file.
- `extensions/system/web.tsx`: the `useStates` comment.
- `extensions/coding-workflow/README.md`: the @ultimate row paragraph and the state list.
- `extensions/inbox/README.md`: the Sidebar bullet.
- `extensions/questions/README.md`: "Where open questions wait".

**Related tasks:**
- ULT-40 "Explore one place for everything unread": it explores one place for unread work. This change leans on the Inbox row for the count and leaves any wider change to ULT-40. No order between them.

**Post-landing check:** none. Every criterion is proved before submission.

### Decisions

1. Where a card that another conversation asked shows, and what @ultimate's row says: the card stays on that conversation's row and in the Inbox, and @ultimate's row shows only its own state. [user]

### Choices I made

- The System surface's primary lane follows the same rule, because it reads the same function.
- Before @ultimate's conversation exists, its row reads `idle`: it cannot have asked a card.
- The bare word stays on @ultimate's row for its own card, with no number, as today: the Inbox row counts.
- `stateWord`'s `N waiting on you` form is removed, because no view passes a count.
- The docs are corrected in the three READMEs and the code comments, because each states the old rule.

### Verification notes

Run `pnpm test extensions/messages/` for criteria 1 and 2. Criterion 4 needs a running instance: `instance start` when the instance extension is offered, else a throwaway faux-server e2e in `extensions/coding-workflow/test/e2e/` with Playwright, the route ULT-104 used for its phone screenshot. Seed the card from a conversation that is not @ultimate, such as an ordinary chat that calls `ask_user`.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-13 in #20753, from the card "Approve ULT-110 as ready to implement?". The user picked "Approve as written".

Rejected: keep @ultimate's word and mark another conversation's card in a distinct tone. It keeps two places that say the same fact and needs a second state that every view must learn.

Refinement review: the independent review was not run. The change sits in one pure function of one module, plus comments and docs, and its behavior is clear from the task description. The three review questions, asked by #20753 itself:
- Would each check tell the approved behavior apart from its absence? Criterion 1 fails on the base revision with `waits` instead of `working` and `idle`. Criterion 2 passes on the base revision and after the change. Criteria 3 and 4 name the value to read.
- Can the branch obtain the evidence before submission? Yes: `pnpm test extensions/messages/` for criteria 1 and 2, the four files for criterion 3, and a screenshot for criterion 4. No post-landing check.
- Is each test a fast test at the smallest boundary? Yes: `conversationState` is pure and the test runs in the messages extension's web suite.

No finding needed a fix. One note, no change: criterion 4 is a look, so it is an observation and not a fast test, which the task template allows. `extensions/coding-workflow/sidebar.tsx` has no test file, so its before-first-input fallback is proved by the rule in criterion 1 and recorded in "Choices I made".
<!-- SECTION:NOTES:END -->

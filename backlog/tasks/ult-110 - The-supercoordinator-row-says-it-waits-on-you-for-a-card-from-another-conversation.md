---
id: ULT-110
title: >-
  The supercoordinator row says it waits on you for a card from another
  conversation
status: Done
assignee: []
created_date: '2026-12-13T14:28:19Z'
updated_date: '2026-12-13T18:35:16Z'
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
- [x] #1 Only @ultimate's own open question makes @ultimate's row `waits`; a card another conversation asked leaves it `working` while it works and `idle` when it does not. Check: one fast test in `extensions/messages/test/web/messages.test.ts` calls `conversationState` with `{id: 2, kind: 'primary', busy: true}` and a log holding two questions from conversations 5 and 6 to the user, and asserts `working`; with `runState: 'answered'` it asserts `idle`. Both assertions fail on the base revision, which returns `waits`.
- [x] #2 A branch keeps `waits on you` for its own open question, also while it works, and never for another conversation's card. Check: the assertions in `waits for a non-subagent question of its own, never for a subagent or an unrelated conversation` and `waits on the user over working while a branch has its own question open` pass unchanged before and after the change.
- [x] #3 The docs state the rule once: a conversation shows `waits on you` only for its own open question, and the Inbox row under @ultimate's carries the count. Check: `extensions/coding-workflow/README.md` (the @ultimate section and the state list), `extensions/inbox/README.md` (Sidebar), `extensions/questions/README.md` (Where open questions wait) and the `ConversationState` comment each say it, and none says that @ultimate waits for another conversation's card.
- [x] #4 In a running instance with a card open from a conversation that is not @ultimate, @ultimate's row is not amber and says `working` or `idle`, the asking conversation's row says `waits on you`, and the Inbox row under @ultimate's shows `Inbox · 1`. Check: a screenshot of the sidebar in that state.
- [x] #5 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

### ULT-110 implementation, branch #185825

#### Acceptance criteria evidence

**1. Only @ultimate's own open question makes its row `waits` — MET.**
Test `waits only on its own open question, never for another conversation's card` in `extensions/messages/test/web/messages.test.ts` (line 385). It calls `conversationState({ id: 2, kind: 'primary', busy: true }, asked)` with a log holding two questions from conversations 5 and 6 to the user and asserts `working`, then the same with `runState: 'answered'` and asserts `idle`.
- Failing run on the base revision (66b3c3a32) with the new test and the old `conversationState`: `pnpm test extensions/messages/test/web/messages.test.ts -t "waits only on its own"` gives `expected 'waits' to be 'working'`; with the two assertions swapped, `expected 'waits' to be 'idle'`. Both assertions fail on the base revision.
- Passing run after the change: the same command, 1 passed; `pnpm test extensions/messages/` 146 passed on b6cde5f6a.

**2. A branch keeps `waits on you` for its own open question, never for another conversation's card — MET (regression).**
The two tests the criterion names pass unchanged. On the base revision (`extensions/messages/data.tsx` from 66b3c3a32, the tip's test file, so both tests are identical to the tip): `pnpm test extensions/messages/test/web/messages.test.ts -t "waits for a non-subagent question of its own"` 1 passed, and `-t "waits on the user over working while a branch has its own question open"` 1 passed. On the tip both are in `pnpm test extensions/messages/`, 146 passed.

**3. The docs state the rule once — MET.**
- `extensions/coding-workflow/README.md`: the @ultimate section ("its row shows `working`, `idle` or an amber `waits on you` while @ultimate itself has a question open with you") and the state list ("any conversation but a subagent, and only for a question that it asked itself").
- `extensions/inbox/README.md`: the Sidebar bullet ("@ultimate's own row says `waits on you` only for a card it asked itself; the row below carries the count of every open question").
- `extensions/questions/README.md`: "Where open questions wait" ("the Inbox row under @ultimate's carries the count, and the row of the conversation that asked says `waits on you`").
- The `ConversationState` comment in `extensions/messages/data.tsx`.
`grep -rn "waits on you|waiting on you" --include='*.md' extensions/ docs/ web/` leaves no statement of the old rule.

**4. Look — MET (observation).**
Throwaway faux-server e2e (deleted after the run): `prepareFauxServer` on this worktree plus Playwright, opened @ultimate's conversation, clicked New conversation, and sent a prompt whose scripted answer called `ask_user` from that chat. Read from the page: @ultimate's row `U / ULTIMATE / @ultimate / idle` (grey, not amber), the chat's row `ask me / waits on you / now` (amber), the Inbox row `Inbox · 1 / oldest now`; no page errors. The screenshot is `backlog/assets/ult-110/sidebar-card-from-a-chat.png`, committed in the ledger checkout as 699c5a2c7. Command: `ULT_SHOTS=/tmp/ult110 pnpm test:e2e extensions/coding-workflow/test/e2e/shot-ult110.test.ts`.

**5. A recorded code review — MET.** The Review sections below.

#### Verification commands

- `pnpm exec vp check --no-fmt extensions/coding-workflow/ extensions/messages/` passed; `node scripts/deps.ts` found no cycles.
- `pnpm test extensions/coding-workflow/ extensions/messages/ extensions/system/ extensions/sidebar/ extensions/inbox/ extensions/questions/ extensions/supercoordinator/` 238 passed on c54088af9.
- Final mutation run, changed line ranges only, `--force`, `--ignoreStatic`, both test files:
  `pnpm test:mutation --force --mutate "extensions/messages/data.tsx:58-59,extensions/messages/data.tsx:71-73,extensions/coding-workflow/sidebar.tsx:181-207,extensions/coding-workflow/sidebar.tsx:329-329" --testFiles "extensions/messages/test/web/messages.test.ts,extensions/coding-workflow/test/web/standing-state.test.ts" --ignoreStatic`
  - `extensions/messages/data.tsx` 24 killed, 0 survived, 0 no coverage. `extensions/messages/test/web/messages.test.ts` detects all of them, the two new assertions included.
  - `extensions/coding-workflow/sidebar.tsx` 7 killed, 5 survived, 0 no coverage. The five are equivalent, on `kind: conversation.id === ultimateId ? 'primary' : 'other'`: after this change `conversationState` waits for the same thing for `primary` and `other`, and only tests whether the kind is `subagent`, so no test can tell them apart. `extensions/coding-workflow/test/web/standing-state.test.ts` detects the rest.
  - The helper call in the tree, `const stateOf = standingStateOf(ultimateId, overview, parked, log)` (`sidebar.tsx:329`), generates no mutants and is not exercised by a test. Its four values are the hooks' own, and the rule it binds is covered in `standing-state.test.ts`; the rendered result is what the criterion 4 observation shows.

#### Drift from the approved plan

1. **New test file and the exported helper.** `extensions/coding-workflow/test/web/standing-state.test.ts`, and the sidebar's standing-row rule moved out of the component into `export const standingStateOf` in `extensions/coding-workflow/sidebar.tsx`. Why: the plan assumed that file has no test file, but the mutation policy needs a fast test for each changed line, and the rule is now reachable without rendering the whole tree (a render of `Conversations` needs about thirty exports of the browser-only `@/sdk` mocked). User decision: **approved**, "Approve the test file", on the branch's card in this conversation (message 2068). The reviewer accepted the shape.
2. **`extensions/messages/ui.tsx` came back to the base revision.** It briefly exported the `MessagesData` type. The helper takes that type from `@ultimate/ext/messages/refs.ts`, as `extensions/sidebar/row.tsx` already does (16e2adaee).
3. **`extensions/system/web.tsx`:** only the `useStates` comment changed, as planned.
4. **`stateWord`:** the `waiting` count parameter went as planned, and the test `says every state in a word, so a standing row or lane never falls back to idle` now asserts `stateWord('waits')` → `waits on you` instead of the count form.
5. **Criterion 4's route:** no `instance` extension is offered in this installation, so the check used the plan's fallback, a throwaway faux-server e2e with Playwright, removed after the run.

#### Not done, for you to decide

`conversationState` still accepts `kind: 'primary'`, which after this change behaves exactly like `'other'`: the five equivalent mutants on `sidebar.tsx:197` and the `? 'primary' : 'other'` expressions in `extensions/coding-workflow/sidebar.tsx` and `extensions/system/web.tsx` exist only for it. Removing it from the union is a small change to messages' contract and to both callers, and I did not make it because it changes a shared type beyond this task. Suggest a task if you want it.

#### Review, #187918, range 66b3c3a32..b6cde5f6a: NEEDS CHANGES

- [P2] Mutation evidence did not prove the change, `extensions/coding-workflow/sidebar.tsx:334` and `extensions/messages/data.tsx:58`: fixed. The printed survivors mixed results from earlier runs in `reports/mutation.json` and the incremental file; I deleted both, reran with `--force` and the changed line ranges only, and the numbers are in the mutation run above.
- [P2] Criterion 2 lacked a base pass, `extensions/messages/test/web/messages.test.ts:405`: fixed, recorded in criterion 2.
- [P2] Criterion 4's screenshot was not inspectable: fixed, committed as 699c5a2c7 in the ledger checkout.
- [P2] Two files outside the approved list, `extensions/messages/ui.tsx:17` and the new test file: fixed. `ui.tsx` is back at the base revision; the test file stays with the user's approval.
- [P3] Count wording not exact, `extensions/messages/data.tsx:23` and `extensions/inbox/README.md:29`: fixed in 44116124c.
Decisions: the user approved the test file and the exported helper on this conversation's card (message 2068).

#### Review follow-up, #187918, range b6cde5f6a..44116124c: NEEDS CHANGES

- [P2] Mutation targets wrong: a repeated `--mutate` option replaces the earlier value, and each target needs its full path and start-to-end lines: fixed, one comma-separated value per option, targets taken from the diff.
- [P2] The scope approval was not in the task record: fixed, recorded above.
Earlier findings: criterion 2, criterion 4 and the count wording confirmed fixed.

#### Review follow-up, #187918, range 44116124c..c54088af9: NEEDS CHANGES (record only, no code change)

- [P2] The recorded command named `sidebar.tsx:338-338` instead of the helper call at 329: fixed in the final mutation run above, which uses the diff's ranges including `sidebar.tsx:329-329`. That call generates no mutants; the record says so and claims no coverage for it.
- [P2] The scope record was missing: added above.
Earlier findings: the reviewer confirmed the five survivors at `sidebar.tsx:197` are equivalent and stated that a full `Conversations` render test is not required.

#### Final review, #187918, tip c54088af9: APPROVED

Total review coverage 66b3c3a32..c54088af9. The reviewer confirmed as fixed: the mutation evidence (corrected targets, no coverage claimed for the helper call at `sidebar.tsx:329`, the five survivors equivalent), criterion 2's base pass, criterion 4's screenshot, the scope record, and the Inbox count wording. Blocking findings: none. Non-blocking findings: none.

#### Criterion 4 evidence, the sidebar with a chat's card open

![The sidebar: @ultimate's row idle in grey, the amber Inbox · 1 row under it, and the chat's row `waits on you`](../assets/ult-110/sidebar-card-from-a-chat.png)

Landed audit finding (backlog.audit, task audit #188671): the notes named the file without an image link. Fixed here; the file is committed in the ledger checkout as 699c5a2c7.

#### Final review follow-up, #187918, range c54088af9..3c259252f: APPROVED

Formatting only (`vp check --fix` rewrapped one `standingStateOf(...)` call in the new test file). Total review coverage 66b3c3a32..3c259252f. No blocking or non-blocking findings. `pnpm check` passes on the tip: format, lint, type check, the dependency graph and the Pi couplings.

Landed audit findings, both fixed before this submission:
- backlog.audit (task audit #188671): criterion 4 named the screenshot without a Markdown image link. Fixed: the evidence section above carries `![…](../assets/ult-110/sidebar-card-from-a-chat.png)`.
- The lander's check stage: the new test file was not formatted (`vp check` reported formatting issues). Fixed in 3c259252f, and the whole `pnpm check` passes on that tip.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-13T18:28:08Z

---

Landing audit #188671 checked c54088a: blocked.
- Criterion 1: met. Test `waits only on its own open question, never for another conversation's card` (messages.test.ts:385) calls `conversationState` with `{id: 2, kind: 'primary', busy: true}` and two questions from conversations 5 and 6 to the user, and asserts `working`; with `runState: 'answered'` it asserts `idle`. Commit b6cde5f6a records both failing on base 66b3c3a32 with `waits`, and `pnpm test extensions/messages/` passing with 146 tests.
- Criterion 2: met. The two named tests at messages.test.ts:405 and :415 are unchanged in the diff, and commit b6cde5f6a records both passing on base 66b3c3a32 and in the 146-passed run on the tip.
- Criterion 3: met. At the tip, extensions/coding-workflow/README.md (the @ultimate section and the state list), extensions/inbox/README.md (the Sidebar bullet), extensions/questions/README.md (Where open questions wait) and the `ConversationState` comment each state the own-question rule; a search of extensions/, docs/ and web/ leaves no statement that @ultimate waits for another conversation's card.
- Criterion 4: unmet. The notes name `backlog/assets/ult-110/sidebar-card-from-a-chat.png` in inline code and its ledger commit 699c5a2c7. I read the file and it shows @ultimate's row `idle` grey, `Inbox · 1`, and the chat's row `waits on you` amber. The notes hold no Markdown image link for it, which a screenshot needs to be evidence in the notes.
- Criterion 5: met. Review #187918 covers 66b3c3a32..b6cde5f6a, b6cde5f6a..44116124c and 44116124c..c54088af9, so the ranges end at the submitted tip. Each P0 to P2 finding has a result and the P3 is fixed in 44116124c. The final review at c54088af9 is APPROVED with no blocking finding.

---

author: landing-audit
created: 2026-12-13T18:29:24Z

---

Landing audit #188825 checked c54088a: passed.
- Criterion 1: met. Audit #188671 checked commit c54088a, which is this submit's tip c54088af9. The test `waits only on its own open question, never for another conversation's card` calls `conversationState` with `{id: 2, kind: 'primary', busy: true}` and two questions from conversations 5 and 6, and asserts `working` and then `idle`; commit b6cde5f6a records both failing on base 66b3c3a32 with `waits` and `pnpm test extensions/messages/` passing 146 tests. The commits, the test file and the function are unchanged since that audit.
- Criterion 2: met. Audit #188671 checked commit c54088a. The two named tests are not in the diff, and commit b6cde5f6a records both passing on base 66b3c3a32 and in the 146-test run on the tip. The test file and the tip are unchanged since that audit.
- Criterion 3: met. Audit #188671 checked commit c54088a. At the tip, `extensions/coding-workflow/README.md`, `extensions/inbox/README.md`, `extensions/questions/README.md` and the `ConversationState` comment each state the own-question rule, and a search of extensions/, docs/ and web/ leaves no statement that @ultimate waits for another conversation's card. Those files are unchanged since that audit: `git diff --name-only` against the tip names the same three READMEs and `extensions/messages/data.tsx`.
- Criterion 4: met. The note `Criterion 4 evidence, the sidebar with a chat's card open` now holds the Markdown image link `../assets/ult-110/sidebar-card-from-a-chat.png`, which resolves to the ledger file committed as 699c5a2c7, and I read that image: @ultimate's row is `idle` in grey, the amber `Inbox · 1` row sits under it, and the chat's row reads `ask me / waits on you / now`. The divergence states that no `instance` extension is offered here, so the check used the faux-server e2e fallback that the task's Verification notes name.
- Criterion 5: met. Audit #188671 checked commit c54088a, which is the tip. Review #187918 records the ranges 66b3c3a32..b6cde5f6a, b6cde5f6a..44116124c and 44116124c..c54088af9, so the coverage ends at the submitted tip, and its final round at c54088af9 is APPROVED with no blocking finding. Each P2 finding has a result: the mutation targets in the first two rounds, criterion 2's base pass, criterion 4's screenshot, the two files outside the list, and the scope record are each marked fixed, and the P3 count wording is fixed in 44116124c. The review sections are unchanged since that audit.

---

author: landing-audit
created: 2026-12-13T18:32:07Z

---

Landing audit #188958 checked 3c25925: passed.
- Criterion 1: met. Audit #188825 checked commit c54088af9. Commit 3c259252f only re-wraps a call in the new test file, so `extensions/messages/data.tsx` and `extensions/messages/test/web/messages.test.ts` are unchanged since that audit. I read them at the tip: the test `waits only on its own open question, never for another conversation's card` calls `conversationState({...primary, busy: true})` with `{id: 2, kind: 'primary'}` and questions from conversations 5 and 6, asserts `working`, then asserts `idle` with `runState: 'answered'`, and commit b6cde5f6a records both failing on base 66b3c3a32 with `waits`, and `pnpm test extensions/messages/` passing 146 tests.
- Criterion 2: met. Audit #188825 checked commit c54088af9, and nothing since it changes the test file's two branch tests. I read the diff against ulti-agent-main: it changes only the replaced primary test and one `stateWord` line, so `waits for a non-subagent question of its own, never for a subagent or an unrelated conversation` and `waits on the user over working while a branch has its own question open` are unchanged, and commit b6cde5f6a records both passing on base 66b3c3a32 and in the 146-test run on the tip.
- Criterion 3: met. Audit #188825 checked commit c54088af9, and the docs are unchanged since it. I read them at the tip: `extensions/coding-workflow/README.md` (the @ultimate section and the state list), `extensions/inbox/README.md` (the Sidebar bullet), `extensions/questions/README.md` (Where open questions wait) and the `ConversationState` comment in `extensions/messages/data.tsx` each state the own-question rule, and a search of extensions/, docs/ and web/ leaves no statement that @ultimate waits for another conversation's card.
- Criterion 4: met. Audit #188825 checked commit c54088af9, and the notes section that holds the evidence and the image are unchanged since it: the only later notes addition is the final review follow-up section after them. The notes hold the Markdown image link `../assets/ult-110/sidebar-card-from-a-chat.png`, which resolves to the ledger file committed as 699c5a2c7. I read the image: @ultimate's row is `idle` in grey, the amber `Inbox · 1` row sits under it, and the asking chat's row reads `ask me / waits on you / now`. The divergence records that no `instance` extension is offered here, so the check used the faux-server e2e fallback of the task's Verification notes.
- Criterion 5: met. Checked again because the notes gained a Review section after audit #188825. The sections are 66b3c3a32..b6cde5f6a, b6cde5f6a..44116124c, 44116124c..c54088af9 and c54088af9..3c259252f, so the coverage ends at the submitted tip 3c259252f, and 66b3c3a32 is the merge base with ulti-agent-main. Each P0 to P2 finding has a result: the mutation evidence, criterion 2's base pass, criterion 4's screenshot, the files outside the list and the scope record are fixed, and the Inbox count wording is fixed in 44116124c. The final round at c54088af9 is APPROVED, and the follow-up at 3c259252f is APPROVED with no finding.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as c952026debbe93d81f350d6056869c44befb4a60 on ulti-agent-main (#24069), 6 commits.

The change makes `conversationState` return `waits` only for a conversation's own open question, for @ultimate as for any other non-subagent conversation. The standing-row rule moved into an exported `standingStateOf` with a new fast test file, which the task notes record as approved. A new fast test proves that another conversation's card leaves @ultimate `working` or `idle`, both assertions failing on the base revision; the two branch tests are unchanged and pass before and after; the three READMEs, the `useStates` comment and the `ConversationState` comment state the new rule; a sidebar screenshot from a faux-server e2e shows @ultimate `idle`, `Inbox · 1` under it and the asking chat's row `waits on you`; and a recorded review covers the merge base to the submitted tip and is approved. Limits: the `kind: 'primary'` variant now behaves like `other`, and the helper call in the sidebar tree is covered by the rule test and the screenshot, not by a render test.
<!-- SECTION:FINAL_SUMMARY:END -->

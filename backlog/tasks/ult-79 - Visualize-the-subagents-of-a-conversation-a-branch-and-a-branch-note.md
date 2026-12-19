---
id: ULT-79
title: Visualize the subagents of a conversation, a branch and a branch note
status: Done
assignee: []
created_date: '2026-12-09T21:12:52Z'
updated_date: '2026-12-19T13:49:38Z'
labels:
  - ui
  - lineage
  - subagents
milestone: m-6
dependencies: []
priority: medium
type: feature
ordinal: 94000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create now another task that is for improvement conversation visualizations. Right now a conversation doesn't show its subagents and it will be helpful to be able to visualize the subagents of a branch, of a branch note of a conversation."

Today a child conversation shows only where the call that made it sits in the transcript: the `subagent` call card names the child and gives a button that opens `#<id>` (`extensions/subagents/web.tsx`), and a `subagent list` card lists the children as rows. Nothing draws a conversation's tree: its subagents, the subagents of a branch, or the subagents behind a branch note. To see them the person scrolls the transcript for the calls.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An ordinary chat row shows the folded `Sub-agents · N` list when the chat has subagents: closed by default, opening it shows the chat's children as rows, and a chat without subagents shows no fold. Check: one fast web test in `extensions/sidebar/test/web/` renders the composed sidebar with an unpinned chat that has one child and one chat that has none; it renders the slot directly for the first render before any fold opens. It asserts the first chat has `aria-label="Sub-agents of conversation <chat id>"` and `Sub-agents · 1`; its child's `data-child-conversation` is absent in the first render and appears after opening; the chat without children has no fold. It fails on the base revision, where neither chat has a fold.
- [x] #2 A pinned chat row shows its subagents open when the page loads, as an In flight branch row does: one-line child rows inside the pinned group (`data-sidebar-pinned`), with a `Sub-agents · N` fold trigger above them. Check: one fast web test in `extensions/sidebar/test/web/` renders the composed sidebar for the first render before any fold opens, with a pinned chat that has two children and a second pinned chat without children. It asserts the first chat's fold trigger (`aria-label="Sub-agents of conversation <pinned id>"` and `Sub-agents · 2`) and both children's `data-child-conversation` one-line rows (with the `└` glyph) appear inside `data-sidebar-pinned` after its pinned row (`data-ui="pinned-row"`), and the second pinned chat has no fold and no child rows in the pinned group. It fails on the base revision, where the pinned chat shows no subagents.
- [x] #3 The default-open fold mode shows the one-line rows for every descendant when it starts, hides them when closed, and shows them again when opened. Check: one fast web test in `extensions/subagents/test/web/` renders the default-open fold for a chat with two children and one grandchild, with no stored hidden state; it asserts the trigger reads `Sub-agents · 3` and all three `data-child-conversation` one-line rows appear in the first render. After closing the fold, the rows disappear and a render with the same saved UI state keeps them hidden. After opening it, the rows appear again. It fails on the base revision, where the fold has no default-open mode.
- [x] #4 `extensions/sidebar/README.md` states that an ordinary chat row renders the subagent fold closed by default, and a pinned chat row shows its subagents open with a fold that hides them; it names the fold and its open one-line rows as owned by `subagents`, and the sentence that a chat row does not list its subagents is gone. `extensions/subagents/README.md` states the fold's default-open mode, that its `N` is the number of one-line child rows it hides including descendants, and the UI state key under `ext.conversations.*` that records the hidden chats. Check: read the "Ordinary conversations" and "Pinned chats" sections of `extensions/sidebar/README.md` and the sidebar section of `extensions/subagents/README.md`; each states these behavior facts and where the fold state is kept, and neither says a chat row omits its subagents.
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

In the sidebar, subagents show under @ultimate's row, each standing agent row, each In flight branch and each Earlier or Concluded branch. An ordinary chat row and a pinned chat row show none, although an ordinary chat can start subagents. The reader cannot tell from the sidebar that the chat delegated work, so they must open it and scroll the transcript for the `subagent` call cards.

**Why:** the user's words: "ordinary chats do not have any subagents, but they run subagents, so it's a bit confusing." Success: the sidebar shows a chat's subagents under its row, as it does for the other rows. The user also said the scope is the sidebar rows only, and amended the pinned row: a pinned chat shows its subagents open as a branch row does, with a fold so the user can hide them.

### Outcome

An ordinary chat row in the lower chat list shows the chat's subagents under the row, in the existing `subagents` fold: a closed `Sub-agents · N` line as under a standing agent row, and opening it shows each child row. The ordinary fold keeps its existing count of direct children.

A pinned chat row at the top shows its subagents open when the page loads, as an In flight branch row does: every child line at its depth, all shown. A fold trigger `Sub-agents · N` sits above them, where `N` is the number of lines the trigger hides; a click hides the lines, a second click shows them, and the hidden state persists like the other folds. A chat without subagents shows nothing under its row and no extra space. The two components keep their existing nesting, look and states; the only new visual is the fold trigger on the pinned chat.

The approved mock, [sidebar-mock.png](../assets/ULT-79/sidebar-mock.png), pictures the current sidebar rows: the fold under an ordinary chat row closed and open, and the pinned chat row with its fold open over the one-line child rows.

### Scope

**Size:** small change, two modules (`extensions/sidebar` and `extensions/subagents`). It reuses the fold and the one-line child rows that `subagents` owns.

**Non-goals:**
- Do not change note cards (`Note from #N`), `Finished` cards or landing cards. The user said they are outside the scope; they stay as they are.
- Do not change In flight branch rows (they keep no fold), Earlier or Concluded branch rows, standing agent rows or @ultimate's row.
- Do not cap the pinned chat's subagent list and do not hide finished children; the fold is the control.
- Do not carry a pinned chat's hidden choice to its ordinary row when it is unpinned, or the reverse; the two fold states stay separate.
- Do not change thread rows, the lander row or the automations section.
- Do not change the subagent rows' look, text, states or nesting, or the ordinary fold's closed-by-default behavior or its storage (`ext.conversations.expanded`).
- Do not change the chat row's menu, title, state, pin or unpin behavior, or the `sidebar` layout.

**Files:**
- `extensions/sidebar/` (source, README, tests): the ordinary chat list renders the `subagents` fold closed by default for each chat; the pinned row renders the `subagents` default-open fold for each pinned chat; the README states both.
- `extensions/subagents/` (source, README, tests): the fold gets a default-open mode that shows the one-line child rows, hides them on a click and records that choice in a separate UI state key under `ext.conversations.*`; the README states it.

**Related tasks:**
- ULT-81 Move the ordinary chat list into an extension of its own: it will move the ordinary chat list later. This task adds the fold to the current list; either task may land first.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #313796. User answer (message 3065): ordinary chats run subagents but show none, so they are confusing. Recorded as a user decision: an ordinary chat row shows its subagents. The user did not yet decide the note cards ("branch note") part of the task.

Refinement in progress, #313796. User decision (message 3098): the scope is the sidebar rows only. Do not add subagents to note cards or landing cards. Reason: the user asked why notes would show subagents and said this is outside the scope; the gap is that the sidebar does not show the subagents of an ordinary chat. The task title's "a branch note" is not part of the work; note and landing cards stay unchanged.

Refinement in progress, #313796. Findings from the code (2026-12-19):
- The sidebar already shows subagents for @ultimate's row, standing agent rows, In flight branch rows (always-visible one-line children, nested by depth) and Earlier/Concluded branch rows (the folded list). Ordinary chat rows and pinned chat rows show none, although those chats can run subagents.
- The fold is owned by subagents: SubagentFold in extensions/subagents/rows.tsx, exported from ui.tsx. It filters conversations with ownerTaskId !== undefined and parentConversationId === id, shows "Sub-agents · N" closed by default, unfolds each child as ChildRow with its own fold, and keeps fold state in ext.conversations.expanded. Sidebar already imports subagents in ordinary.tsx, so no new dependency edge.
- Ordinary rows render in extensions/sidebar/ordinary.tsx (OrdinaryRow then conversations.under-row). Pinned rows render in extensions/sidebar/pinned.tsx (PinnedRow, then conversations.under-row). The fold goes between the row and UnderRow, as standing rows do.
- extensions/sidebar/README.md says "The row does not list the chat's subagents."; it becomes false and changes with the task. No other document or README states that chat rows omit subagents.
- No task depends on ULT-79 and it has no dependencies. ULT-81 "Move the ordinary chat list into an extension of its own" (To refine) will later move the ordinary chat list; no order, and no dependency. Milestone m-6 "Conversation improvements" fits.
- The change sits in one module (extensions/sidebar) and is small: reuse SubagentFold under ordinary and pinned chat rows. The independent refinement review is skipped for that reason; the final criteria and documentation checks are done by #313796.

Draft 1 (unapproved), #313796

### Problem

In the sidebar, subagents show under @ultimate's row, each standing agent row, each In flight branch and each Earlier or Concluded branch. An ordinary chat row and a pinned chat row show none, although an ordinary chat can start subagents. The reader cannot tell from the sidebar that the chat delegated work, so they must open it and scroll the transcript for the `subagent` call cards.

**Why:** the user's words: "ordinary chats do not have any subagents, but they run subagents, so it's a bit confusing." Success: the sidebar shows a chat's subagents under its row, as it does for the other rows. The user also said the scope is the sidebar rows only: note cards and landing cards stay as they are.

### Outcome

An ordinary chat row and a pinned chat row show the chat's subagents under the row, in the existing `subagents` fold: a closed `Sub-agents · N` line as under a standing agent row. Opening it shows each child row and the child's own subagents. A chat without subagents shows no fold and no extra space. The fold keeps the existing look, states and fold-state key; no new visual values.

A mock shown during refinement pictures the current sidebar rows with the fold under an ordinary chat row (closed and open) and under a pinned chat row (closed): `sidebar-mock.png` in `/home/node/refine/ULT-79/`.

### Scope

**Size:** small change, one module (`extensions/sidebar`). It reuses the fold that `subagents` owns.

**Non-goals:**
- Do not change note cards (`Note from #N`), `Finished` cards or landing cards. The user said they are outside the scope; they stay as they are.
- Do not change In flight branch rows (they keep their always-shown one-line child list), Earlier or Concluded branch rows, standing agent rows or @ultimate's row.
- Do not change thread rows, the lander row or the automations section.
- Do not change the fold's look, text, child rows, states or fold-state key (`ext.conversations.expanded`).
- Do not change the chat row's menu, title, state, pin or unpin behavior, or the `sidebar` layout.

**Files:**
- `extensions/sidebar/` (source, README, tests): the ordinary chat list renders the `subagents` fold for each chat; the pinned row renders it for each pinned chat; the README states this.

**Related tasks:**
- ULT-81 Move the ordinary chat list into an extension of its own: it will move the ordinary chat list later. This task adds the fold to the current list; either task may land first.

### Acceptance criteria

1. An ordinary chat row shows the folded `Sub-agents · N` list when the chat has subagents: closed by default, opening it shows the chat's children as rows, and a chat without subagents shows no fold. Check: one fast web test in `extensions/sidebar/test/web/` renders the composed sidebar with an unpinned chat that has one child and one chat that has none, and asserts the first chat has `aria-label="Sub-agents of conversation <chat id>"` and `Sub-agents · 1`, its child's `data-child-conversation` appears only after the fold opens, and the chat without children has no fold. It fails on the base revision, where neither chat has a fold.
2. A pinned chat row shows the same fold under its row, closed by default, and unfolds its children like an ordinary chat. Check: one fast web test in `extensions/sidebar/test/web/` renders the composed sidebar with a pinned chat that has one child; after opening its fold it asserts the fold and the child's `data-child-conversation` appear after the pinned row (`data-ui="pinned-row"`), and a pinned chat without children has no fold. It fails on the base revision, where the pinned chat has no fold.
3. `extensions/sidebar/README.md` states that an ordinary chat row and a pinned chat row render the subagent fold under the row, closed by default, owned by `subagents`; the sentence that a chat row does not list its subagents is gone. Check: read the "Ordinary conversations" and "Pinned chats" sections of `extensions/sidebar/README.md`; both state the fold shows under the chat row with that behavior, and neither says a chat row does not list its subagents.
4. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

The independent review was not run: the change is one module (`extensions/sidebar`) and its behavior is clear from the discussion. #313796 asked the three review questions itself.

- Would each check tell the approved behavior apart from its absence? Criteria 1 and 2 fail on the base revision, where neither ordinary nor pinned chats render a fold; the check for a chat without children passes on the base and after. Criterion 3 names the sentences to read.
- Can the branch obtain the evidence before submission? Yes. Both tests run in the fast sidebar web suite without a server; the README is readable in the branch. No post-landing check.
- Is each test a fast test at the smallest boundary? Yes: the composed sidebar render in `extensions/sidebar/test/web/` proves the row placement without a server, and the fold's own behavior stays covered by its existing fast test.

Final criteria check: each criterion names its evidence; criteria 1 and 2 are fast tests that fail before and pass after; criterion 3 is a document observation; criterion 4 is the standard review criterion. No criterion mixes evidence types or includes a post-landing check.

Documentation check: the only lasting statement this change makes false is `extensions/sidebar/README.md` ("The row does not list the chat's subagents."). It is in Files and criterion 3; the behavioral change needs implementation, so no document lands from this refinement branch. `extensions/subagents/README.md` and `docs/extensions/slots.md` do not say which rows show the fold and stay true. No follow-up task.

Review counts: the independent review was not run; no findings.

Refinement in progress, #313796. The user asked in message 3111 for the independent review agent, which was not run before Draft 1. Ran `refinement-review` on Draft 1: no blocker and no finding for the user. Each finding and its result:
1. Criterion 2 did not prove "closed by default" for a pinned chat: Fixed; criterion 2 now asserts the child's `data-child-conversation` is absent in the first render before the fold opens and appears after opening.
2. Criterion 1 named chats the `seed()` fixture does not hold, and `renderSidebar()` opens every fold: Fixed; criteria 1 and 2 now say the first render before the fold opens, and the test adds the chats the check names.
3. Base-revision failure: No change; the review confirmed the positive assertions fail on the base revision because `ordinary.tsx` and `pinned.tsx` render no fold, while the no-children assertions pass.
4. Where the pinned fold renders (`PinnedRow` vs `PinnedList`) and the existing `pinned.test.ts` mocks: minor; settled in the review report. The implementer chooses the placement; if it is inside `PinnedRow`, the test's `@/sdk` mock gains `useConversations` and `ParkedRuns`. The Files list covers the tests.
5. Stale mock path: Fixed; copied `sidebar-mock.png` into `/home/node/refine/ULT-79/`, removed the out-of-scope `note-mock.html`, and Draft 2 names `sidebar-mock.png`. The image will be attached after approval.
6. Documentation: No change; the review confirmed `extensions/sidebar/README.md` is the only false statement, already in Files and criterion 3; `extensions/subagents/README.md`, `docs/extensions/slots.md` and `docs/architecture/core-and-extensions.md` stay true.
The review report in Draft 2 reports this independent review.

Draft 2 (unapproved), #313796

### Problem

In the sidebar, subagents show under @ultimate's row, each standing agent row, each In flight branch and each Earlier or Concluded branch. An ordinary chat row and a pinned chat row show none, although an ordinary chat can start subagents. The reader cannot tell from the sidebar that the chat delegated work, so they must open it and scroll the transcript for the `subagent` call cards.

**Why:** the user's words: "ordinary chats do not have any subagents, but they run subagents, so it's a bit confusing." Success: the sidebar shows a chat's subagents under its row, as it does for the other rows. The user also said the scope is the sidebar rows only: note cards and landing cards stay as they are.

### Outcome

An ordinary chat row and a pinned chat row show the chat's subagents under the row, in the existing `subagents` fold: a closed `Sub-agents · N` line as under a standing agent row. Opening it shows each child row and the child's own subagents. A chat without subagents shows no fold and no extra space. The fold keeps the existing look, states and fold-state key; no new visual values.

The mock shown in #313796 (`sidebar-mock.png`) pictures the current sidebar rows with the fold under an ordinary chat row (closed and open) and under a pinned chat row (closed).

### Scope

**Size:** small change, one module (`extensions/sidebar`). It reuses the fold that `subagents` owns.

**Non-goals:**
- Do not change note cards (`Note from #N`), `Finished` cards or landing cards. The user said they are outside the scope; they stay as they are.
- Do not change In flight branch rows (they keep their always-shown one-line child list), Earlier or Concluded branch rows, standing agent rows or @ultimate's row.
- Do not change thread rows, the lander row or the automations section.
- Do not change the fold's look, text, child rows, states or fold-state key (`ext.conversations.expanded`).
- Do not change the chat row's menu, title, state, pin or unpin behavior, or the `sidebar` layout.

**Files:**
- `extensions/sidebar/` (source, README, tests): the ordinary chat list renders the `subagents` fold for each chat; the pinned row renders it for each pinned chat; the README states this.

**Related tasks:**
- ULT-81 Move the ordinary chat list into an extension of its own: it will move the ordinary chat list later. This task adds the fold to the current list; either task may land first.

### Acceptance criteria

1. An ordinary chat row shows the folded `Sub-agents · N` list when the chat has subagents: closed by default, opening it shows the chat's children as rows, and a chat without subagents shows no fold. Check: one fast web test in `extensions/sidebar/test/web/` renders the composed sidebar with an unpinned chat that has one child and one chat that has none; it asserts the first chat has `aria-label="Sub-agents of conversation <chat id>"` and `Sub-agents · 1`, its child's `data-child-conversation` is absent in the first render before the fold opens and appears after opening, and the chat without children has no fold. It fails on the base revision, where neither chat has a fold.
2. A pinned chat row shows the same fold under its row, closed by default, and unfolds its children like an ordinary chat. Check: one fast web test in `extensions/sidebar/test/web/` renders the composed sidebar with a pinned chat that has one child; it asserts the fold (`aria-label="Sub-agents of conversation <pinned id>"` and `Sub-agents · 1`) sits after the pinned row (`data-ui="pinned-row"`), its child's `data-child-conversation` is absent in the first render before the fold opens and appears after opening, and a pinned chat without children has no fold. It fails on the base revision, where the pinned chat has no fold.
3. `extensions/sidebar/README.md` states that an ordinary chat row and a pinned chat row render the subagent fold under the row, closed by default, owned by `subagents`; the sentence that a chat row does not list its subagents is gone. Check: read the "Ordinary conversations" and "Pinned chats" sections of `extensions/sidebar/README.md`; both state the fold shows under the chat row with that behavior, and neither says a chat row does not list its subagents.
4. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review (`refinement-review`) of Draft 1 was run after the user asked for it in #313796 (message 3111). No blocker and no finding for the user. Findings and results:

- Criterion 2 did not prove "closed by default" for a pinned chat: Fixed. Criterion 2 now asserts the child is absent in the first render before the fold opens and appears after opening.
- Criterion 1 named chats the `seed()` fixture does not hold, and the test helper opens every fold: Fixed. Criteria 1 and 2 state the first render before the fold opens and the chats the check names; the test adds those chats and renders before the toggles.
- Base-revision failure: No change. On the base revision `ordinary.tsx` and `pinned.tsx` render no fold, so the fold and child assertions fail; the no-children assertions pass, which is expected.
- Pinned fold placement and the existing `pinned.test.ts` mocks: Minor, settled. The implementer may render the fold in `PinnedList`'s map or inside `PinnedRow`; if inside `PinnedRow`, the existing test's `@/sdk` mock gains `useConversations` and `ParkedRuns` because `Fold` reads them. The Files list covers the tests.
- Stale mock path: Fixed. `sidebar-mock.png` is in `/home/node/refine/ULT-79/`, the out-of-scope note mock is removed, and Outcome names `sidebar-mock.png`.
- Documentation: No change. `extensions/sidebar/README.md` is the only document this change makes false and is in Files and criterion 3; `extensions/subagents/README.md`, `docs/extensions/slots.md` and `docs/architecture/core-and-extensions.md` do not say which rows show the fold and stay true.

The three review questions, answered by the review and confirmed here:
- Would each check tell the approved behavior apart from its absence? Yes. Criteria 1 and 2 fail on the base revision at the missing fold; the no-children parts pass before and after.
- Can the branch obtain the evidence before submission? Yes. Both tests are fast sidebar tests without a server, and the README is in the branch. No post-landing check.
- Is each test a fast test at the smallest boundary? Yes. The composed sidebar render proves placement in the real facets without a server; the fold's own logic stays covered by its existing fast test.

Final criteria check: each criterion names its evidence; criteria 1 and 2 are fast tests that fail before and pass after; criterion 3 is a document observation; criterion 4 is the standard review criterion. No criterion mixes evidence types or includes a post-landing check.

Documentation check: the only lasting statement this change makes false is `extensions/sidebar/README.md` ("The row does not list the chat's subagents."). It is in Files and criterion 3; the behavioral change needs implementation, so no document lands from this refinement branch. No follow-up task.

Refinement in progress, #313796. User decision (message 3118): the pinned chat row at the top shows its subagents open as a branch row does, not folded. In the ordinary chat list at the bottom, the chat row keeps the fold closed by default. This changes Draft 2 criterion 2 and the Outcome: the ordinary chat row uses the closed folded list; the pinned chat row uses the always-open one-line child rows that an In flight branch row shows. The scope stays sidebar rows only.

Refinement in progress, #313796. Independent review (refinement-review) of Draft 3 after the user's pinned-row amendment. One finding is for the user and stays open pending the answer: a pinned chat row shows every subagent with no fold, so a long pinned chat would grow the top of the sidebar without limit (SubagentLines lists every child at every depth, with no state filter). Minor findings, settled in the draft:
- Criterion 2 must scope the no-children assertion inside the pinned group (`data-sidebar-pinned`) and use a second pinned chat; the page already has children under @ultimate and a branch.
- Criterion 2 must distinguish the one-line `SubagentLine` rows from `ChildRow` cards and prove nesting: assert the `└` glyph and a grandchild too.
- Criterion 1 must do its own first render before opening folds; `renderSidebar()` opens every fold before returning.
- The pinned lines can render in `PinnedList`'s map or inside `PinnedRow`; if inside `PinnedRow`, the existing `pinned.test.ts` mock gains `useConversations` and `ParkedRuns`. Lines go before `UnderRow`.
Base-revision failure claims are true; no criterion needs a post-landing check; the only false document is `extensions/sidebar/README.md`; the `SubagentLine` code comment saying "under an In flight branch" becomes slightly stale but is outside the Files list.

Refinement in progress, #313796. User decision (messages 3131 and 3135): a pinned chat row has a fold for its subagents that starts open. It shows all its subagent lines when the page loads, as an In flight branch row does, and the fold trigger hides them when clicked; clicking again shows them. There is no cap on the list and no hiding of settled children: the fold is the control. This supersedes the Draft 2 and Draft 3 reading that the pinned row shows the open lines with no fold. The ordinary chat row in the lower list keeps the fold closed by default.

Refinement in progress, #313796. Independent review (refinement-review) of Draft 4 after the user's pinned-fold decision (messages 3131 and 3135): no blocker and no finding for the user; four minor findings, all settled in Draft 4:
1. The default-open fold's mode had no fold-level test: Fixed; new criterion 3 tests it in `extensions/subagents/test/web/` (open by default, close hides and records the hidden state, open shows again). Criterion 2 now tests placement in the composed sidebar.
2. The composed test helpers open every fold and the Collapsible mock always renders children: Fixed; criteria 1 and 2 state the first render happens before any fold opens, and the open list mounts only while the fold is open, as the existing fold does. The implementer renders the slot directly and selects the pinned fold's toggle for the close and open steps.
3. The hidden state key was unnamed: Fixed; the default-open fold uses a separate UI state key under `ext.conversations.*` for hidden chat ids, and criterion 4 requires the subagents README to name it. Pinning starts open and unpinning keeps the ordinary fold's old state; the two states stay separate (non-goal).
4. The count and depth of the open list were open: Fixed; the pinned open list shows all descendants, and `N` is the number of lines the trigger hides. Criterion 3 seeds two children and one grandchild and asserts `Sub-agents · 3` and all three rows.

Draft 4 (unapproved), #313796

### Problem

In the sidebar, subagents show under @ultimate's row, each standing agent row, each In flight branch and each Earlier or Concluded branch. An ordinary chat row and a pinned chat row show none, although an ordinary chat can start subagents. The reader cannot tell from the sidebar that the chat delegated work, so they must open it and scroll the transcript for the `subagent` call cards.

**Why:** the user's words: "ordinary chats do not have any subagents, but they run subagents, so it's a bit confusing." Success: the sidebar shows a chat's subagents under its row, as it does for the other rows. The user also said the scope is the sidebar rows only, and amended the pinned row: a pinned chat shows its subagents open as a branch row does, with a fold so the user can hide them.

### Outcome

An ordinary chat row in the lower chat list shows the chat's subagents under the row, in the existing `subagents` fold: a closed `Sub-agents · N` line as under a standing agent row, and opening it shows each child row. The ordinary fold keeps its existing count of direct children.

A pinned chat row at the top shows its subagents open when the page loads, as an In flight branch row does: every child line at its depth, all shown. A fold trigger `Sub-agents · N` sits above them, where `N` is the number of lines the trigger hides; a click hides the lines, a second click shows them, and the hidden state persists like the other folds. A chat without subagents shows nothing under its row and no extra space. The two components keep their existing nesting, look and states; the only new visual is the fold trigger on the pinned chat.

The mock shown in #313796 (`sidebar-mock.png`) pictures the current sidebar rows: the fold under an ordinary chat row closed and open, and the pinned chat row with its fold open over the one-line child rows.

### Scope

**Size:** small change, two modules (`extensions/sidebar` and `extensions/subagents`). It reuses the fold and the one-line child rows that `subagents` owns.

**Non-goals:**
- Do not change note cards (`Note from #N`), `Finished` cards or landing cards. The user said they are outside the scope; they stay as they are.
- Do not change In flight branch rows (they keep no fold), Earlier or Concluded branch rows, standing agent rows or @ultimate's row.
- Do not cap the pinned chat's subagent list and do not hide finished children; the fold is the control.
- Do not carry a pinned chat's hidden choice to its ordinary row when it is unpinned, or the reverse; the two fold states stay separate.
- Do not change thread rows, the lander row or the automations section.
- Do not change the subagent rows' look, text, states or nesting, or the ordinary fold's closed-by-default behavior or its storage (`ext.conversations.expanded`).
- Do not change the chat row's menu, title, state, pin or unpin behavior, or the `sidebar` layout.

**Files:**
- `extensions/sidebar/` (source, README, tests): the ordinary chat list renders the `subagents` fold closed by default for each chat; the pinned row renders the `subagents` default-open fold for each pinned chat; the README states both.
- `extensions/subagents/` (source, README, tests): the fold gets a default-open mode that shows the one-line child rows, hides them on a click and records that choice in a separate UI state key under `ext.conversations.*`; the README states it.

**Related tasks:**
- ULT-81 Move the ordinary chat list into an extension of its own: it will move the ordinary chat list later. This task adds the fold to the current list; either task may land first.

### Acceptance criteria

1. An ordinary chat row shows the folded `Sub-agents · N` list when the chat has subagents: closed by default, opening it shows the chat's children as rows, and a chat without subagents shows no fold. Check: one fast web test in `extensions/sidebar/test/web/` renders the composed sidebar with an unpinned chat that has one child and one chat that has none; it renders the slot directly for the first render before any fold opens. It asserts the first chat has `aria-label="Sub-agents of conversation <chat id>"` and `Sub-agents · 1`; its child's `data-child-conversation` is absent in the first render and appears after opening; the chat without children has no fold. It fails on the base revision, where neither chat has a fold.
2. A pinned chat row shows its subagents open when the page loads, as an In flight branch row does: one-line child rows inside the pinned group (`data-sidebar-pinned`), with a `Sub-agents · N` fold trigger above them. Check: one fast web test in `extensions/sidebar/test/web/` renders the composed sidebar for the first render before any fold opens, with a pinned chat that has two children and a second pinned chat without children. It asserts the first chat's fold trigger (`aria-label="Sub-agents of conversation <pinned id>"` and `Sub-agents · 2`) and both children's `data-child-conversation` one-line rows (with the `└` glyph) appear inside `data-sidebar-pinned` after its pinned row (`data-ui="pinned-row"`), and the second pinned chat has no fold and no child rows in the pinned group. It fails on the base revision, where the pinned chat shows no subagents.
3. The default-open fold mode shows the one-line rows for every descendant when it starts, hides them when closed, and shows them again when opened. Check: one fast web test in `extensions/subagents/test/web/` renders the default-open fold for a chat with two children and one grandchild, with no stored hidden state; it asserts the trigger reads `Sub-agents · 3` and all three `data-child-conversation` one-line rows appear in the first render. After closing the fold, the rows disappear and a render with the same saved UI state keeps them hidden. After opening it, the rows appear again. It fails on the base revision, where the fold has no default-open mode.
4. `extensions/sidebar/README.md` states that an ordinary chat row renders the subagent fold closed by default, and a pinned chat row shows its subagents open with a fold that hides them; it names the fold and its open one-line rows as owned by `subagents`, and the sentence that a chat row does not list its subagents is gone. `extensions/subagents/README.md` states the fold's default-open mode, that its `N` is the number of one-line child rows it hides including descendants, and the UI state key under `ext.conversations.*` that records the hidden chats. Check: read the "Ordinary conversations" and "Pinned chats" sections of `extensions/sidebar/README.md` and the sidebar section of `extensions/subagents/README.md`; each states these behavior facts and where the fold state is kept, and neither says a chat row omits its subagents.
5. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review (`refinement-review`) of Draft 4 was run after the user's pinned-fold decision in messages 3131 and 3135. No blocker and no finding for the user. Four minor findings, all settled here:

- The default-open fold's mode had no fold-level test: Fixed. Criterion 3 tests the mode in `extensions/subagents/test/web/`: open by default, close hides and records the hidden state, open shows again. Criterion 2 tests placement in the composed sidebar.
- The composed test helpers open every fold, and the Collapsible mock always renders its children: Fixed. Criteria 1 and 2 state that the first render happens before any fold opens, and the open list mounts only while the fold is open, as the existing fold does. The implementer renders the slot directly and selects the pinned fold's toggle for the close and open steps.
- The hidden state key was unnamed: Fixed. The default-open fold uses a separate UI state key under `ext.conversations.*` for hidden chat ids, and criterion 4 requires the subagents README to name it. Pinning starts open and unpinning keeps the ordinary fold's old state; a non-goal states that the two states stay separate.
- The count and depth of the open list were open: Fixed. The pinned open list shows all descendants, and `N` is the number of lines the trigger hides. Criterion 3 seeds two children and one grandchild and asserts `Sub-agents · 3` and all three rows.

An earlier independent review of Draft 1 and the amended pinned-row draft found no blocker; its minor findings were closed in Draft 2 and the pinned amendment. The base-revision failure claims are true: `ordinary.tsx` and `pinned.tsx` render no fold or child rows, so the positive assertions fail; the no-children assertions pass on the base and after.

The three review questions, answered by the review and confirmed here:
- Would each check tell the approved behavior apart from its absence? Yes. Criteria 1 and 2 fail on the base revision at the missing fold and lines; criterion 3 fails at the missing default-open mode.
- Can the branch obtain the evidence before submission? Yes. All three tests are fast web tests without a server, and both READMEs are in the branch. No post-landing check.
- Is each test a fast test at the smallest boundary? Yes. The composed sidebar render proves placement in the real facets; the fold-level test proves the new mode; the fold's existing behavior stays covered by its existing fast test.

Final criteria check: each criterion names its evidence; criteria 1 and 2 are fast tests that fail before and pass after; criterion 3 is a fast fold-level test that fails before and passes after; criterion 4 is a document observation; criterion 5 is the standard review criterion. No criterion mixes evidence types or includes a post-landing check.

Documentation check: the lasting statements this change makes false or incomplete are `extensions/sidebar/README.md` ("The row does not list the chat's subagents.") and `extensions/subagents/README.md` (the fold state only in `ext.conversations.expanded`). Both are in Files and criterion 4; the behavior needs implementation, so no document lands from this refinement branch. `docs/extensions/slots.md` and `docs/architecture/core-and-extensions.md` stay true. No follow-up task.

Approved by the user on 2026-12-19 in #313796, from the approval card with option "Approve and request implementation" and draft label Draft 4 (unapproved), #313796.

Rejected: add the subagent fold to note cards, `Finished` cards and landing cards: the user said this is outside the scope; the task shows sidebar rows only.
Rejected: give the pinned chat row open subagent lines with no fold: the user said a pinned chat will have a fold so they can hide the list if they want.
Rejected: cap the pinned list or hide finished children: the user chose the fold as the control, with no cap and no hiding of finished children.
Rejected: give the pinned chat row a fold closed by default: the user chose it starts open, as an In flight branch row does, and a click hides it.

Refinement review for Draft 4 (independent, refinement-review): no blocker and no finding for the user; four minor findings, all fixed before approval.
- The default-open fold mode needed a fold-level test: fixed; criterion 3 tests open by default, close hides and records the hidden state, and open shows again; criterion 2 covers placement.
- The composed test helpers open every fold and the Collapsible mock always renders children: fixed; criteria 1 and 2 state the first render happens before any fold opens, and the open list mounts only while the fold is open; the test renders the slot directly and selects the pinned fold's toggle.
- The hidden state key was unnamed: fixed; the default-open fold uses a separate UI state key under `ext.conversations.*` for hidden chat ids; criterion 4 requires the subagents README to name it; a non-goal keeps the ordinary and pinned fold states separate.
- The count and depth of the open list were open: fixed; the pinned open list shows all descendants, and `N` is the number of lines the trigger hides; criterion 3 seeds two children and one grandchild and asserts `Sub-agents · 3` and all three rows.
Earlier reviews (Draft 1 and the amended pinned draft) also found no blocker and no finding for the user; their minor findings were closed in Draft 2 and the pinned amendment before Draft 4. The full criteria and review reports remain in the Draft 4 note.

Implementation evidence, commit dd1d2433c (branch ultimate/2d418b-319979).

Acceptance criteria:
1. Ordinary chat row fold. Test: extensions/sidebar/test/web/composed.test.ts "shows the subagents of an ordinary chat row as a closed fold, and none for a chat without subagents". It renders the sidebar slot directly before any fold opens, with unpinned chat 50 that has child 51 and chat 60 without children. It asserts aria-label="Sub-agents of conversation 50" and Sub-agents · 1, child 51 absent in the first render, no fold for chat 60, and child 51 present after opening the fold of chat 50. Base revision cfcb1c19a: failed (fold for conversation 50 missing, expected -1 to be greater than -1). After the change: passed.
2. Pinned chat row shows its subagents open with a fold trigger. Test: extensions/sidebar/test/web/composed.test.ts "shows the subagents of a pinned chat open in the pinned group, with a fold trigger that hides the lines". It renders the sidebar slot directly with pinned chats 22 (children 61 and 62) and 23 (no children). It asserts inside data-sidebar-pinned: the trigger aria-label="Sub-agents of conversation 22" and Sub-agents · 2 after the pinned row of 22, both children's data-child-conversation one-line rows (mx-2 flex h-6, └ glyph) between row 22 and row 23, and no fold or child rows for chat 23. Base revision cfcb1c19a: failed (trigger for conversation 22 missing). After the change: passed.
3. Default-open fold mode. Test: extensions/subagents/test/web/fold.test.ts "starts a default-open fold open with every descendant, hides its lines when closed, and shows them again". It renders SubagentFold with defaultOpen for chat 1 (children 2 and 3, grandchild 4, plus non-subagent conversation 5 with parent 1 and no ownerTaskId), with no stored hidden state. It asserts the trigger reads Sub-agents · 3, rows 2, 3 and 4 show in the first render with depth padding, and conversation 5 is not listed. After closing, state.hidden is [1], the rows disappear, and a render with that saved state keeps them hidden; after opening, state.hidden is [] and the rows return; hiding chat 1 with chat 9 already hidden keeps [9, 1] and returns to [9]. Base revision cfcb1c19a: failed (expected Sub-agents · 3, received Sub-agents · 2). After the change: passed.
4. READMEs. Observed in extensions/sidebar/README.md "Ordinary conversations": the row renders the subagents fold closed by default, owned by subagents, and the sentence that the row does not list the chat's subagents is gone. Observed in "Pinned chats": the pinned row shows its subagents open with the subagents one-line child rows under a Sub-agents · N fold trigger that hides them. Observed in extensions/subagents/README.md "Sidebar and points": the default-open mode starts open with one-line rows for every descendant, N is the number of one-line child rows it hides including descendants, and hidden chats are stored in ext.conversations.subagentsHidden.
5. Code review: pending.

Checks:
- pnpm test --run extensions/subagents extensions/sidebar: 25 files, 174 tests passed.
- pnpm exec vp check --no-fmt (changed ts/tsx files): found no warnings, lint errors, or type errors.
- pnpm exec vp lint (changed ts/tsx files): 0 warnings, 0 errors.
- Mutation run (recorded in commit dd1d2433c): 47 killed, 0 timeout, 1 survived (equivalent: rows.tsx:298:64 initial ["Stryker was here"] on ext.conversations.subagentsHidden; applied by hand, fold.test.ts and composed.test.ts passed with 10 tests).

Drift: none from the approved Files list or behavior.

Review, #320675, range cfcb1c19a..dd1d2433c: NEEDS CHANGES
- [P2] changed files are not formatted, extensions/subagents/rows.tsx, extensions/sidebar/test/web/composed.test.ts, extensions/subagents/test/web/fold.test.ts: fix in the next commit with vp fmt and a full vp check.
- [P3] stale ids in ext.conversations.subagentsHidden, extensions/subagents/rows.tsx:298: no change; the task does not ask for pruning.
- [P3] commit message paraphrases the base-revision failures: no change; the cited fold count failure is exact and the review accepted the evidence.
Decisions: none

Review follow-up, #320675, range dd1d2433c..9611ed6d3: APPROVED. Whole range covered: cfcb1c19a..9611ed6d3.
- [P2] changed files are not formatted: fixed in 9611ed6d3.
- [P3] stale ids in ext.conversations.subagentsHidden: no change; non-blocking and not in task scope.
- [P3] commit message paraphrases base-revision failures: no change; evidence accepted.
Decisions: none

Criterion 5 is now met: the reviews cover the submitted tip 9611ed6d3.
Mutation run at tip 9611ed6d3: 48 killed, 0 timeout, 1 survived (equivalent rows.tsx:298:64 initial ["Stryker was here"]; applied by hand, 10 tests passed), 0 no coverage.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T13:43:11Z

---

Landing audit #320930 checked 9611ed6: passed.
- Criterion 1: met. Commit dd1d2433c runs the fast test "shows the subagents of an ordinary chat row as a closed fold, and none for a chat without subagents" in extensions/sidebar/test/web/composed.test.ts. At the tip the test renders the slot directly with unpinned chat 50 (child 51) and chat 60 (no children). It asserts aria-label="Sub-agents of conversation 50" and Sub-agents · 1, child 51 absent in the first render, no fold for chat 60, and child 51 present after opening. It failed on base cfcb1c19a and passed after the change.
- Criterion 2: met. Commit dd1d2433c runs the fast test "shows the subagents of a pinned chat open in the pinned group, with a fold trigger that hides the lines" in extensions/sidebar/test/web/composed.test.ts. At the tip the test asserts, inside data-sidebar-pinned, the trigger aria-label="Sub-agents of conversation 22" and Sub-agents · 2 after its pinned row, both children's one-line rows with the └ glyph and mx-2 flex h-6 class before the next pinned row, and no fold or child rows for pinned chat 23. It failed on base cfcb1c19a and passed after the change.
- Criterion 3: met. Commit dd1d2433c runs the fast test "starts a default-open fold open with every descendant, hides its lines when closed, and shows them again" in extensions/subagents/test/web/fold.test.ts. At the tip the test asserts the trigger Sub-agents · 3 and the three rows 2, 3 and 4 (not non-subagent 5) in the first render with no stored hidden state, hidden state [1] and no rows after closing, hidden state [] and rows back after opening, and that other hidden ids stay. It failed on base cfcb1c19a and passed after the change.
- Criterion 4: met. At tip 9611ed6d3, extensions/sidebar/README.md "Ordinary conversations" states that the subagents extension renders the chat's subagent fold, closed by default, and the old sentence that the row does not list its subagents is gone. "Pinned chats" states that the pinned row shows its subagents open on load with the subagents one-line child rows under a Sub-agents · N fold trigger that hides and shows them. extensions/subagents/README.md "Sidebar and points" states the default-open mode starts open with one-line rows for every descendant, N counts the one-line child rows it hides including descendants, and hidden chats are kept in ext.conversations.subagentsHidden.
- Criterion 5: met. Review #320675, range cfcb1c19a..dd1d2433c, and its follow-up range dd1d2433c..9611ed6d3 cover the submitted tip. The P2 finding (formatting of the changed files) is fixed in 9611ed6d3. The two P3 findings have no change with reasons, and P3 findings need no result.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 493cae28338f5692fc4c8e504d4d07a4acf2a5f7 on ulti-agent-main (#24069), 3 commits.

The branch shows a chat's subagents in the sidebar. An ordinary chat row renders the subagents fold closed by default, and a pinned chat row shows the default-open fold with one-line rows for every descendant and a trigger that hides them. The hidden chats are stored in ext.conversations.subagentsHidden. Commit dd1d2433c records the fast tests for the ordinary chat fold, the pinned chat fold and the default-open fold mode, all failing on base cfcb1c19a and passing after the change. Both READMEs state the new behavior and the state key. Review #320675 covers the tip 9611ed6d3, and its P2 finding is fixed in 9611ed6d3. No limit remains open.
<!-- SECTION:FINAL_SUMMARY:END -->

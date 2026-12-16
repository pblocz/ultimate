---
id: ULT-138
title: Do not nest a landed branch under the @ultimate or standing agent row
status: To refine
assignee: []
created_date: '2026-12-15T21:53:25Z'
updated_date: '2026-12-16T00:33:00Z'
labels:
  - ui
  - sidebar
  - lineage
milestone: m-6
dependencies: []
priority: medium
type: bug
ordinal: 171000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "a branch shows only in In flight, Earlier or Concluded, never nested under the @ultimate row or a standing agent row." The user confirmed this expected behavior and said the legacy behavior is important (refinement #244765, messages 2478 and 249458).

What the code does today: in `extensions/lineage/sidebar.tsx`, `tree()` draws `ownBranches` under every row it renders (`data-branches-of`). A branch forked from the @ultimate conversation has `branchOf.conversationId` equal to the @ultimate conversation's id, because the `branch` tool forks the caller (`extensions/lineage/branch.ts`). When that branch is not open (Earlier or Concluded), it renders nested under the @ultimate row and also in Earlier or Concluded, so it appears twice. The same applies to a branch forked from a standing agent row.

Reachability: branches that @ultimate starts fork its conversation (#185592 in this project), so the case is live; after landing, each such branch would nest under the @ultimate row.

Related: ULT-80 (Refactor the sidebar slots and who owns each part) records the expected behavior as Decision 6 in its refinement draft (#244765). The fix is independent of that sidebar refactor.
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
Refinement in progress, #253542. Checked the code at 6922680f2:
- The duplicate is live for a landed branch forked from @ultimate or a standing agent. The tree draws the branch under that standing row (`data-branches-of`), and the Earlier list counts it too. A concluded branch of such a row already shows only in Concluded, and an open branch shows only in In flight. Draft fix: draw no branch list under the @ultimate or standing agent rows, and keep the Earlier and Concluded lists as they are.
- The change is a small change in one module, `extensions/lineage`. The independent refinement review was skipped for that reason; #253542 asked the three review questions itself. Criteria 1 and 2 fail on the base revision because the branch list under the @ultimate row and under the standing agent row is present. Criteria 3 to 6 pass before and after. Criteria 1 to 6 are fast render tests at the sidebar tree boundary, criterion 7 is a document read, and criterion 8 is the standard review criterion. Every criterion is proved before submission; there is no post-landing check.
- Documentation check: no document states the old nesting. The rule is lasting and only true after the code change, so `extensions/lineage/README.md` is in Files with criterion 7: the UI section says that a branch shows in In flight, Earlier or Concluded, never nested under the @ultimate row or a standing agent row.
- Relationships: no dependency and no dependent. ULT-80 (In progress) refactors the sidebar into contributions and touches the same files. That is an overlap without an order, recorded as a Related task in the draft. Milestone m-6 fits.
- Draft fix (agent, not a user decision): criteria 3 to 6 guard Concluded, In flight, ordinary-source nesting and the subagent fold.

Refinement in progress, #253542. User decision (message 2514, after the clarification in message 2505): remove all branch nesting, not only the nesting under the @ultimate and standing agent rows. The earlier draft kept nesting under ordinary conversations; that non-goal is removed.

The revised draft makes every branch its own row in In flight, Earlier or Concluded. It removes the legacy branch-nesting code, the branch list under a conversation row, and the filters that kept a branch out of Earlier and Concluded while its source was in the same list. `extensions/lineage/README.md` states the rule in general terms: a branch shows only in In flight, Earlier or Concluded, never nested under another conversation row.

Revised criteria: 1 and 2 keep the landed @ultimate and standing agent cases (fail on the base revision); 3 covers a landed branch of an ordinary conversation as its own row in Earlier (fails on the base revision); 4 covers a concluded branch of an ordinary conversation or another branch as its own row in Concluded (fails on the base revision); 5 keeps the concluded @ultimate and standing agent case as a regression check (passes before and after); 6 keeps an open branch in In flight (passes before and after); 7 keeps the subagent fold and the rows under @ultimate's row (passes before and after); 8 is the README check; 9 is the standard review criterion.

Refinement in progress, #253542. Code check at 6922680f2 for the user's question whether the code that nests branches under another row is actually legacy and unused:
- Origin: the branch list under a source row comes from the October 2026 project tree (`e70785fff`, `13cfe2379`). It is old code, kept through the later sidebar moves.
- Reachability today: it is not dead code. It still runs in two cases:
  1. Earlier: a landed branch can leave Concluded without a new input through the row menu's Resume (the Resume action clears the concluded state; its latest input stays before the landing, so the branch is neither open nor concluded). If its source is an ordinary chat or branch in Earlier, the branch nests under that source row. If its source is @ultimate or a standing agent, the branch nests under the standing row and also shows as an Earlier row, which is the ULT-138 duplicate.
  2. Concluded: a concluded branch whose source conversation is also concluded (for example, the user concludes an ordinary chat that has a concluded branch) nests under that source row and is left out of the top-level Concluded list.
- Today's data: all 201 branches in this project are concluded. 190 fork conversation 1 (unlisted), 8 fork @ultimate #185592, 2 fork #166947 (an old standing agent not in the current standing index) and 1 forks the ordinary chat #196723. No branch is nested today because no concluded branch has a concluded source in the same list.
- Consequence: removing the branch-nesting code changes the behavior of the reachable cases above; it does not preserve them. Removing only the nesting under @ultimate and standing agent rows fixes the duplicate and keeps ordinary nesting, but leaves the legacy code.
- The draft is paused pending the user's choice on which of these results the task should produce.

Refinement in progress, #253542. Follow-up check for the reproduction question (message 2534):
- The workspaces document on conversation 1 has 50 results, 23 landed, all 23 for branches forked from conversation 1. Conversation 1 is unlisted from the sidebar, so resuming one of those landed branches puts it in Earlier as its own row and does not nest it under any row. No landed branch in this project forks @ultimate, a standing agent or an ordinary chat.
- Concluding a conversation that has a concluded branch reproduces nesting now with existing data: #166947 ("Close ULT-95.9 and Reconcile Ledger Records", an old standing agent not in the current standing index) has concluded branches #176525 and #176671; #196723 ("Document Settings Keys in Self-Docs", an ordinary chat) has concluded branch #197797. Clicking the row menu's Conclude on #166947 or #196723 moves it to Concluded, and its concluded branches then nest under it in Concluded instead of showing as rows.
- The duplicate under @ultimate or a standing agent row needs a landed branch whose source is that row. None exists today. It needs a new branch forked from @ultimate (the Branch mode in @ultimate's composer or the `branch` tool) or from a standing agent or ordinary chat, then a landing, then the row menu's Resume without a new message. The branch leaves Concluded, is not open because its latest input is before the landing, and enters Earlier; its source row is also in a list, so the tree nests it there, and for @ultimate or a standing agent source it also shows as an Earlier row.
- So the nesting code is not unused. The Concluded case is reachable now by concluding a conversation that has a concluded branch; the Earlier and duplicate cases need a landed branch whose source is not conversation 1, plus Resume without a new message.

Refinement in progress, #253542. Correction of the reproduction note above (user message 2536):
- Ordinary chats are not in the lineage tree's Earlier list. The sidebar extension supplies them as unlisted (`sidebar.unlisted`), and their row menu has no Conclude. So concluding the ordinary chat #196723 is not possible, and that reproduction was wrong. Its concluded branch #197797 stays in Concluded as its own row.
- The only nesting reachable with existing data is the old standing agent #166947 (label `agent`, not in the current standing index): it sits in Earlier with a Conclude menu. Concluding it puts its concluded branches #176525 and #176671 nested under it in Concluded.
- The duplicate under @ultimate or a standing agent row needs a landed branch from @ultimate or a standing agent (which is in Concluded after landing), then Resume from its row menu without a new message. Manual Conclude does not cause it, because a branched concluded conversation only nests under its source when the source is also concluded; @ultimate and standing agents cannot be concluded. All 23 landed branches today fork conversation 1 (unlisted), so no landed branch from @ultimate or a standing agent exists now.

Refinement in progress, #253542. User decision (message 2544): remove all branch nesting. The user asked whether anything is lost and confirmed the assumption that a concluded branch of @ultimate still concludes normally without the nesting. Answer given: nothing is lost. A branch stays in the list it is in today: open in In flight, landed and not concluded in Earlier, concluded in Concluded. Only the nested copy under a source row is removed. The subagent fold, the rows under a conversation row and the branch actions are unchanged.

The final draft is the earlier all-nesting removal draft, corrected for the reproduction finding: criteria 1 and 2 cover a landed un-concluded branch of @ultimate and a standing agent; criterion 3 covers a landed un-concluded branch of another branch; criterion 4 covers a concluded branch of a concluded source (the existing-data case through the old standing agent #166947); criterion 5 keeps a concluded branch of @ultimate or a standing agent as a regression check; criterion 6 keeps an open branch in In flight; criterion 7 keeps the subagent fold and the rows under @ultimate's row; criterion 8 is the README rule; criterion 9 is the standard review criterion.
<!-- SECTION:NOTES:END -->

---
id: ULT-138
title: Do not nest a landed branch under the @ultimate or standing agent row
status: Done
assignee: []
created_date: '2026-12-15T21:53:25Z'
updated_date: '2026-12-16T01:00:53Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A landed branch forked from @ultimate that is not concluded shows once as its own row in Earlier and never under the @ultimate row. Check: one fast test in `extensions/lineage/test/web/` renders @ultimate with its landed, un-concluded branch, opens Earlier, and asserts the branch row appears once in the Earlier region and no branch list is drawn under the @ultimate row. Fails on the base revision: the branch also sits under the @ultimate row.
- [x] #2 A landed branch forked from a standing agent that is not concluded shows once as its own row in Earlier and never under that agent's row. Check: one fast test in `extensions/lineage/test/web/` renders a standing agent with its landed, un-concluded branch, opens Earlier, and asserts the branch row appears once in the Earlier region and no branch list is drawn under the agent's row. Fails on the base revision: the branch also sits under the agent's row.
- [x] #3 A landed branch forked from another branch that is not concluded shows once as its own row in Earlier, never under the source branch's row. Check: one fast test in `extensions/lineage/test/web/` renders a landed, un-concluded branch and its landed, un-concluded child branch, opens Earlier, and asserts both appear once as rows in the Earlier region and no branch list is drawn under the source branch's row. Fails on the base revision: Earlier lists only the source branch and the child sits under its row.
- [x] #4 A concluded branch forked from a concluded conversation that the tree lists shows once as its own row in Concluded, not under that conversation's row. Check: one fast test in `extensions/lineage/test/web/` renders a concluded conversation (a former standing agent) and its concluded branch, opens Concluded, and asserts both appear once as rows in the Concluded region and no branch list is drawn under the source's row. Fails on the base revision: Concluded counts only the source row and the branch sits under it.
- [x] #5 A concluded branch forked from @ultimate or a standing agent shows once in Concluded and does not nest under the standing row. Check: one fast test in `extensions/lineage/test/web/` renders @ultimate and a standing agent, each with a concluded branch, opens Concluded, and asserts each branch row appears once in the Concluded region and no branch list is drawn under either standing row. Passes unchanged before and after the change.
- [x] #6 An open branch stays in In flight and does not nest under any conversation row. Check: one fast test in `extensions/lineage/test/web/` renders @ultimate, a standing agent and another branch, each with an open branch, and asserts each open branch is in the In flight region and no branch list is drawn under any of the three source rows. Passes unchanged before and after the change.
- [x] #7 The subagent fold and the rows under @ultimate's row still show under it. Check: the existing fast test in `extensions/lineage/test/web/` that asserts `Sub-agents · 1` and the row under @ultimate's conversation passes unchanged before and after the change.
- [x] #8 The lineage README states the rule. Check: read the UI section of `extensions/lineage/README.md`; it says a branch shows only in In flight, Earlier or Concluded, never nested under another conversation row.
- [x] #9 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The project tree has legacy code that nests a branch under its source conversation's row when the branch is not open. Normal use does not reach it: a branch is open in In flight or concluded in Concluded, and a concluded branch shows as its own row unless its source is also concluded. The old code still runs in two manual cases: resuming a landed branch forked from @ultimate or a standing agent without sending a message, which shows it under the standing row and also in Earlier; and concluding an old standing agent that has concluded branches, which nests those branches under it in Concluded.

**Why:** the user's words: "a branch shows only in In flight, Earlier or Concluded, never nested under the @ultimate row or a standing agent row." In message 2544 the user chose to remove all branch nesting and confirmed that nothing is lost: each branch stays in its list.

### Outcome

The branch-nesting code is gone. Every branch shows once as its own row in In flight, Earlier or Concluded, and no conversation row has a branch list under it. Normal use keeps the same result.

### Scope

**Size:** small change

**Non-goals:**
- Do not change the In flight, Earlier or Concluded lists beyond removing branch nesting; each branch stays in the list it is in today.
- Do not change the row look, labels, states or section order.
- Do not change the subagent fold or the rows another extension shows under a conversation row, including the threads under their source.
- Do not change how a branch forks, opens, lands, resumes or concludes.

**Files:**
- `extensions/lineage/sidebar.tsx`: remove the branch-nesting code, the branch list under a conversation row, and the filters that kept a branch out of Earlier and Concluded while its source was in the same list.
- `extensions/lineage/README.md`: the UI section states the rule.

**Related tasks:**
- ULT-80 Refactor the sidebar slots and who owns each part: it moves the branch lists and the standing rows into new sidebar contributions and touches the same files. Either can go first; the rule applies to both.

**Post-landing check:** none. Every criterion is proved before submission.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-16 in #253542.

Rejected: remove nesting only under the @ultimate and standing agent rows, because the user chose to remove all branch nesting (message 2544).
Rejected: make no code change, because the user chose to remove the branch-nesting code (message 2544).

Refinement review (independent review skipped): the change touches one module, `extensions/lineage`, and its behavior is clear from the user's decision in message 2544. The three review questions were answered in #253542:
- Each check tells the behavior apart from its absence: criteria 1 to 4 fail on the base revision; criteria 5 to 7 pass before and after; criterion 8 checks the README text; criterion 9 is the standard review criterion.
- Evidence is obtainable before submission: criteria 1 to 7 are fast render tests in `extensions/lineage/test/web/`, criterion 8 is a document read, criterion 9 is the review record. No post-landing check.
- Each test is a fast test at the smallest boundary: the sidebar tree renders to static markup with its real branch-list logic; no browser, server or e2e test is needed.
No finding needed a change. Documentation check: no document states the old nesting. The lasting rule becomes true with the code change, so `extensions/lineage/README.md` is in Files with criterion 8.

Implementation ULT-138, src range cb2c85817..167a29166 (root branch tip d7a80abf).

Acceptance:
1. PASS. `extensions/lineage/test/web/tree.test.ts`, "shows a landed branch of @ultimate once in Earlier and never under the @ultimate row": renders @ultimate with landed un-concluded branch 12, opens Earlier, asserts data-standing="ultimate", Earlier · 1, branch row once in the Earlier region, data-conversation="12" count 1 in the whole HTML, and no data-branches-of. Base cb2c85817: failed (count 2). Tip 167a29166: passed.
2. PASS. Same file, "shows a landed branch of a standing agent once in Earlier and never under the agent row": renders standing agent 1 with landed un-concluded branch 12, opens Earlier, asserts data-standing="worker", Earlier · 1, branch row once in Earlier, data-conversation="12" count 1 in the whole HTML, no data-branches-of. Base cb2c85817: failed (count 2). Tip 167a29166: passed.
3. PASS. Same file, "shows a landed child branch of a landed branch as its own row in Earlier": renders landed un-concluded branch 5 and its landed un-concluded child 6, opens Earlier, asserts Earlier · 2, each row once in Earlier, child once in the whole HTML, no data-branches-of. Base cb2c85817: failed (Earlier · 1, child nested under 5). Tip 167a29166: passed.
4. PASS. Same file, "shows a concluded branch of a concluded conversation as its own row in Concluded": renders former standing agent 50 and its concluded branch 60, both in the concluded list, opens Concluded, asserts Concluded · 2, each row once in Concluded and branch once in the whole HTML, no data-branches-of. Base cb2c85817: failed (data-branches-of under 50). Tip 167a29166: passed.
5. PASS. Same file, "keeps a concluded branch of @ultimate and of a standing agent in Concluded": renders @ultimate and standing agent 2 each with a concluded branch, opens Concluded, asserts Concluded · 2, each branch row once in Concluded and in the whole HTML, no data-branches-of. Base cb2c85817: passed. Tip 167a29166: passed.
6. PASS. Same file, "keeps every open branch in In flight and never nests it under its source row": renders @ultimate, standing agent 2 and branch 12 each with an open branch, asserts each open branch 10..13 has data-in-flight once and no data-conversation row, no data-branches-of, and no Earlier or Concluded fold. Base cb2c85817: passed. Tip 167a29166: passed.
7. PASS. Existing tests in `extensions/lineage/test/web/tree.test.ts` pass unchanged: "keeps the tree structure..." and "keeps the subagent and under-source rows of a bound @ultimate under its provided row" (asserts data-ultimate-row, Sub-agents · 1, data-under-source="1"). Base cb2c85817: passed. Tip 167a29166: passed. An added test "draws a subagent under its conversation row only while its fold is open" covers the changed subagent tree call for mutation.
8. PASS. Read the UI section of `extensions/lineage/README.md` at 167a29166 (lines 196-198): "A branch shows only in In flight, Earlier or Concluded, never nested under another conversation row."
9. PASS. Review section below; APPROVED review #257366 covers cb2c85817..167a29166.

Checks:
- `pnpm test --run extensions/lineage/test/web/tree.test.ts` at tip 167a29166: 9 passed. At base cb2c85817 with the new tests: 4 failed, 4 passed.
- `pnpm test --run extensions/lineage/` at tip 167a29166: 26 files, 94 passed.
- `pnpm exec vp check --no-fmt extensions/lineage/sidebar.tsx extensions/lineage/test/web/tree.test.ts`: passed.
- `pnpm exec vp fmt --check extensions/lineage/sidebar.tsx extensions/lineage/test/web/tree.test.ts`: passed.
- `pnpm test:mutation --mutate extensions/lineage/sidebar.tsx:394-395,extensions/lineage/sidebar.tsx:562-562,extensions/lineage/sidebar.tsx:756-756 --testFiles extensions/lineage/test/web/tree.test.ts --ignoreStatic`: 12 killed, 0 survived, 0 timeout, 0 no coverage, 0 errors. The first run had 3 survivors and 2 no-coverage mutants on line 562 (subagent fold); the new fold test killed them.

Drift: none from the approved scope. The added subagent fold test covers a changed source line for mutation and is a test that serves the task. No source behavior outside the plan changed.

Review, #257366, range cb2c85817..167a29166: APPROVED
- [P3] Whole-HTML row counts for criteria 5 and 6 tests, extensions/lineage/test/web/tree.test.ts: fixed in 167a29166
- [P3] useState mock hook-order key comment, extensions/lineage/test/web/tree.test.ts: fixed in 167a29166
Decisions: none

Landing conflict resolved and ULT-138 reapplied on the merged main (src range 2d8982c43..d93955924, root branch tip 3ac4a557).

Merge: src commit fa57140e0 merges local ulti-agent-main 2d8982c43 (ULT-80 sidebar refactor). Its tree equals 2d8982c43; conflicts in extensions/lineage/README.md, sidebar.tsx and test/web/tree.test.ts were resolved by taking main, then the change was reapplied in src commit d93955924. ULT-80 moved @ultimate and standing-agent rows out of the lineage lists into their own header contributions, so lineage now owns only the In flight, Earlier and Concluded lists. This task removes the remaining branch nesting from those lists. No scope change; Files list areas unchanged.

Acceptance at tip d93955924:
1. PASS. `extensions/lineage/test/web/tree.test.ts`, "shows a landed branch of @ultimate once in Earlier and never under the @ultimate row": renders claimed @ultimate 1 and landed branch 24, asserts no data-conversation="1", Earlier · 1, branch row in the Earlier region once, whole-HTML count 1, no data-branches-of. Original base cb2c85817 failed (count 2, recorded in 1f41b4758). Merged base 2d8982c43 already passes because ULT-80 moved the standing row out of the lineage lists. Tip d93955924: passed.
2. PASS. Same file, "shows a landed branch of a standing agent once in Earlier and never under the agent row": claimed standing agent 2 and landed branch 25; asserts no data-conversation="2", Earlier · 1, branch row once in Earlier and in the whole HTML, no data-branches-of. Original base cb2c85817 failed (count 2, 1f41b4758); merged base 2d8982c43 already passes for the same ULT-80 reason. Tip d93955924: passed.
3. PASS. Same file, "shows a landed child branch of a landed branch as its own row in Earlier": landed branches 12 and its child 13; asserts Earlier · 2, each row once in the Earlier region, child once in the whole HTML, no data-branches-of. Failed on merged base 2d8982c43 (Earlier · 1, child nested under 12). Tip d93955924: passed.
4. PASS. Same file, "shows a concluded branch of a concluded conversation as its own row in Concluded": concluded conversation 30 and concluded branch 31; asserts Concluded · 2, each row once in the Concluded region, branch once in the whole HTML, no data-branches-of. Failed on merged base 2d8982c43 (data-branches-of present under 30). Tip d93955924: passed.
5. PASS. Same file, "shows concluded branches of @ultimate and a standing agent once in Concluded": concluded branches 10 and 11 of claimed 1 and 2; asserts Concluded · 2, each row once in the Concluded region and whole HTML, no data-branches-of. Passed on merged base 2d8982c43 and at tip d93955924.
6. PASS. Same file, "keeps every open branch in In flight and never nests it under its source row": open branches 10, 11, 12 and 13; asserts one data-in-flight row each, no data-conversation row for them, no data-branches-of, no Earlier or Concluded fold. Passed on merged base 2d8982c43 and at tip d93955924.
7. PASS. Existing tests pass unchanged on merged base 2d8982c43 and at tip d93955924: `extensions/subagents/test/web/fold.test.ts` asserts Sub-agents · 1 and data-child-conversation="2"; `extensions/sidebar/test/web/composed.test.ts` "shows the subagent fold under the @ultimate row and under an Earlier branch row" asserts the fold under @ultimate and the child rows; `extensions/lineage/test/web/tree.test.ts` "shows the subagent fold and conversations.under-row under an Earlier branch row" passes. ULT-80 moved the old @ultimate fold test out of the lineage file.
8. PASS. Read the UI section of `extensions/lineage/README.md` at d93955924: "A branch shows only in In flight, Earlier or Concluded, never nested under another conversation row."
9. PASS. Review section below; APPROVED review #257366 covers 2d8982c43..d93955924 (and earlier cb2c85817..167a29166).

Checks at tip d93955924:
- `pnpm test --run extensions/lineage/test/web/tree.test.ts`: 20 passed. On merged base 2d8982c43 with the adapted test file (temporary checkout /tmp/ult138-base): 3 failed, 17 passed (the three failures are the concluded branch of a concluded conversation, the landed child branch in Earlier, and the Earlier display test).
- `pnpm test --run extensions/lineage/`: 20 files, 91 passed.
- `pnpm test --run extensions/sidebar/test/web/composed.test.ts`: 6 passed.
- `pnpm test --run extensions/subagents/test/web/fold.test.ts`: 1 passed.
- `pnpm exec vp check --no-fmt extensions/lineage/sidebar.tsx extensions/lineage/test/web/tree.test.ts`: passed.
- `pnpm exec vp fmt --check extensions/lineage/sidebar.tsx extensions/lineage/test/web/tree.test.ts`: passed.
- `pnpm test:mutation --mutate extensions/lineage/sidebar.tsx:259-261,extensions/lineage/sidebar.tsx:304-310,extensions/lineage/sidebar.tsx:325-325,extensions/lineage/sidebar.tsx:340-340 --testFiles extensions/lineage/test/web/tree.test.ts --ignoreStatic --force`: 12 killed, 0 survived, 0 timeout, 0 no coverage, 0 errors. --force used because the mutated file content changed in the ulti-agent-main merge.

Review follow-up, #257366, range 2d8982c43..d93955924: APPROVED (earlier range cb2c85817..167a29166 also APPROVED)
- [P3] Whole-HTML row counts for criteria 5 and 6 tests: still fixed at d93955924
- [P3] useState mock hook-order key comment: no longer needed after the ULT-80 test harness merge
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-16T00:51:15Z

---

Landing audit #257775 checked d7a80ab: passed.
- Criterion 1: met. The test 'shows a landed branch of @ultimate once in Earlier and never under the @ultimate row' asserts data-standing="ultimate", Earlier · 1, one data-conversation="12" in the whole HTML and no data-branches-of. The commit 1f41b4758 records it failed on base cb2c85817 (count 2), and the checks at the tip record 9 passed.
- Criterion 2: met. The test 'shows a landed branch of a standing agent once in Earlier and never under the agent row' asserts data-standing="worker", Earlier · 1, one data-conversation="12" and no data-branches-of. Commit 1f41b4758 records the base failure (count 2) and the tip pass.
- Criterion 3: met. The test 'shows a landed child branch of a landed branch as its own row in Earlier' asserts Earlier · 2, one row each for conversations 5 and 6 in Earlier, one data-conversation="6" in the whole HTML and no data-branches-of. Commit 1f41b4758 records the base failure and the tip pass.
- Criterion 4: met. The test 'shows a concluded branch of a concluded conversation as its own row in Concluded' asserts Concluded · 2, one row each for conversations 50 and 60 in Concluded and no data-branches-of. Commit 1f41b4758 records the base failure and the tip pass.
- Criterion 5: met. The test 'keeps a concluded branch of @ultimate and of a standing agent in Concluded' asserts Concluded · 2, one row each for conversations 10 and 11 in Concluded and in the whole HTML, and no data-branches-of. Commit 1f41b4758 and commit 167a29166 record it passing at base and tip.
- Criterion 6: met. The test 'keeps every open branch in In flight and never nests it under its source row' asserts one data-in-flight row for each open branch 10 to 13, no data-conversation row for them, no data-branches-of and no Earlier or Concluded fold. It is recorded as passing at base and tip.
- Criterion 7: met. The test 'keeps the subagent and under-source rows of a bound @ultimate under its provided row' has an unchanged body and asserts Sub-agents · 1 and data-under-source="1". The commit 1f41b4758 records it passing at base and tip.
- Criterion 8: met. The diff of extensions/lineage/README.md at 167a29166 adds to the UI section: 'A branch shows only in In flight, Earlier or Concluded, never nested under another conversation row.'
- Criterion 9: met. The task notes hold 'Review, #257366, range cb2c85817..167a29166: APPROVED'. The reviewed range ends at the submitted source tip 167a29166. No P0, P1 or P2 finding is recorded, and both P3 findings are fixed in 167a29166.

---

author: landing-audit
created: 2026-12-16T01:00:51Z

---

Landing audit #257775 checked 3ac4a55: passed.
- Criterion 1: met. Checked again because the merge changed the code and test. The test 'shows a landed branch of @ultimate once in Earlier and never under the @ultimate row' in extensions/lineage/test/web/tree.test.ts (tip d93955924) asserts Earlier · 1, the branch row once in the Earlier region and in the whole HTML, and no data-branches-of. Notes record it failing on the original base cb2c85817 (commit 1f41b4758) and passing at tip d93955924.
- Criterion 2: met. Checked again because the merge changed the code and test. The test 'shows a landed branch of a standing agent once in Earlier and never under the agent row' asserts Earlier · 1, branch 25 once in Earlier and in the whole HTML, and no data-branches-of. Notes record the original base failure and the tip pass.
- Criterion 3: met. Checked again because the merge changed the code and test. The test 'shows a landed child branch of a landed branch as its own row in Earlier' asserts Earlier · 2, rows 12 and 13 once each in Earlier, child 13 once in the whole HTML, and no data-branches-of. Notes record it failing on merged base 2d8982c43 and passing at tip d93955924.
- Criterion 4: met. Checked again because the merge changed the code and test. The test 'shows a concluded branch of a concluded conversation as its own row in Concluded' asserts Concluded · 2, rows 30 and 31 once each in Concluded, branch 31 once in the whole HTML, and no data-branches-of. Notes record it failing on merged base 2d8982c43 and passing at tip d93955924.
- Criterion 5: met. Checked again because the merge changed the test. The test 'shows concluded branches of @ultimate and a standing agent once in Concluded' asserts Concluded · 2, rows 10 and 11 once each in Concluded and in the whole HTML, and no data-branches-of. Notes record it passing at merged base 2d8982c43 and tip d93955924.
- Criterion 6: met. Checked again because the merge changed the code and test. The test 'keeps every open branch in In flight and never nests it under its source row' renders @ultimate, a standing agent and a branch with open branches 10 to 13. It asserts one data-in-flight row each, no data-conversation row for them, no data-branches-of and no Earlier or Concluded fold. Recorded as passing at base and tip.
- Criterion 7: met. Checked again because the merge moved the @ultimate row out of lineage (ULT-80). The subagent fold and the rows under conversation rows still show: extensions/sidebar/test/web/composed.test.ts 'shows the subagent fold under the @ultimate row and under an Earlier branch row' asserts the fold under conversation 1 and child rows 40 and 41, extensions/subagents/test/web/fold.test.ts asserts Sub-agents · 1 and the child row, and lineage's 'shows the subagent fold and conversations.under-row under an Earlier branch row' passes. Notes record these tests passing unchanged at merged base 2d8982c43 and tip d93955924. The diff keeps SubagentFold and UnderRow in the lineage row tree.
- Criterion 8: met. The diff of extensions/lineage/README.md at d93955924 changes the UI section to: 'A branch shows only in In flight, Earlier or Concluded, never nested under another conversation row.'
- Criterion 9: met. The task notes hold 'Review follow-up, #257366, range 2d8982c43..d93955924: APPROVED (earlier range cb2c85817..167a29166 also APPROVED)'. The reviewed range ends at the submitted source tip d93955924. Only P3 findings are recorded, with results.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 5de5a91fdb55b3cb62481ca8b6515379ba9adab2 on main (#30170), 4 commits.

The branch merges the landed ulti-agent-main work (ULT-80 sidebar refactor) and reapplies the ULT-138 change on top: the lineage history lists no longer draw a branch list under a conversation row, and every branch shows once as its own row in In flight, Earlier or Concluded. The lineage README states the rule. Fast render tests at source tip d93955924 cover criteria 1 to 6, the subagent fold tests in sidebar, subagents and lineage pass, and review #257366 covers 2d8982c43..d93955924 with only P3 findings. No limit remains open before landing.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-138
title: Do not nest a landed branch under the @ultimate or standing agent row
status: To refine
assignee: []
created_date: '2026-12-15T21:53:25Z'
updated_date: '2026-12-15T23:56:33Z'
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
<!-- SECTION:NOTES:END -->

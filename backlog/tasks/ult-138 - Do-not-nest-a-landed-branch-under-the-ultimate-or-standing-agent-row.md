---
id: ULT-138
title: Do not nest a landed branch under the @ultimate or standing agent row
status: To refine
assignee: []
created_date: '2026-12-15T21:53:25Z'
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

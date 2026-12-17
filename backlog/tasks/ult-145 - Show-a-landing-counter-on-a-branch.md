---
id: ULT-145
title: Show a landing counter on a branch
status: To refine
assignee: []
created_date: '2026-12-17T01:25:34Z'
labels:
  - ui
  - workspaces
  - lander
milestone: m-6
dependencies: []
priority: medium
type: feature
ordinal: 178000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "can we create a task to add in some way a landing counter to a branch, would like to know how many times a branch iterates at a glance in case I need to intervine".

The problem: a branch can go around its loop many times before it finishes. Nothing on its row says how many times it has iterated, so the user cannot see at a glance whether a branch is still moving or is stuck and needs intervention.

Where the data can come from:

- Every `workspace submit` appends `ultimate.lander` entries to the lander conversation of its source (`log` in `extensions/workspaces/lander.ts:121`). Each entry carries `submission` (the queue entry id) and `conversationId` (the submitting branch), so the submissions of one branch can be counted from those entries.
- `WorkspaceIndex.results` (`extensions/workspaces/types.ts:166`) keeps only the latest outcome per submission id, with its `conversationId`. It is read by `useBranchRow` in `extensions/workspaces/branch-row.tsx` for the work line of an open branch (`WorkLine`, commits and edits).
- The branch row itself is `Row` in `extensions/lineage/rows.tsx`, with the worktree extras from `lineage.branch-row` (`BranchRowService` in `extensions/lineage/ui.tsx`).

Open points for refinement:

- What one iteration is: each submit to the lander, each turn of the branch conversation, or something else the user counts as one round.
- Where the count shows at a glance: the branch row, its tooltip, the branch details or the lander panel.
- The count of which submissions: every submit of the branch in its whole life, or only those after its last landing.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

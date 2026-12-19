---
id: ULT-174
title: Show the Branch pill in a standing agent that has the branch tool
status: To refine
assignee: []
created_date: '2026-12-19T15:14:57Z'
labels:
  - ui
  - lineage
  - subagents
milestone: m-6
dependencies: []
type: feature
ordinal: 209000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "Why does a different standing agent with the branch tool not show the branch pill?" The user chose: "Show the pill where the agent has the branch tool".

The `lineage` extension's `useBranchMode` (`extensions/lineage/branchmode.tsx`) offers Branch mode only when the composer's conversation is the active coordinator's conversation (`conversation === coordinator?.id`). `supercoordinator` sets the coordinator name to the constant `ultimate` (`extensions/supercoordinator/server.ts`). A different standing agent has the `branch` tool when its definition adds it, but its conversation is never the coordinator's, so its composer has no Branch pill. The requested change makes the pill follow the agent's tool list instead: any standing agent whose definition includes `branch` gets Branch mode.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

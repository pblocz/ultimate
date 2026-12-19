---
id: ULT-174
title: Show the Branch pill in a standing agent that has the branch tool
status: To refine
assignee: []
created_date: '2026-12-19T15:14:57Z'
updated_date: '2026-12-19T16:04:47Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #321919. Facts checked in the code: Branch mode and the folder picker are gated on `conversation === coordinator?.id` (`extensions/lineage/branchmode.tsx`); `supercoordinator` fixes the coordinator name to `ultimate`; each standing conversation's profile names its definition (`extensions/subagents/server.ts`, `openStanding`); the definitions read returns merged definitions with `tools`, `deferredTools`, `denyTools` and `addTools` (discovery in `lib/agents.ts`); `definitionAgent` offers the deferred tool `branch` only when the definition names it in `tools`, `deferredTools` or an overlay's `addTools`, unless `denyTools` excludes it; `startBranch` accepts any top-level conversation as `starter` and forks it (`extensions/lineage/start.ts`). No server behavior changes. Draft fix [agent, not a user decision]: the Branch mode condition reuses the standing index, the conversation's agent profile and the definitions read; `Definition` in `extensions/subagents/refs.ts` gains `addTools`.

Refinement in progress, #321919. Independent refinement review (`refinement-review`) findings and results:
- Blocking evidence gap: the docked and non-standing criterion fixtures did not show Branch mode if the guards were removed. Fixed: criterion 7 uses a standing agent whose definition names `branch` in a docked composer, and an ordinary chat whose profile names a definition with `branch`.
- Minor evidence gap: the draft claimed that two of the new tests pass on the base revision, but the test file's mocks change with the change. Fixed: criteria 6 and 7 are regression tests that pass after the change; criterion 1, which fails on the base, proves the change.
- Minor gap: loading and failure of the asynchronous definitions read were not stated. Fixed: a Choice states that no Branch mode is offered without data, and criterion 4 checks it and checks that the read runs only for a standing agent.
- Minor too much and boundary: criteria 2 and 3 rendered the hook for each naming form. Fixed: criterion 2 tests the rule as a pure function over a table of definitions; criterion 3 stays a hook-level check for a denied or unnamed `branch`.
- Minor gap: the draft did not say how "standing agent" and "its definition" are decided. Fixed: the Approach names the standing index for standing status and the agent profile for the definition; a conversation outside the index or with no profile definition gets no Branch mode.
- Minor documentation gap: stale comments in `extensions/lineage/branchmode.tsx` that say "@ultimate's composer only" were not checked. Fixed: criterion 8 checks the README UI section and the comments beside the Branch mode condition.
- Minor note: the folder picker test mocks the shown conversation to the coordinator. No change: criterion 5 requires the picker to show for a non-coordinator conversation, so the implementer varies the shown conversation in the test mock.
<!-- SECTION:NOTES:END -->

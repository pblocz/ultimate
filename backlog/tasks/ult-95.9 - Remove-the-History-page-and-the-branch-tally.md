---
id: ULT-95.9
title: Remove the History page and the branch tally
status: To refine
assignee: []
created_date: '2026-12-12T02:25:50Z'
updated_date: '2026-12-12T02:25:59Z'
labels: []
milestone: m-1
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 120000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove the read-only History page on conversation 1 and the branch tally behind it: the root list, the tally document, the branch summary cards, and the tally text a branch inherits when its project has no memories. Keep the sidebar's Landed section, note cards, project memory, and the branch markers that show where a branch forked. Do not delete stored conversation history. Branches continue to start from their handoff prompt and, when the project has memories, from the memory brief.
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
## Evidence and scope decisions

- User decision in conversation #124345: remove the History page and the tally. This follows the upstream direction and removes the fallback for projects without memories.
- **What our History page is:** the read-only surface on conversation 1, opened from the project block at the top of the sidebar. It renders the tree root, each branch's summary with its divergence and state, landing notes, and note cards. Live readings: one root, 31 branch summaries, tally size 27,939 tokens, memory brief 1,647 tokens. Branches in this project already start from the memory brief, not from the tally.
- Upstream: [@ultimate is the tally](https://github.com/HazAT/ultimate/commit/89780b1b0) removes roots, tally, abstracts, brief, catch-up and rewind, and its [plan step 6](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md) records the reasoning. Upstream's sidebar says conversation 1 "is listed nowhere". Upstream keeps project memory, moved to Settings → Memory, and the sidebar's Landed section, read from the latest 50 landing events. Catch-up, rewind, and the note and landing cards survive at our end as their own tasks or features.
- **Code boundary to check:** `extensions/lineage/refs.ts` (`RootsDoc`, `TallyDoc`, abstract types), the History surface and its banner in `extensions/lineage/web.tsx`, the abstract and landing card renderers, `inheritedTally` and the seed in `extensions/lineage/server.ts`, the tally text in `extensions/lineage/catchup.ts`, `rootOf`/`rootsOf`, and the `unlist`/`compact` actions on a root. The coding workflow's project block reads the tally for its "Memory · N tokens" row and lists roots; it needs the memory count alone. Branch starts currently resolve a root; without roots, a branch forks its caller, which is what upstream does. ULT-95.8 already removes catch-up and rewind, so settle which task owns `catchup.ts`.
- **Stays:** `lineage.memory` and its surface, note cards, branch markers, landing events and the sidebar's Landed section, and the stored history of existing conversations. Upstream also removed landing notes from the page; our landing notes are part of the page being removed, so check where they remain readable, if at all.
- Apply [Conversations and branches](../../docs/architecture/conversations-and-branches.md) and [Core and extensions](../../docs/architecture/core-and-extensions.md). A branch must still work without Git, a worktree, or a coding coordinator, and history stays readable through the fork.
<!-- SECTION:NOTES:END -->

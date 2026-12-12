---
id: ULT-95.8
title: Remove rewind and catch-up notes
status: To refine
assignee: []
created_date: '2026-12-12T02:06:37Z'
updated_date: '2026-12-12T02:06:51Z'
labels: []
milestone: m-1
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 119000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove the Go back to here action (rewind) and the resume catch-up note from `lineage`. Remove their UI, actions, documents, and the stored-history references they leave. Keep the rest of project history unchanged: the tree root, branch starts, branch summaries, landing notes, notes, and project memory. Keep the tally text that a branch receives at its start. Do not change conversation records that already exist.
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

- **Rewind: no recorded use.** `lineage.rewound` and `lineage.rewound-dependent` entries: 0 in the whole stored history (search across all conversations, including pre-compaction records). The action is user-only and this entry is its only trace, so nobody used **Go back to here**.
- **Catch-up notes: present, use not proven.** 58 notes across 35 of 443 conversations. Measured text in 20 sampled conversations: 37,686 characters in total. The largest single note is 8,656 characters in conversation #46977. The notes appear automatically when an idle conversation gets input, so their presence is not evidence of value. I found no recorded case where an agent acted on one. The user decided to remove them.
- User decision in conversation #124345: remove rewind and catch-up notes. Keep the rest of project history.
- **Code boundary:** `extensions/lineage/catchup.ts` (the `Seen` document, `seedSeen`, `watchSeen`, `tallyText`, `catchup`), the branch seed at `extensions/lineage/server.ts:840-842`, and the `Seen` document registration at line 107. `inheritedTally` (`server.ts:310`) builds the tally text a branch receives at its start; keep it, because it is not the resume note. **Rewind:** `extensions/lineage/rewind.ts`, `rebind.tsx` is not part of it; `extensions/lineage/rewind.tsx`, `RewindPreviewAction`/`RewindAction`/`Rewound` in `refs.ts`, the message action that opens it, and the transcript fold for set-aside steps.
- **Coupling removed:** `docs/pi-upstream.md` lists two entries that only exist for these features. `extensions/lineage/rewind.ts` copies pi-durable's unexported `normalizeToolPath`, and `extensions/lineage/catchup.ts` uses the patched transactional `beforeInput` hook to place notes before inputs. Removing them reduces patch coupling.
- Upstream: [@ultimate is the tally](https://github.com/HazAT/ultimate/commit/89780b1b0) removed roots, tally, abstracts, brief, catch-up and rewind together. Our task keeps the tally, abstracts, brief, notes, and landings, so do not copy that whole removal.
- Apply [Conversations and branches](../../docs/architecture/conversations-and-branches.md) and [Core and extensions](../../docs/architecture/core-and-extensions.md). Keep history readable through the fork. Do not require Git or a worktree.

Correction to the Rewind list above: the files are `extensions/lineage/rewind.ts` and `extensions/lineage/rewind.tsx`. There is no `rebind.tsx`.
<!-- SECTION:NOTES:END -->

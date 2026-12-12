---
id: ULT-95.2
title: Replace Side chat with Threads
status: To refine
assignee: []
created_date: '2026-12-12T00:55:44Z'
updated_date: '2026-12-12T01:19:54Z'
labels: []
milestone: m-5
dependencies: []
parent_task_id: ULT-95
type: feature
ordinal: 112000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Replace our Side chat UI with the upstream Threads design shown in the review. Open a thread from a message, show its replies in a right panel with its own input box, and keep the source conversation visible. Show links to the thread below the source message and in the sidebar.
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
## Research for refinement

- Upstream: [Threads replacement commit](https://github.com/HazAT/ultimate/commit/f9e335ee6), [message action and panel](https://github.com/HazAT/ultimate/commit/5e638e276), [composer toggle and sidebar](https://github.com/HazAT/ultimate/commit/6431b7dc7), and [Threads README at the reviewed revision](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/threads/README.md).
- Conversation #124345: the user chose this replacement after seeing the upstream UI. The screenshot uses the real upstream build at `5e8abb3d2` with scripted sample messages. The highlighted source message links to the thread. The source remains in the center and the thread has its own input box on the right.

![Upstream Threads open beside the source conversation](../assets/ULT-95.2/upstream-threads.png)

- Our [Side chat](../../extensions/side-chat/README.md) already forks the standing conversation with its context. The live check found 28 stored side chats. This is a replacement of a used feature, not a cut for lack of use. Existing Side chat supports discard, summary back to the source, and attribution of branch starts. Upstream's thread instead keeps a link at the source message and routes later branch reports back to the source after the thread closes. Refinement needs to settle which behavior we keep and how older Side chats remain accessible.
- Apply [Conversations and branches](../../docs/architecture/conversations-and-branches.md) and [Core and extensions](../../docs/architecture/core-and-extensions.md). Reuse conversation forking. Do not require Git, a worktree, or the coding coordinator to start a thread. Use our React UI, not upstream's Solid implementation. Check the existing Side chat improvements tasks for overlap. No existing task was closed or moved.
<!-- SECTION:NOTES:END -->

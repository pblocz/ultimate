---
id: ULT-95.2
title: Replace Side chat with Threads
status: To refine
assignee: []
created_date: '2026-12-12T00:55:44Z'
updated_date: '2026-12-13T17:22:28Z'
labels: []
milestone: m-7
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

Refinement in progress, #19959. **Ending, decided by the user:** a thread ends by closing it (the panel's X, or Conclude). The source gets one quiet line per event: a thread started, a branch of it started, a branch of it landed, a thread closed. No Discard and no summary card, so today's `sidechat.ending` task, the `effects` lock and the summary write path do not move to threads. Upstream does the same. Basis: the thread stays readable in the panel and the source keeps a line under the message, so a summary is no longer the only way back.

**Scope change, stated by the user in the same answer:** a thread must be startable from any conversation (a branch, an ordinary chat), not only from the standing @ultimate. Today `open` refuses any conversation that is not `SubagentsApi.defaultConversation`, and the sidebar nests side chats only under @ultimate's row through the `sidebar.under-ultimate` point. The sidebar row and the action's guard therefore need a source-independent design. Investigation in progress.

Refinement in progress, #19959. **Sidebar row, decided by the user:** a thread is nested under its source's own row, in the coding tree and in the ordinary chat list, as upstream's `UnderRow` point does. Our fork has only `sidebar.under-ultimate` (input: @ultimate's id), used by Inbox and side-chat, so the work adds a conversation-keyed point and asks it from both row lists: `extensions/sidebar/ui.tsx` for the point, `extensions/sidebar/ordinary.tsx` and `extensions/coding-workflow/sidebar.tsx` for the render sites. Rejected: one "Threads" section (`b`), and no sidebar row (`c`).

**Upstream reference, read for this decision:** upstream's sidebar is 288 px by default and resizable (minimum 224 px); its right panel is 352 px by default and resizable (minimum 280 px), which matches our fixed 22rem. A thread row is 10.5 px monospace, indented 30 px, 28 px high, a two-speech-bubble icon, the title, the age, at most three rows then `+N more`; a closed thread leaves the list. The earlier screenshot in this task shows the thread panel and the line under the source message, and no thread row.

Refinement in progress, #19959. **Branch routing, decided by the user:** a thread owns the branches it starts, as upstream does. A branch started in a thread records the thread as its starter, so its reports reach the thread. Rejected: the source owning everything.

**Guiding principle, stated by the user:** a thread is an ordinary conversation with a special UI; avoid special and magic behaviour as much as possible. Consequences I take from it: no identity rewrite (`lib/acting-as.ts` goes with side chat), no `root` document field, no walk up to the source when a thread is concluded. A report to a concluded thread resumes it, as any input resumes any concluded conversation. Upstream's `source`-based handover (`ownerIn`, `extensions/conversations/projection.ts:22-33`) is the behaviour this principle removes. A thread's own `Thread` document holds `{source, at}` only, for the sidebar rows and the line under the source message.

Refinement in progress, #19959. **Source notes, decided by the user:** none. The line under the source message is the only trace of a thread in its source; no `threads.note` entries and no reactors on branch starts or landings. This replaces the "one-line notes" part of the earlier ending decision. Rejected: a line on close only, and all four notes.

**Stored side chats, decided by the user:** leave them in storage. No migration and no label rewrite. After side chat goes, no UI reaches the 28 stored side chats; they stay readable with `ultimate.entries` and `ultimate.search`. Rejected: rewriting their label so they show as threads, and deleting them.

**Storage of a thread, taken from the principle:** no document of its own. `forkConversation` already writes `branchOf: {conversationId, at}` on the fork (`extensions/conversations/test/conversations.test.ts:178`), and the conversations' concluded set already records a closed conversation. A thread is a conversation with `label: 'thread'`, its fork origin and an ordinary title, and it names itself to the sidebar's `Unlisted` point as side chat does today.

Refinement in progress, #19959. **Composer mode, decided by the user:** this task includes the `Thread` composer mode. It reuses the core's `ComposerModes` point, where side chat's mode lives today (`useSideChatMode` in `extensions/side-chat/web.tsx:60-107`), and `ModeSwitch` (`web/src/app/composer.tsx:299-322`) draws it beside `Normal` and `Branch`. Its `send` forks the thread at the source's last finished answer and opens the panel. No core web change and no new slot. I first proposed the follow-up because I thought it needed a `composer.top` slot as upstream uses; the user corrected that the mode row already exists. Rejected: leaving the mode to a follow-up task.

Refinement in progress, #19959. **The message action, decided by the user:** a click on the thread icon in a message's action row creates the thread at once, forked at that message. The panel opens on a real, empty thread; its sidebar row and its line under the message exist immediately; its composer takes the first message. Rejected: upstream's unsaved draft, which keeps a second panel state that is not a conversation. The `Thread` composer mode is unaffected: only a send forks a thread there, and switching mode leaves nothing.

**Draft review, one independent review by `refinement-review`, no post-landing check and no criterion that mixes evidence kinds after the fixes.** Findings and their results:

- Close behaviour had no check (from the review). **Fixed:** criterion 9 asserts the close X concludes the thread, the panel closes, the row leaves, the line reads `· closed` and the source gains no entry.
- A stored side chat could reappear in a list once side chat is removed, because the removed extension owns the `unlisted` names (review). **Fixed:** the Approach says the threads extension names both the `thread` and the `side-chat` labels to the sidebar's unlisted point; criterion 8 covers it.
- The reload of an open thread had no check. **Fixed:** criterion 3 now includes a re-render with the stored state.
- No visual check. **Fixed:** criterion 10, a preview at desktop width and 390 px next to the approved upstream screenshot.
- No document check. **Fixed:** criterion 11 for `docs/architecture/conversations-and-branches.md`.
- Seven criteria proved less than they claimed (the review's partial checks). **Fixed:** criteria 1, 3, 4, 5, 6, 7, 8 and 12 were reworded to name the assertion, and the branch-starter criterion became an e2e case with its reason.
- Files the removal touches were missing. **Fixed:** `extensions/messages/api.ts` (its side-chat message contract), `tsconfig.web.json`, `extensions/sidebar/pinned.tsx` (a third render site) and `extensions/coding-workflow/test/e2e/start-branch.test.ts` are named. `test/agent-core-fixture.ts`, which the review named, has no side-chat reference, so it stays out.
- Other guides name side chat. **Fixed:** the Files list names each one with a side-chat mention.
- Whether every branch report resumes a closed thread. **Answered:** a landing is an input and resumes a concluded conversation; a passive note does not. The Non-goals now say this.
- Whether `Branch` appears wherever `Thread` does, and how narrow screens show the panel. **Answered:** unchanged; `Branch` limits itself to the coordinator's composer, and a panel is a drawer on a narrow screen. No change.
- Prescribed detail that belongs to the implementer (the dim percentage, the fork mechanics, the panel registration, the call-site count, the diagram's internals, the count rationale). **Fixed:** removed or said in user terms.
<!-- SECTION:NOTES:END -->

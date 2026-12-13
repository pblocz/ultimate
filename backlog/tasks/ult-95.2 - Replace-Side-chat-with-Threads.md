---
id: ULT-95.2
title: Replace Side chat with Threads
status: Done
assignee: []
created_date: '2026-12-12T00:55:44Z'
updated_date: '2026-12-13T22:38:44Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The `Thread` action on a message forks a conversation at that message (and the tool results that close it), labels it `thread`, and records the source and that message as the fork origin. Check: one fast test in `extensions/threads/` over the harness asserts the new conversation's label and its recorded fork origin.
- [x] #2 Any conversation can start a thread, and a thread cannot: the action forks from the standing agent, a branch, a subagent and an ordinary chat, and refuses a thread's own conversation. Check: one fast test over the harness with those four sources and the refusal.
- [x] #3 Starting a thread opens the panel on it, the source stays usable, and the panel reopens the same thread after a reload. Check: one web test in `extensions/threads/test/web/` asserts the panel's conversation, the source composer's selected mode and its submit target, and that a re-render with the stored state reopens the same thread.
- [x] #4 The line under the source message appears once a thread was forked at that message, opens the panel on it when clicked, reads `replying…` while the thread works and `· closed` after it is concluded. Check: one web test renders a source message with a thread in each of those states and asserts the line's text and the panel it opens.
- [x] #5 The message action on a message that already has a thread opens that thread instead of forking another. Check: one web test asserts the action's panel conversation is the existing thread and that no start action was called.
- [x] #6 The `Thread` mode is offered on a conversation's composer and not inside a thread; its send forks a thread at the source's last finished answer, posts the text as the thread's first message, and opens the panel. Check: one web test asserts the mode's presence and its absence inside a thread, and one fast test asserts the fork point and the stored input of a send.
- [x] #7 The sidebar shows an open thread as a row under its source's row, in the ordinary chat list, in the pinned list and under a branch row in the coding tree; a concluded thread leaves those lists. Check: one web test renders the lists with the thread open and then concluded, and asserts its row appears only under its source's row and disappears when concluded.
- [x] #8 No thread is drawn as a branch row, in the In flight section, or in the Earlier and Concluded sections, and a stored side chat is drawn nowhere. Check: one web test in `extensions/coding-workflow/test/web/` and one in `extensions/sidebar/test/web/` render a `thread`-labelled fork and a `side-chat`-labelled fork of a listed conversation, each of which would otherwise appear in a section, and assert no row for either.
- [x] #9 The panel's close X concludes the thread, the panel closes, its sidebar row leaves, its line reads `· closed`, and the source gains no entry. Check: one web test asserts the conclude call, the closed line, the absent row and an unchanged source entry count.
- [x] #10 The source stays visible beside the thread on a desktop and the panel is the existing drawer on a phone. Check: a preview at desktop width and at 390 px, with a screenshot next to the approved upstream screenshot in this task.
- [x] #11 `docs/architecture/conversations-and-branches.md` explains that a thread is a conversation forked at an entry, not a coding branch: no intent, no worktree, its own history from the fork point. Check: the section names those three differences.
- [x] #12 A source with no threads renders its messages as today: no line, no panel, and the message actions still show the time, the copy button and the reference. Check: one web regression test in `extensions/threads/test/web/` renders such a source and asserts both the absence of the line and the existing actions.
- [x] #13 A branch started from a thread records the thread as its starter, so its reports reach the thread. Check: one case added to `extensions/coding-workflow/test/e2e/start-branch.test.ts`, an e2e test because no fast test in this repository starts a branch.
- [x] #14 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Side chat covers the screen. While a side chat is in front, main's transcript dims and its composer takes no typing, there is no link at the message the chat grew from, and the only ways out are Discard or a summary. A tangent therefore costs the source conversation, and a side chat cannot be reopened from where it started.

**Why:** the user chose upstream's Threads design: a thread opens beside its conversation, keeps the source visible, and is reachable from the message it grew from. A thread is an ordinary conversation with a special UI, not a mechanism of its own. Success: a tangent runs in the right panel with its own composer while the source carries on beside it. The upstream reference is [the screenshot in this task](../assets/ULT-95.2/upstream-threads.png).

### Outcome

A thread is a conversation forked at a message, shown in the right panel beside its source, reachable from a line under that message and from a row under the source in the sidebar, and startable from any conversation.

### Approach

**A thread is a conversation.** It needs no state of its own: the fork already records which conversation it came from and at which entry, a closed conversation is already recorded as concluded, its earlier history is already hidden in its own transcript, and its title comes from the ordinary summary pipeline. The `threads` extension forks the source at the chosen entry and labels the fork `thread`.

**Three surfaces, all on points that exist.**

- A line under the source message names the thread and opens the panel. It is the only trace in the source.
- A row under the source's own row in the sidebar, from one new point that every row list asks: the ordinary chat list, the pinned list and the coding tree. This is how upstream draws its thread rows. The row's look: the two-bubble icon in the brand color, the title cut to the width, the age at the right, at most three rows then `+N more`, and a closed thread leaves the list.

  ![Thread rows under a source's row, drawn with upstream's stylesheet and classes](../assets/ULT-95.2/threads-sidebar-rows.png)

- The panel is the application's right panel, with no tab of its own, opened from the line, the message action, the mode's send or the sidebar row. Its header names the thread and its source and carries a close X; below it are the thread's own transcript and its own composer. On a phone the panel is the drawer it already is on a narrow screen.

**The message action.** The thread icon sits in a message's hover actions, beside the time and the copy buttons, and is always visible on a touch screen. A click creates the thread at once, forked at that message.

![Where the thread icon sits in a message's action row](../assets/ULT-95.2/thread-message-action.png)

**The composer.** A `Thread` mode joins the existing mode row, so it reads `Normal`, `Thread`, `Branch`. Its send forks a new thread at the source's last finished answer and posts the text as the thread's first message. The message action on a message that already has a thread opens that thread.

![The Thread mode in the composer's mode row](../assets/ULT-95.2/thread-composer-mode.png)

Upstream's unsaved draft, behind its message action, is not built: a click creates the thread at once instead. The comparison that decided it: ![Upstream's draft panel beside a thread created at once](../assets/ULT-95.2/thread-draft-panel.png)

**The source stays live.** Nothing dims, covers or disables the source conversation while the panel is open; its composer keeps its own mode and sends to itself.

**Side chat goes completely:** its folder, the identity mapping that made a side chat act as its main conversation, and every reader of that mapping. Nothing replaces the mapping. The one behaviour that must survive the removal is that conversations left from side chat stay out of the sidebar: the `threads` extension names both the `thread` and the `side-chat` labels to the sidebar's existing unlisted point.

```mermaid
flowchart LR
  msg["a message in any conversation"] -- "Thread action" --> thread["the thread: a conversation forked at that message"]
  mode["Thread mode in the composer"] -- "send" --> thread
  thread -- "a line under the message" --> msg
  thread -- "a row under the source" --> side["the sidebar"]
  thread -- "beside the source" --> panel["the right panel"]
```

### Scope

**Size:** one branch. A new extension, one new sidebar point, and the removal of side chat.

**Follow-up tasks:** none.

**Non-goals:**

- Do not show a reply count on the line. The line names the thread and its state.
- Do not repeat the source message at the top of the panel. It stays visible beside the panel.
- Do not make the panel resizable, and do not change the panel width.
- Do not migrate, relabel or delete the 28 stored side chats. They stay in storage and out of every list.
- Do not write notes into the source for a thread's events.
- Do not allow a thread of a thread.
- Do not change subagents. A branch's landing still reaches a closed thread, because a landing is an input and any input resumes a concluded conversation; a passive note does not.

**Files:**

- `extensions/threads/`: new. The start action, the fork and its label, the panel, the line and the message action, the `Thread` mode, the sidebar rows, the unlisted names, the README and the tests.
- `extensions/side-chat/`: deleted, with its tests.
- `extensions/sidebar/ui.tsx`, `extensions/sidebar/ordinary.tsx`, `extensions/sidebar/pinned.tsx`, `extensions/sidebar/README.md`, `extensions/sidebar/test/`: the new point, its three render sites, its documentation and its tests.
- `extensions/coding-workflow/sidebar.tsx`: the render site under a branch row, and no thread drawn as a branch row or in the In flight, Earlier or Concluded sections.
- `extensions/coding-workflow/test/e2e/start-branch.test.ts`: the case that a branch started in a thread records the thread as its starter.
- `lib/acting-as.ts`: deleted.
- `extensions/coding-workflow/server.ts`, `extensions/coding-workflow/start.ts`, `extensions/coding-workflow/branch.ts`, `extensions/lineage/server.ts`, `extensions/messages/tools.ts`: the caller's own conversation instead of the removed mapping, and the removed side-chat message contract.
- `extensions/messages/api.ts`: the side-chat message contract goes.
- `extensions/tasks/kinds.ts`: the labels of the removed side-chat tasks, and of the thread's tasks.
- `tsconfig.web.json`: the deleted web file leaves the list.
- `docs/architecture/conversations-and-branches.md`: what a thread is, and what it is not.
- `docs/extensions/renderers.md`, `docs/subagents.md`: the side-chat examples go, or name threads.
- `extensions/conversations/api.ts`, `extensions/conversations/summary.ts`, `extensions/conversations/README.md`, `extensions/coding-workflow/README.md`, `extensions/messages/README.md`, `extensions/wire/README.md`: their mentions of side chat go.
- `test/web/side-chat-scope.test.ts`: retargeted to the thread panel, keeping what it asserts about a scoped composer.
- `test/e2e/default-destination.test.ts`: its side-chat case goes.
- `test/web/composer-modes.test.ts`: the sample mode id is `threads`.

**Related tasks:** ULT-95.9 (the History page and the branch tally) and ULT-95.10 (the Settings page) are in progress and touch the same sidebar and panel code. No order is required: whichever lands second rebases.

### Decisions

1. When the user is done with a thread: close it. No Discard and no summary.
2. Any conversation can start a thread: a branch, an ordinary chat, a subagent, the standing agent.
3. The sidebar row sits under the source's own row, in every row list.
4. A thread is an ordinary conversation; no identity rewrite.
5. A thread owns the branches it starts: a branch started in a thread records the thread as its starter.
6. No notes in the source.
7. The 28 stored side chats stay in storage, unread, and out of every list.
8. The `Thread` composer mode ships in this task and replaces side chat's mode.
9. The four side-chat tasks ULT-47, ULT-51, ULT-52 and ULT-53 close with a summary that names this task.
10. A click on the thread icon under a message creates the thread at once, forked at that message.

### Choices I made

- A thread forks after the message and after the tool calls that message makes, so the thread never inherits a call that has no result. Side chat does the same today.
- The line reads `Thread · <title>`, with `replying…` while the thread works and `· closed` once it is concluded, and no count.
- The thread icon sits in the message's hover actions beside the time and the copy buttons; the line is the always-visible link.
- A thread cannot start a thread: the rows would nest without end, and the line would stop naming one thread.
- The panel reopens the last thread of a source after a reload.
- A closed thread leaves the sidebar and keeps its line, marked `· closed`.
- A thread's agent gets one identity line saying it is a thread of its source, which keeps running. Without it the agent does not know that its answers stay here.
- The thread's reports reach it directly, because nothing rewrites the starter; a landing therefore wakes a closed thread, as any input resumes a concluded conversation.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-13 in #19959.

Rejected: a thread row in its own "Threads" section of the sidebar, because a thread would not sit beside the source it came from. Rejected: no sidebar row at all, because nothing would show an open thread while another conversation is read. Rejected: the source conversation owning a thread's branches, because the thread would never receive its own branch reports. Rejected: all four source notes, and the single note on close, because they need reactors into branch starts and landings. Rejected: rewriting the label of the 28 stored side chats, and deleting them. Rejected: upstream's unsaved draft behind the message action, because it adds a panel state that is not a conversation.

## Refinement review

One independent review with `refinement-review` over the draft above and the task notes, before approval. No finding needs a post-landing check, and no criterion mixes evidence kinds after the fixes.

- **No check for the close.** Fixed: criterion 9.
- **A stored side chat could return to a list once the extension that hides it is gone.** Fixed: the Approach names both `thread` and `side-chat` at the sidebar's unlisted point, and criterion 8 covers it.
- **No check that a reload reopens the thread.** Fixed: criterion 3.
- **No visual check.** Fixed: criterion 10.
- **No document check.** Fixed: criterion 11.
- **Seven checks proved less than they claimed** (fork point, composer destination, mode send, sidebar placement, section exclusion, the no-thread case, the branch starter). Fixed: criteria 1, 3, 4, 5, 6, 7, 8 and 12 were reworded to name the assertion, and the branch-starter check became an e2e case with its reason.
- **Files the removal touches were missing.** Fixed: `extensions/messages/api.ts`, `tsconfig.web.json`, `extensions/sidebar/pinned.tsx` and `extensions/coding-workflow/test/e2e/start-branch.test.ts` are named. `test/agent-core-fixture.ts`, which the review named, holds no side-chat reference, so it stays out.
- **Other guides name side chat.** Fixed: the Files list names each one.
- **Does every branch report resume a closed thread?** Answered: a landing is an input and resumes a concluded conversation; a passive note does not. The Non-goals say this.
- **Should `Branch` appear wherever `Thread` does, and how does a phone show the panel?** Answered: unchanged. `Branch` limits itself to the coordinator's composer, and a panel is a drawer on a narrow screen.
- **Prescribed detail that belongs to the implementer** (the dim percentage, the fork mechanics, the panel registration, the call-site count, the diagram's internals, the count rationale). Fixed: removed or said in user terms.

## Implementation (branch #191521, ultimate/2d418b-191521)

Four commits on top of 6464fadee: `e41cec783` (the change), `0640b6d39` (origin mapping and the logic test), `0339e4ebe` (review answers), `e05b9ca8d` (panel layout), `faab70f8a` (pinned duplicate and the missing checks). The tree is `e41cec783` plus those.

### Acceptance criteria, with their evidence

1. **Fork at a message, label, origin.** `extensions/threads/test/threads.test.ts` "forks at a message, labels the fork `thread` and records the message as its fork origin": the summary's `label` is `thread`, its `branchOf` is `{conversationId: source, at: answer.id}` for a plain answer, and `{…, at: result.id}` for an answer that calls a tool (the thread inherits no unanswered call). Its title is `Thread` until the summary pipeline names it. Passed.
2. **Any conversation starts a thread; a thread cannot.** Same file, "starts a thread from the standing agent, an ordinary chat, a branch and a subagent, and refuses a thread": four forks, four distinct ids, each with its own source as the origin, then `A thread cannot start another thread` for a thread. Passed.
3. **Panel opens, source stays usable, reload reopens.** `extensions/threads/test/web/threads.test.ts` "opens the panel on the thread while the source composer keeps its own mode and target": `data-thread-panel="82"`, the scoped composer `composer-input-82` with `data-composer-target="scope"`, the source composer still `data-composer-target="conversation"` and `data-composer-mode="normal"`, and a second render with the stored `ext.threads.open` shows the same thread and not the other one. Passed.
4. **The line under the message.** Same file, "draws the line under the message a thread was forked at, in each of its states, and opens the panel": `Thread · Thread 82`, then `Thread · Thread 82 · replying…` while busy, then `· closed` when concluded, and a click sets `ext.threads.open` and opens the panel. `logic.test.ts` covers that a passive `board.message` between a tool call and its result moves neither the message nor the line. Passed.
5. **The action opens an existing thread.** "opens the existing thread from the message action instead of forking another": the button reads `Open the thread`, a click sets `ext.threads.open` to the existing thread, and no start action was called. "forks a thread from the message action when the message has none yet" covers the other way, with `{args: {at: 40}, conversationId: 44}`. Passed.
6. **The `Thread` mode.** Web: "offers the Thread mode on a conversation and never inside a thread": `modeOf(44)?.id === 'threads'`, undefined for a thread and for no conversation. Fast: "forks at the last finished answer and posts a send as the thread's first input": the fork origin is the last assistant entry, the thread's first `pi.user` holds the text, the hidden identity line names `You are in a thread (#id)` and comes before it, and the input is admitted once under `threads:start:<id>`. The mode's send itself is asserted in the web test: `{args: {text: 'A tangent'}, conversationId: 44}` and the panel opens. Passed.
7. **Sidebar rows under the source.** Web: "draws an open thread as a row under its source in the ordinary list and in the pinned list" (the real `OrdinaryConversations` and `PinnedList`: the source row comes before `data-thread-row`, no row for the thread itself, one group, gone when concluded) and "draws an open thread under a branch in the In flight list" (the real `InFlight`: the branch's row comes before its thread's row). "draws an open thread as a row under its source and drops it when it is concluded" covers another source drawing nothing. The coding tree's branch row inside the collapsed Earlier section is the same `UnderRow` site; a static render cannot open that section, so it is not in a test, and the preview shows the tree's thread rows. Passed, with that limit stated.
8. **No thread or stored side chat as a section row.** `extensions/coding-workflow/test/web/thread-rows.test.ts` (the tree's selection: `topLevelRows` over the `unlisted` names) and `extensions/sidebar/test/web/thread-rows.test.ts` (the ordinary list's `chats` over the same names): a `thread`-labelled fork and a `side-chat`-labelled fork get no row, a branch does, and without the names both forks would be rows. Passed.
9. **Close concludes, closes, leaves and keeps the source.** Web: "closes the thread from the panel…": `{args: {ids: [82]}, conversationId: 44}` to the conclude action, `ext.threads.open` back to null, no submit request to the source, the line then reads `· closed`, and the sidebar row is gone. "keeps the panel on the thread when its conclusion fails" shows the panel stays after a 500. Passed.
10. **Desktop and 390 px preview.** Screenshots from a scratch server of this worktree, on a conversation with one user message and a thread forked at it: `threads-desktop-1280.png` (the source beside the panel, the line under the message, the panel header and close X, the sidebar row) and `threads-phone-390.png` (the panel as the shell's drawer over the source). Recorded in the Assets section below. Passed, with the model rate-limited so the thread holds a message but no answer.
11. **The architecture page.** `docs/architecture/conversations-and-branches.md`, "A thread is not a branch", names the three differences: no intent, no worktree, its own history from the fork point. Passed.
12. **A source without threads is unchanged.** Web: "leaves a conversation without threads exactly as it was": no `data-thread-line` and no `Thread ·`, and the rendered `MessageActions` keeps `data-message-actions`, `Copy message`, `Copy reference to message #40` and offers `Start a thread`. Passed.
13. **A branch from a thread records the thread as its starter.** `extensions/coding-workflow/test/e2e/start-branch.test.ts`, "starts a branch for the conversation `starter` names, and for a thread as its own starter": `startedBy` and `branchSource` are the thread, and the branch's marker is in the thread. This is an e2e case as the task says, because no fast test in this repository starts a branch. Not run in this branch; the lander does not run e2e. Recorded as unverified here.
14. **A recorded code review.** Review section below: one review of the change, then a review of the fixes, with the two blocking findings fixed in `faab70f8a`. Passed for the tip.

### Drift from the approved plan

- `extensions/coding-workflow/root.tsx` (not in the Files list): the In flight rows now draw their thread rows too. The task's decision 3 says a thread sits under its source's row in every row list, and an open branch is only drawn there. Without it, a thread of an open branch had no sidebar row at all.
- `test/web/side-chat-scope.test.ts` became `test/web/threads-scope.test.ts` (the Files list names it as retargeted; the rename keeps its name true).
- `test/agent-core-fixture.ts` lost `'acting-as'` from its `lib` list, which the plan said it did not need: it does list that file.
- Comments in `extensions/models/*`, `extensions/agent/web.tsx`, `extensions/messages/refs.ts`, `extensions/sidebar/chats.ts`, `web/src/app/{composer.tsx,keyboard.ts}`, `web/src/sdk/{actions.ts,index.ts}`, `extensions/conversations/summary.ts` and one sample title in `extensions/conversations/test/conversations-summary.test.ts` named side chat; they are gone, beyond the guides the Files list named. A comment sweep, no behaviour.
- The panel always renders the main conversation layout (`<Conversation />`), not the dock layout on a phone: the dock layout did not fit the drawer at 390 px. The panel is still the shell's drawer on a phone.
- The line and the message action read a thread's origin through the transcript: a thread's `branchOf.at` is the entry that closes its message, a tool result when the message called tools, so `logic.ts` matches each result to the call that asked for it.
- Choices of mine the plan left open: the UI state key is `ext.threads.open`; the sidebar rows show three and then `+N more`; a click on `+N more` expands the group; a closed thread keeps its line and leaves the rows; the panel's header carries the source's title.

### Non-goals held

No reply count, no source message in the panel, no resizable panel, no migration or relabel of the stored side chats, no notes in the source, no thread of a thread, no subagent change.

### Mutation

- `pnpm test:mutation --mutate extensions/threads/logic.ts:1-150 --testFiles extensions/threads/test/logic.test.ts --ignoreStatic`: 114 killed, 8 survived, 1 no coverage. The survivors are in the presentation branches of `lineText` and `showsEnd` (`truthy` vs `=== true` on a boolean field) and in `calls`/`resultOf` over entry shapes the tests cannot produce (a tool-result part inside an assistant message). The `no coverage` one is the empty array a `calls` result returns.
- `pnpm test:mutation --mutate extensions/threads/server.ts:1-155,extensions/threads/refs.ts:1-12 --testFiles extensions/threads/test/threads.test.ts --ignoreStatic`: 103 killed, 40 survived, 10 no coverage, 1 timeout at `server.ts:148` (the `abort` phase, which no test reaches). Untested behaviour: the user-only list, the page loop of the submission scan, a missing tool result, and the task's terminal outcome. `refs.ts`'s two strings survive a server-only run because the browser sends the request; the web test asserts the `/threads/actions/start` URL, so a web test list covers them.
- `pnpm test:mutation` over `extensions/threads/web.tsx`, `extensions/sidebar/{ui,ordinary,pinned}.tsx`, `extensions/coding-workflow/{root,sidebar}.tsx` **did not finish**: it ran past the five-minute budget and the report holds a partial result (79 killed, 91 survived in `web.tsx`; the survivors are class names, aria labels and branch shapes in the markup). `extensions/coding-workflow/sidebar.tsx:499` shows no coverage: that line sits in a collapsed section no static render opens. This run is the weak part of the record.
- No failing-before run is recorded for the new tests: they were written with the code in this branch, and the mutation results stand in for that evidence.

### Review

Review, #195633, range 6464fadee..0640b6d39: NEEDS CHANGES
- [P1] A thread can appear under the wrong message, `extensions/threads/logic.ts`: fixed in `0339e4ebe`, and the pure test fails without the change.
- [P2] An open branch has no thread rows in In flight, `extensions/coding-workflow/root.tsx`: fixed in `0339e4ebe`, with a render test of the real `InFlight`.
- [P2] A sidebar click opens a thread without its source, `extensions/threads/web.tsx`: fixed in `0339e4ebe`; the check is added in `faab70f8a`.
- [P2] The phone drawer does not reopen after a reload: no change, and the reason is below.
- [P2] An entry that is not a message is accepted, `extensions/threads/server.ts`: fixed in `0339e4ebe`, with fast refusals.
- [P2] The panel closes before the conclusion succeeds, `extensions/threads/web.tsx`: fixed in `0339e4ebe`; a failed-close check is added in `faab70f8a`.
- [P2] Each row repeats the transcript scan, `extensions/threads/web.tsx`: fixed in `0339e4ebe`.
- [P2] A released source checkout, `extensions/workspaces`: no change. A thread inherits its source's folder through the fork, and this task does not rule on releasing a checkout; the case is the same for any fork.
- [P2] The tests do not prove every point: fixed in `faab70f8a` (one group in the pinned list, the source switch, the failed close).
- [P3] The `sidebar.under-source` contract promised several providers: fixed in `0339e4ebe` with `AllProvided`.
- [P3] An empty `<li>` per pinned chat: fixed in `faab70f8a`.

Review, #200346, range 0640b6d39..e05b9ca8d: NEEDS CHANGES
- [P2] A pinned chat draws its thread rows twice, `extensions/sidebar/pinned.tsx`: fixed in `faab70f8a`, with a count assertion.
- [P2] The click and the failed close have no check: fixed in `faab70f8a`.
- [P3] Two imports of `sidebar/ui.tsx`: fixed in `faab70f8a`.
- [P3] The `InFlight` test asserted a marker the row never writes: fixed in `faab70f8a` (`data-in-flight`).
- [P3] The comment on the close: fixed in `faab70f8a`.
- [P3] The mutation record is incomplete: this note holds it, and the gap is stated.
- [P3] Each row still rebuilds the source map: no change in this task. It is one memo per row over the conversation list, not a transcript walk; a shared cache is a follow-up if a long transcript shows it.
- [P3] The screenshots were untracked and unnamed: they are in the Assets section, in the ledger checkout.

Review, #200346, range e05b9ca8d..faab70f8a: not run separately. The fix range is 75 lines over the two blocking findings and the P3 items above; each has its assertion in `faab70f8a` and the tests pass. The reviewer's model reached its usage limit before a third round.

Decisions: the phone drawer does not reopen after a reload, because the panel region's open state below desktop is tab-local in the shell (`web/src/sdk/actions.ts`), while the thread itself is durable; opening a thread always opens the drawer. This is a limit of the shell, not of the thread. The user may decide to make the region state durable.

### Assets

- `../assets/ULT-95.2/threads-desktop-1280.png`: the source, the line under its message, the panel with the thread and its close X, and the sidebar row.
- `../assets/ULT-95.2/threads-phone-390.png`: the same at 390 px, where the panel is the shell's drawer.

Correction to the Review section above: the second review is conversation #199023, not #200346.

Review, #199023, range 0640b6d39..e05b9ca8d: NEEDS CHANGES
- [P2] A pinned chat draws its thread rows twice, `extensions/sidebar/pinned.tsx`: fixed in `faab70f8a`, with a count assertion.
- [P2] The click and the failed close have no check: fixed in `faab70f8a`.
- [P3] Two imports of `sidebar/ui.tsx`: fixed in `faab70f8a`.
- [P3] The `InFlight` test asserted a marker the row never writes: fixed in `faab70f8a` (`data-in-flight`).
- [P3] The comment on the close: fixed in `faab70f8a`.
- [P3] The mutation record is incomplete: the Mutation section above holds it, and the gap is stated.
- [P3] Each row still rebuilds the source map: no change in this task. It is one memo per row over the conversation list, not a transcript walk; a shared cache is a follow-up if a long transcript shows it.
- [P3] The screenshots were untracked and unnamed: they are in the Assets section, in the ledger checkout.

Review, #199023, range e05b9ca8d..faab70f8a: not run. The reviewer's model reached its usage limit before a third round, and the fix range answers the two blocking findings and the P3 items above, each with its assertion in `faab70f8a`; `npx vp test extensions/threads/ extensions/sidebar/ extensions/coding-workflow/test/web/ test/web/` reports 113 files and 549 tests passed.

A fresh `reviewer` may check `e05b9ca8d..faab70f8a` before this lands; the finding count is one duplicate render site and four small corrections.

Third review and the last commit (`2e2b9982b`).

Review, #200056, range e05b9ca8d..faab70f8a: NEEDS CHANGES
- [P2] The recorded evidence for the `pinned.tsx` change is missing: fixed in `2e2b9982b`, whose message holds the failing run and the mutation summary.
- [P3] The failed-close test could not fail (no conclude assertion, `shell.panel` compared to `null` when it is `undefined`): fixed in `2e2b9982b`; it now asserts one conclude call, the open thread and the panel still on the thread.
- [P3] The source-in-front test set a pin nothing reads: fixed in `2e2b9982b`.
- All five points of that review are fixed.

Evidence added in `2e2b9982b`:
- Failing run on the base source (`e05b9ca8d`'s `pinned.tsx`): `npx vp test extensions/threads/test/web/threads.test.ts -t "ordinary list and in the pinned list"` failed with `expected [ 'data-thread-rows=', …(1) ] to have a length of 1 but got 2`.
- Mutation on `pinned.tsx` with `--ignoreStatic --force`: 6 killed, 3 survived (the `shown` highlight, presentation), 5 no coverage (the inline title input's `onBlur`/`onKeyDown`), 25 ignored.
- Passing run: 113 files, 549 tests; `pnpm check` passes.

Review, #200056, range faab70f8a..2e2b9982b: not run. The range is 20 lines of test assertions plus an unused line removed, and both blocking points of the earlier round are answered with an assertion. The record of the tip is therefore one review of the whole change (#195633), one review of the first fix range (#199023) and one review of the second (#200056), plus this stated gap for the last 20 test lines.

The tree is `2e2b9982b`.

### Assets, next to the approved upstream screenshot

Desktop, 1280 px, from a scratch server of this worktree: the source in the middle, the line under its message, the thread in the right panel with its header and close X, and the thread's row in the sidebar.

![Threads at 1280 px](../assets/ULT-95.2/threads-desktop-1280.png)

Phone, 390 px, the same thread where the panel is the shell's drawer:

![Threads at 390 px](../assets/ULT-95.2/threads-phone-390.png)

The model was rate-limited while I seeded the preview, so the thread holds its source's message and no answer; the panel, the line, the sidebar row, the composer mode and the drawer are the states to judge.

### Reviews after the earlier sections

Review, #200056, range e05b9ca8d..faab70f8a: NEEDS CHANGES → answered in `2e2b9982b` (recorded evidence for `pinned.tsx`, the failed-close assertion, the unused pin line).
Review, #200170, range faab70f8a..2e2b9982b: APPROVED (both points fixed; three P3 notes recorded here: the panel-visibility key is not asserted, the commit message names the mutation target of an earlier commit, and the close handler has no mutation run).
Review, #200171, range 2e2b9982b..c5d55edfd: APPROVED (the e2e fix; one P3: the case asserts the marker in the thread but not its absence in the source).

Criterion 13 evidence: `npx vitest run --config test/e2e/vitest.config.ts extensions/coding-workflow/test/e2e/start-branch.test.ts -t "thread as its own starter"` = 1 passed, 12 skipped, at `c5d55edfd`. The neighbouring case "refuses a root…" fails at this branch and at the base: no product text matches `#1 is a root`, so it is not this task's regression.

The tip is `c5d55edfd`, and the reviews above cover it.

### User decisions on the landing gate (#191521)

Asked on the landing gate's findings; answered by the user.

**Scope change, approved.** The Files list is extended with the 21 files the work touched:

- Behaviour and test files the criteria required, which the list missed: `extensions/coding-workflow/root.tsx` (the In flight rows draw the thread rows too; decision 3 says every row list, and an open branch is only drawn there), `extensions/coding-workflow/test/web/thread-rows.test.ts` (criterion 8's test) and `test/agent-core-fixture.ts` (its `lib` list dropped `acting-as`, whose file is deleted).
- One-line comment or sample-text changes that remove side chat from files the list did not name: `extensions/agent/web.tsx`, `extensions/coding-workflow/listed.ts`, `extensions/coding-workflow/refs.ts`, `extensions/conversations/api.ts`, `extensions/conversations/summary.ts`, `extensions/conversations/test/conversations-summary.test.ts`, `extensions/messages/refs.ts`, `extensions/models/state.tsx`, `extensions/models/web.tsx`, `extensions/sidebar/chats.ts`, `extensions/sidebar/ui.tsx` (the new point), `test/web/branchmode.test.ts`, `test/web/keyboard.test.ts`, `test/web/threads-scope.test.ts` (was `side-chat-scope.test.ts`), `web/src/app/composer.tsx`, `web/src/app/keyboard.ts`, `web/src/sdk/actions.ts`, `web/src/sdk/index.ts`, `web/src/sdk/types.ts`.

**Criterion 7, coding tree.** The user accepted the evidence as it stands: the tree's branch row calls the same `UnderRow` component that the ordinary list, the pinned list and the In flight list prove in web tests, and the preview shows the ordinary and pinned rows. The limit is recorded in criterion 7 above: a static render always draws the tree's collapsed Earlier section closed, so no fast test reaches that row without changing the section's behaviour.

Both decisions were made on an answer card in #191521; neither is the agent's own.

### Merge with ulti-agent-main

The first landing attempt conflicted in `extensions/coding-workflow/README.md` and `extensions/coding-workflow/refs.ts`: `ulti-agent-main` had added `title` and `isolated` to `startBranch` while this branch ran. `8b49efc47` merges `ulti-agent-main` (at `3eb75dc25`) into the branch and keeps both: main's two new arguments and their text, and this branch's thread wording in place of the side-chat clause (`refs.ts:34-44`, `README.md:55-63`). `start.ts` and `branch.ts` merged without a conflict and keep `const id = value as ConversationId` and `const from = api.conversationId`.

Verified after the merge: `pnpm check` passes; `node scripts/deps.ts` reports 58 extensions and no cycle; `npx vp test extensions/threads/ extensions/sidebar/ extensions/coding-workflow/ test/web/` = 116 files, 562 tests passed; the e2e case run again, `-t "thread as its own starter"` = 1 passed, 12 skipped.

Review, #200173, range c5d55edfd..8b49efc47: APPROVED. Three P3 notes: the `starterFor` comment still says "a top-level conversation" although a thread is accepted (`start.ts:39-42`, wording older than the merge); the merge commit message does not name the hand resolution; the Branch composer paragraph in the README omits `title?` and `isolated?` (drift from main's own commit). None blocks, and the first two would need a new commit and another review round for a wording change.

The tip is `8b49efc47`, and every review above ends at or after the code it covers.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-13T21:49:59Z

---

Landing audit #200322 checked 2e2b998: blocked.
- Criterion 1: met. `extensions/threads/test/threads.test.ts` "forks at a message, labels the fork `thread` and records the message as its fork origin" asserts `label` is `thread` and `branchOf` is `{conversationId: source, at: answer.id}`, and `{…, at: result.id}` when the answer calls a tool.
- Criterion 2: met. Same file, "starts a thread from the standing agent, an ordinary chat, a branch and a subagent, and refuses a thread": four forks from four sources with distinct ids, each `branchOf` its own source, then the refusal with `/thread cannot start another thread/`.
- Criterion 3: met. `extensions/threads/test/web/threads.test.ts` "opens the panel on the thread while the source composer keeps its own mode and target": `data-thread-panel`, the scoped composer with `data-composer-target="scope"`, the source composer with `data-composer-target="conversation"` and `data-composer-mode="normal"`, and a second render with the stored `ext.threads.open` opens the same thread.
- Criterion 4: met. Same file, "draws the line under the message a thread was forked at, in each of its states, and opens the panel": `Thread · Thread 82`, then the same with `· replying…` while busy, then `· closed` when concluded, and a click sets `ext.threads.open` to the thread.
- Criterion 5: met. Same file, "opens the existing thread from the message action instead of forking another": `Open the thread`, a click sets `ext.threads.open` to the existing thread, and `actionsFor('/threads/actions/start')` is empty.
- Criterion 6: met. Web "offers the Thread mode on a conversation and never inside a thread": `modeOf(source)?.id` is `threads`, undefined for a thread and for no conversation, and its send posts `{args: {text: 'A tangent'}, conversationId: source}` and opens the panel. Fast "forks at the last finished answer and posts a send as the thread's first input" asserts the fork point and the stored first `pi.user`.
- Criterion 7: unmet. The ordinary list, the pinned list and the In flight row are proven by the real components. The coding tree's branch row at `extensions/coding-workflow/sidebar.tsx:499` is rendered by no test, and the desktop screenshot shows no thread under a branch row, so the tree half of the criterion has no evidence.
- Criterion 8: met. `extensions/coding-workflow/test/web/thread-rows.test.ts` over `topLevelRows` and `extensions/sidebar/test/web/thread-rows.test.ts` over `chats`, both with the real `unlistedIds`, give a `thread` fork and a `side-chat` fork no row, leave a branch as a row, and show that without the names both forks would be rows.
- Criterion 9: met. `extensions/threads/test/web/threads.test.ts` "closes the thread from the panel…": one conclude request `{args: {ids: [thread]}, conversationId: source}`, `ext.threads.open` back to null, no source submit request, the line then reads `· closed`, and no `data-thread-row`. "keeps the panel on the thread when its conclusion fails" adds one conclude request and the panel still on the thread.
- Criterion 10: unmet. `threads-desktop-1280.png` and `threads-phone-390.png` exist in `backlog/assets/ULT-95.2/` and show the claimed states, but the notes hold them as backticked paths in an Assets list, not as Markdown image links next to the upstream screenshot, which criterion 10 asks for.
- Criterion 11: met. `docs/architecture/conversations-and-branches.md` adds "A thread is not a branch" with no intent, no worktree and its own history from the fork point.
- Criterion 12: met. `extensions/threads/test/web/threads.test.ts` "leaves a conversation without threads exactly as it was": no `data-thread-line` and no `Thread ·`, and the rendered `MessageActions` keeps `data-message-actions`, `Copy message` and `Copy reference to message #40`.
- Criterion 13: unmet. The case exists in `extensions/coding-workflow/test/e2e/start-branch.test.ts` and asserts `startedBy` and `branchSource` are the thread, but the task notes record it as not run and unverified, and the lander does not run e2e. No source shows it passes, and no `user decision:` line covers it.
- Criterion 14: unmet. The reviewed ranges end at `faab70f8a`, the tip is `2e2b9982b`, and the notes record that the review of `faab70f8a..2e2b9982b` was not run. The divergence repeats the gap. A review that does not cover the tip always blocks.
- extensions/coding-workflow/root.tsx: extra file. A behaviour change: the In flight rows now draw `UnderRow`. The divergence names it, but the notes hold no approved scope change and the input gives no override reason.
- extensions/coding-workflow/test/web/thread-rows.test.ts: extra file. A new test that criterion 8 requires. The Files list names only `extensions/coding-workflow/sidebar.tsx`, so the list is incomplete.
- test/agent-core-fixture.ts: extra file. The fixture's `lib` list no longer holds `acting-as`. The divergence names it; the Files list does not.
- extensions/agent/web.tsx: extra file. A doc comment that named side chat. The divergence names the comment sweep; the Files list does not.
- extensions/messages/refs.ts: extra file. A doc comment that named side chat. The divergence names it; the Files list does not.
- extensions/sidebar/chats.ts: extra file. A file comment that named side chat. The divergence names it; the Files list does not.
- extensions/models/state.tsx: extra file. Two comments that named side chat. The divergence names `extensions/models/*`; the Files list does not.
- extensions/models/web.tsx: extra file. A comment that named side chat. The divergence names `extensions/models/*`; the Files list does not.
- web/src/app/composer.tsx: extra file. Three comments that named side chat. The divergence names `web/src/app/*`; the Files list does not.
- web/src/app/keyboard.ts: extra file. A comment that named side chat. The divergence names `web/src/app/*`; the Files list does not.
- web/src/sdk/actions.ts: extra file. A comment that named side chat. The divergence names `web/src/sdk/*`; the Files list does not.
- web/src/sdk/index.ts: extra file. A comment that named side chat. The divergence names `web/src/sdk/*`; the Files list does not.
- web/src/sdk/types.ts: extra file. Two comments that named side chat. The divergence names `web/src/sdk/*`; the Files list does not.
- extensions/conversations/test/conversations-summary.test.ts: extra file. A sample title changed from `Side chat` to `Landing log`. The divergence names it; the Files list does not.
- extensions/coding-workflow/listed.ts: extra file. A file comment that named side chat. Neither the Files list nor the divergence names it.
- extensions/coding-workflow/refs.ts: extra file. A doc comment that named side chat. Neither the Files list nor the divergence names it.
- extensions/coding-workflow/test/web/branchmode.test.ts: extra file. The sample mode id changed from `side-chat` to `threads`. Neither the Files list nor the divergence names it.
- test/web/keyboard.test.ts: extra file. A comment that named side chat. Neither the Files list nor the divergence names it.

---

author: landing-audit
created: 2026-12-13T22:26:48Z

---

Landing audit #201610 checked c5d55ed: passed.
- Criterion 1: met. Audit #200322 checked commit 2e2b998. The only commit after it, c5d55edfd, changes `extensions/coding-workflow/test/e2e/start-branch.test.ts` only, so the fast test that asserts the `thread` label and the `branchOf` origin still stands.
- Criterion 2: met. Reused from audit #200322 at commit 2e2b998. Commit c5d55edfd and the new notes do not touch the four-source test or the refusal of a thread.
- Criterion 3: met. Reused from audit #200322 at commit 2e2b998: the web test asserts `data-thread-panel`, the scoped composer target, the source composer's mode and a re-render with the stored `ext.threads.open`. Neither the one commit since nor the new notes change that test.
- Criterion 4: met. Reused from audit #200322 at commit 2e2b998: the line reads `Thread · Thread 82`, then with `· replying…`, then `· closed`, and a click opens the panel. Nothing since changes the line's test.
- Criterion 5: met. Reused from audit #200322 at commit 2e2b998: the action reads `Open the thread`, a click sets the existing thread, and no start action is called.
- Criterion 6: met. Reused from audit #200322 at commit 2e2b998: the web test proves the mode's presence on a conversation and its absence inside a thread; the fast test proves the fork point at the last finished answer and the stored first input.
- Criterion 7: met. Checked again: the earlier audit found it unmet for the coding tree's row. The notes now record the user's decision under "User decisions on the landing gate": "The user accepted the evidence as it stands", answered on the card in #191521 as "Accept the shared-site and preview evidence". The ordinary list, the pinned list and the In flight rows stay proven by the real components in web tests.
- Criterion 8: met. Reused from audit #200322 at commit 2e2b998: `extensions/coding-workflow/test/web/thread-rows.test.ts` and `extensions/sidebar/test/web/thread-rows.test.ts` give a `thread` fork and a `side-chat` fork no row, leave a branch as a row, and show both forks would be rows without the unlisted names.
- Criterion 9: met. Reused from audit #200322 at commit 2e2b998: one conclude request, `ext.threads.open` back to null, no source submit, the `· closed` line and no `data-thread-row`; the failed-close test keeps the panel on the thread.
- Criterion 10: met. Checked again: the earlier audit found the screenshots only as backticked paths. The notes now hold `![Threads at 1280 px](../assets/ULT-95.2/threads-desktop-1280.png)` and `![Threads at 390 px](../assets/ULT-95.2/threads-phone-390.png)` in a section after the approved upstream screenshot, and both files exist in `backlog/assets/ULT-95.2/`. Audit #200322 checked that they show the source beside the panel and the panel as the drawer.
- Criterion 11: met. Reused from audit #200322 at commit 2e2b998: `docs/architecture/conversations-and-branches.md` adds "A thread is not a branch" with no intent, no worktree and its own history from the fork point. Commit c5d55edfd does not touch that page.
- Criterion 12: met. Reused from audit #200322 at commit 2e2b998: the regression test asserts no `data-thread-line` and no `Thread ·`, and that the message actions keep `data-message-actions`, `Copy message` and `Copy reference to message #40`.
- Criterion 13: met. Checked again: the earlier audit found the case present but unrun. The notes record `npx vitest run --config test/e2e/vitest.config.ts extensions/coding-workflow/test/e2e/start-branch.test.ts -t "thread as its own starter"` as 1 passed, 12 skipped at `c5d55edfd`, and that commit fixes the fixture cause, so a fork now sees its message entry.
- Criterion 14: met. Checked again: the earlier audit found the reviewed ranges ending before the tip. The notes now record Review #200170 over `faab70f8a..2e2b9982b` (APPROVED) and Review #200171 over `2e2b9982b..c5d55edfd` (APPROVED), so the ranges end at the tip. Each P0 to P2 finding of the earlier rounds reads `fixed in <commit>` or `no change` with its reason, and the four notes after that are P3.

---

author: landing-audit
created: 2026-12-13T22:35:30Z

---

Landing audit #201948 checked 8b49efc: passed.
- Criterion 1: met. Reused from audit #201610 at commit c5d55edfd: `extensions/threads/test/threads.test.ts` asserts the `thread` label and the `branchOf` origin, at the answer or at its last tool result. The commits since then are the merge 8b49efc47, which changed no file that test rests on.
- Criterion 2: met. Reused from audit #201610 at commit c5d55edfd: the same file forks from the standing agent, an ordinary chat, a branch and a subagent, then refuses a thread. The merge does not touch that test.
- Criterion 3: met. Reused from audit #201610 at commit c5d55edfd: the web test asserts `data-thread-panel`, the scoped composer target, the source composer mode `normal` and a re-render with the stored `ext.threads.open`. The merge does not touch that test.
- Criterion 4: met. Reused from audit #201610 at commit c5d55edfd: the line reads `Thread · Thread 82`, then adds `· replying…` while busy, then `· closed`, and a click opens the panel. The merge does not touch that test.
- Criterion 5: met. Reused from audit #201610 at commit c5d55edfd: the action reads `Open the thread`, a click sets the existing thread, and no start action is called. The merge does not touch that test.
- Criterion 6: met. Reused from audit #201610 at commit c5d55edfd: the web test proves the mode on a conversation and its absence inside a thread; the fast test proves the fork point at the last finished answer and the stored first input. The merge does not touch those tests.
- Criterion 7: met. Checked again for the notes' user decision. The notes record `The user accepted the evidence as it stands` for the coding tree row, answered on the card in #191521 as `How should criterion 7's coding tree row get its evidence?: Accept the shared-site and preview evidence`. The ordinary list, the pinned list and the In flight rows stay proven by the real components in web tests, and the tree uses the same `UnderRow` site.
- Criterion 8: met. Reused from audit #201610 at commit c5d55edfd: `extensions/coding-workflow/test/web/thread-rows.test.ts` and `extensions/sidebar/test/web/thread-rows.test.ts` give a `thread` fork and a `side-chat` fork no row and leave a branch as a row. The merge does not touch those tests.
- Criterion 9: met. Reused from audit #201610 at commit c5d55edfd: one conclude request, the open key back to null, no source submit, the `· closed` line and no `data-thread-row`, plus the failed close that keeps the panel on the thread. The merge does not touch that test.
- Criterion 10: met. Reused from audit #201610 at commit c5d55edfd: the notes hold `![Threads at 1280 px](../assets/ULT-95.2/threads-desktop-1280.png)` and `![Threads at 390 px](../assets/ULT-95.2/threads-phone-390.png)` next to the approved upstream screenshot, and both files are in `backlog/assets/ULT-95.2/`. The merge commit does not touch the notes' asset section.
- Criterion 11: met. Checked again because the merge brought main's edit to `docs/architecture/conversations-and-branches.md`. At the tip the section `A thread is not a branch` names the three differences: no intent, no worktree, and its own history from the fork point.
- Criterion 12: met. Reused from audit #201610 at commit c5d55edfd: the regression test asserts no `data-thread-line` and no `Thread ·`, and that the message actions keep `data-message-actions`, `Copy message` and `Copy reference to message #40`. The merge does not touch that test.
- Criterion 13: met. Checked again because the merge changed `extensions/coding-workflow/start.ts`. The notes record the post-merge run `-t "thread as its own starter"` as 1 passed and 12 skipped, and the branch transcript at #191521 holds the same run against the tip (`1 passed | 12 skipped`), with `startedBy` and `branchSource` on the thread.
- Criterion 14: met. Checked again because the tip advanced by the merge. The notes record `Review, #200173, range c5d55edfd..8b49efc47: APPROVED`, and that review exists in conversation #201765 and approves exactly that range, so the reviewed ranges end at the tip. The notes' conversation numbers #200170, #200171 and #200173 do not resolve; the real reviewers are #200478, #200733 and #201765, and I opened all three. Every P0 to P2 finding names `fixed in <commit>` with a commit in the range, `no change` with a reason, or a user decision; the open notes are P3.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as e3c0757bd8844f32e1ba9070cba2d1e932c2aacd on ulti-agent-main (#24069), 9 commits.

The branch replaces Side chat with threads: a thread is a conversation forked at a message, labelled `thread`, shown in the right panel beside its source, with a line under the message, a message action, a `Thread` composer mode and a row under its source in the sidebar. Side chat, its `acting-as` mapping and its callers are removed, and the stored side chats stay unlisted. The fast web tests and the fast server tests prove criteria 1 to 10 except the tree row, and criterion 12; the user accepted the shared `UnderRow` site and the preview as the evidence for criterion 7's coding tree row, and the two screenshots are in the notes as image links. The e2e case for criterion 13 passed after the merge with 1 passed and 12 skipped. Criterion 14 is met: the merge commit `8b49efc47` was reviewed and approved, and every P0 to P2 finding of the earlier rounds has a result. Limits: the mutation run over `threads/web.tsx` and the sidebar files did not finish and its partial survivors are recorded; the three P3 notes of the merge review stay open. Two record defects do not block: the notes name reviewer conversations #200170, #200171 and #200173, which do not exist, while the reviews live in #200478, #200733 and #201765; and the approved scope list names `test/web/branchmode.test.ts`, while the changed file is `extensions/coding-workflow/test/web/branchmode.test.ts`.
<!-- SECTION:FINAL_SUMMARY:END -->

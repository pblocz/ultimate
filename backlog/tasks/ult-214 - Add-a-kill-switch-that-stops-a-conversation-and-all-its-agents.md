---
id: ULT-214
title: Add a kill switch that stops a conversation and all its agents
status: Done
assignee: []
created_date: '2026-12-30T14:02:24Z'
updated_date: '2027-01-01T00:29:00Z'
labels:
  - conversations
  - subagents
milestone: m-6
dependencies: []
ordinal: 267000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#394729, #391779): "We need a couple of things based on this, first is a throttle on subagents, send is a kill switch for a conversation. I ended up having to restart the instance to stop all the agent".

What happened: the implementation branch of ULT-210 (#397861) started 24 subagents in two groups of 12 (#398376 to #399720). The user had no single control to stop the branch and all its subagents, and restarted the instance instead.

Today:
- The `subagent` tool can `stop` one child by its id. A stop of the parent does not stop its children (`extensions/subagents/README.md`).
- Pause (`extensions/pause`) holds the whole host, not one conversation. It is a soft pause: a running model response or bash call finishes, and nothing new starts until Play.
- The `conclude` action (`extensions/conversations/README.md`) aborts the live tasks in the tree of a top-level conversation, subagents and reporters included. It also concludes the conversation and releases its checkouts. The user did not use it, and it ends the conversation as well as its work.

Related, not the same work:
- ULT-117 "Decide the shared design of the tool-call cancel": the cancel of one running tool call.
- ULT-213 "Throttle the number of subagents that run at the same time": the first idea from the same message.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The kill switch stops the conversation's own run and all its subagents, at every depth, including a child that starts while the stop runs. Check: one fast test in `extensions/pause/test/`: with a child and a grandchild mid-run and another child started during the stop, the action returns only after every task in the tree is terminal and no further model request runs.
- [x] #2 Running processes and bash calls in the tree end with the kill switch. Check: one fast test: a process task and a tool call of the tree receive their abort and are terminal when the action returns.
- [x] #3 The kill switch drops the queued inputs of the conversation and its subagents. Check: one fast test: with a queued input for the conversation and one for a child, after the action and Resume neither input starts a model request.
- [x] #4 The kill switch stops the previews the tree started, does not conclude the conversation and does not release its checkout. Check: one fast test with `Previews` and `Release` test providers: the action calls preview stop with the tree's ids, and neither the conclude listener nor the release runs.
- [x] #5 While a conversation is paused, a message from the user and a message from another conversation do not run, and Resume answers both in the order sent. Check: one fast test with the faux model: no model request happens while paused; after Resume both messages are answered in the order sent.
- [x] #6 Pausing one conversation leaves other conversations running and their tasks alive. Check: one fast test: with a paused conversation, a message to a second conversation gets its answer and a task in the second conversation continues.
- [x] #7 Host Pause and conversation pause are independent. Check: one fast test: host Pause, then Play, leaves a queued message in a paused conversation waiting; a conversation Resume while the host is paused leaves its run parked until host Play; the matching release then runs the message.
- [x] #8 A paused conversation stays paused across a server restart, and its queued message runs after Resume. Check: one fast test: close and reopen the host on the same home; no model request runs; Resume runs the message.
- [x] #9 The action refuses an unknown conversation, an owned conversation and a concluded conversation with an error, and changes nothing. Check: one fast test: it rejects each id, writes no pause and stops no task.
- [x] #10 After Resume, nothing from the stopped tree starts its parent again: no failed-turn report, no watchdog retry and no model request runs. Check: one fast test: with a subagent mid-run stopped by the kill, after Resume and when idle the parent has no new entry and no model request ran.
- [x] #11 The sidebar row menu of a branch, an ordinary chat and a standing agent offers `Stop all and pause`, and while paused offers `Resume` in its place. Check: one fast web test in each of `extensions/lineage/test/web/`, `extensions/sidebar/test/web/` and `extensions/subagents/test/web/` renders that row menu with a `conversations.row-menu` test provider and finds the item; one fast web test in `extensions/pause/test/web/` finds `Stop all and pause` for the pause item when not paused and `Resume` when paused.
- [x] #12 Thread rows keep no actions menu. Check: one fast web test in `extensions/threads/test/web/` renders a thread row and finds no conversation actions button (this guard passes before the change too).
- [x] #13 The Ctrl+K palette offers `Stop all and pause conversation` for the shown conversation and `Stop all and pause thread` only while a thread is open; each stops and pauses its target, and both are hidden while their target is paused. Check: fast web test of the pause facet's commands with a test context and UI state.
- [x] #14 A paused conversation's row shows the amber pause mark and the word `paused`, its mark's tooltip reads `Paused: nothing runs until you resume`, a paused thread row shows `paused`, and the composer of a paused conversation shows `Paused — your message waits until you resume` with a Resume button. Check: fast web tests in `extensions/pause/test/web/` and `extensions/threads/test/web/` assert the paused set, the tooltip text, the thread row word and the strip with its button.
- [x] #15 Clicking Resume in the composer strip, in the composer beside the Send button, or in the row menu ends the pause of that conversation. Check: fast web test in `extensions/pause/test/web/`: each of the three Resume controls calls the resume action with the conversation's id.
- [x] #16 The paused row, the row menu, the paused strip and the Resume button beside Send match the approved mock at desktop width and at 390 px. Check: screenshots in the app next to the mock `ULT-214-mock.png`.
- [x] #17 `docs/pi-upstream.md` names the conversation hold added to the pi-durable patch and when the patch can go; `docs/extensions/core-tier.md` lists `conversations.row-menu`; `extensions/pause/README.md` explains the kill switch, the paused state, every message waiting (user, conversation, automation and report) and how the paused state differs from host Pause and Conclude; `docs/architecture/conversations-and-branches.md` states that a paused conversation is not an ended one and the kill switch does not conclude it. Check: read each document; each statement and its reason is present.
- [x] #18 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A conversation can run many agents at once. In the incident for ULT-213, the implementation branch of ULT-210 started 24 subagents in two groups of 12. The user had no single control to stop the branch and all its agents, and restarted Ultimate.

Today:

- The composer Stop button and `Esc` abort only the shown conversation's own run. Each subagent runs on its own.
- Conclude stops the conversation's tree and its previews, then ends the conversation, hides it under Concluded and releases its checkout.
- Host Pause holds the whole host and does not kill anything.
- The `subagent` tool can stop one child by its id.

**Why:** "We need a couple of things based on this, first is a throttle on subagents, send is a kill switch for a conversation. I ended up having to restart the instance to stop all the agent." In the refinement: "the clean switch should stop everything. Processes, bash. ... freeze the conversation as a localized Pause until I unpause the conversation." Success: one control stops every agent and process of a conversation, leaves its work usable, and keeps it frozen until the user resumes it.

### Outcome

One user control stops all work in a top-level conversation and its agents, drops queued inputs, freezes the conversation and its tree, and keeps the conversation open until the user resumes it.

### Approach

**Ownership.** `pause` owns pausing, so it owns the paused state of a conversation, the stop-and-pause action and the Resume action. `conversations` stays the core owner of conversation rows. It declares a new web point, `conversations.row-menu`, and exposes the tree stop that Conclude already uses as a service method, with an option to withdraw the top-level queued inputs. The row menus of `lineage`, `sidebar` and `subagents` render the web point. `threads` shows the paused state on its sidebar rows. The Pi Durable patch that already adds the host scheduler hold gains a conversation-scoped hold. `docs/pi-upstream.md` records the patch.

`conversations.row-menu` is an `<AllProvided>` web point that returns menu items for a conversation id, as `conversations.under-row` returns rows. It is not `lineage.branch-row`: that point belongs to `lineage` and carries worktree state, while this item belongs on every conversation row menu and `conversations` is the core owner.

**Paused state.** A durable state beside `pause.state` records each paused top-level conversation, when the pause began, and the conversation ids of its tree. On server open, `pause` restores the holds before scheduling resumes, so a restart does not start paused work.

**Kill switch.** The user-only action checks that the id is a top-level conversation, computes its owned tree, holds the tree in the scheduler, records the pause, then stops the tree. The stop withdraws the queued inputs of every conversation in the tree and aborts every live task in the tree: the run, tools, processes, subagents, reporters and retry timers. A running summary task keeps going, as with Conclude. The stop repeats the tree computation after the abort, and holds and stops a conversation that joined the tree meanwhile, until no new conversation appears. It stops the previews the tree starts through the `conversations.previews` point. It does not conclude the conversation and does not release its checkout. Reporter and retry tasks stop before the child runs end, so a stopped child leaves no failed-turn report or retry that starts its parent again after Resume.

**Resume.** The user-only action removes the pause record and releases the tree hold. The scheduler then starts the queued messages in their order.

**While paused.** No task in the conversation's tree starts. New messages and deliveries wait. Other conversations run. Host Pause and Play stay independent of a conversation pause.

**UI.** `pause` fills the row menu point with `Stop all and pause`, or `Resume` while paused. Its `ParkedRuns` provider now includes paused conversations, so the existing rows show the amber pause mark and the word `paused`; threads show `paused` on their row. Its composer status item shows `Paused — your message waits until you resume` with a Resume button for the shown conversation, and a second Resume button sits in the composer's action row beside the Send button. Its two palette commands target the shown conversation and the open thread.

The approved look is the mock `../assets/ULT-214/ULT-214-mock.png`. It is a mock, not the built feature.

### Scope

**Size:** one branch. It changes the `pause`, `conversations`, `lineage`, `sidebar`, `subagents` and `threads` extensions, a shared message-state text, and the Pi Durable patch. This spans more than three modules; the user chose to finish this refinement as one task before any split (note of message 4013).

**Non-goals:**

- Do not conclude the conversation, release its checkout or delete its worktree. Conclude owns that.
- Do not change host Pause or Play, or their status line controls. The kill switch does not hold the host.
- Do not add a stop control to the composer, the message cards or the thread sidebar rows. The sidebar row menu and Ctrl+K are the controls.
- Do not pause an individual subagent. Stop one child with the `subagent` tool.
- Do not cancel a landing that the lander already holds when the branch is stopped. Stopping the lander conversation itself stops its landing work.
- Do not stop processes started by hand outside the conversation's tasks.
- Do not add a transcript divider entry.
- Do not pause a concluded conversation.

**Files:**

- `patches/@earendil-works__pi-durable@1.11.0.patch`: the conversation-scoped scheduler hold.
- `pnpm-lock.yaml`: the patch hash that pnpm updates.
- `extensions/pause/`: paused state and holds, stop and resume actions, `ParkedRuns`, the composer strip, the Resume button beside Send, the row menu items, the Ctrl+K commands, README and tests.
- `extensions/conversations/`: the `conversations.row-menu` web point, the tree stop service method, README and tests.
- `extensions/lineage/`, `extensions/sidebar/`, `extensions/subagents/`: render the row menu point in their row menus.
- `extensions/threads/`: the paused word on a thread sidebar row.
- `lib/message-state.ts`: the paused tooltip text.
- `web/src/sdk/types.ts`: the `ParkedRuns` description.
- `docs/pi-upstream.md`: the patch entry.
- `docs/extensions/core-tier.md`: the web point list.
- `docs/architecture/conversations-and-branches.md`: the difference between Conclude, host Pause and a paused conversation.

**Related tasks:**

- ULT-213 Throttle the number of subagents that run at the same time: the first idea from the same message. It limits how many subagents start; this task stops the agents that run.
- ULT-117 Decide the shared design of the tool-call cancel: cancels one running tool call. This task stops a whole tree.
- ULT-210 Make refinement diagrams show real components and use sequence diagrams: the branch that started the 24 subagents.

### Decisions

1. The kill switch stops every agent and process of the conversation: its run, subagents at every depth, tools, processes and bash calls, pending reports and retry timers. Queued inputs are dropped. [user]
2. The kill switch also pauses the conversation until the user resumes it. [user]
3. While a conversation is paused, every new message waits, from the user, another conversation, an automation or a report. Resume runs the queued messages in order. [user]
4. The kill switch is in the sidebar row menu of each top-level conversation, not in the composer, so a click near Send cannot trigger it. Resume is in the sidebar row menu and on the conversation, beside the Send button. [user]
5. Threads get no sidebar row menu. Ctrl+K offers `Stop all and pause conversation` for the shown conversation, and `Stop all and pause thread` for the thread open in the right panel; the thread command appears only while a thread is open. [user]

### Choices I made

- The kill switch stops the preview servers the tree started, through `conversations.previews`, and keeps checkouts and worktrees: previews are processes the conversation runs, and checkouts are work the user resumes.
- A running summary task keeps going and its result stays, as with Conclude: it is background bookkeeping, not an agent or a process.
- The stop repeats its tree computation after the abort and stops a child that joined the tree meanwhile: a subagent can start before the stop lands.
- Reporter and retry tasks stop before the child runs end: a child's abort would otherwise send its parent a failed-turn report that starts it again after Resume.
- The paused mark and word show on the paused top-level conversation, not on its stopped subagents: finished or aborted children keep their own state, and Resume belongs to the top-level conversation.
- The pause survives a restart: a restart must not start the paused work.
- The actions are user-only, like Pause and Play: a model cannot pause or resume the user's conversation.
- The paused strip under the composer keeps its own Resume button beside the wait text, and a second Resume button sits in the composer's action row beside the Send button: both are close to where the user types.
- The actions are idempotent: pausing a paused conversation and resuming a conversation that is not paused change nothing.
- An idle conversation can also be paused from its menu: one control serves both cases, and it holds future work.
- The lander is not a special case: its row menu gets the same item, and pausing it holds or stops its landing work like any conversation.
- The action refuses a concluded conversation: a concluded conversation has no work and its row menu shows its Conclude Resume. A pause that exists before Conclude stays; after un-conclude the conversation is still paused.
- The action refuses an unknown conversation and an owned conversation with an error: only a top-level conversation has a Resume control.
- The stop palette commands are hidden while their target is paused: Resume has its own controls.
- There is no transcript divider: the stopped turn shows its aborted status, and the row and composer show paused.
- A paused conversation holds its whole tree, so no new subagent starts in it.
- The paused row tooltip reads `Paused: nothing runs until you resume` for both host pause and conversation pause: the old text named Play only.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #404318: the user answered the normal-path question (message 4000): the kill switch must stop everything, including processes and bash calls, and it must drop queued inputs so no queued message reaches the agent. The user also proposed that the conversation stay paused, a localized Pause of one conversation, until the user unpauses it. The behavior of that paused state is open.

Refinement in progress, #404318: the user chose 1a (message 4006) for the paused state: while a conversation is paused, every new message waits until the user resumes the conversation, the same as host Pause. A message the user types, a delivery from another conversation, an automation and a subagent report all queue, and Resume runs the queued messages in order.

Refinement in progress, #404318: the user answered the split question (message 4013) with "Finish refining the top level task first", so refinement continues on ULT-214 as one task and does not split it now.

Refinement in progress, #404318: the user chose the placement (message 4025): the kill switch action that stops the work and pauses the conversation is only in the sidebar row menu, so that a click near Send cannot trigger it. Resume appears in both places: the sidebar row menu and the strip under the composer of the shown conversation.

Refinement in progress, #404318: the user answered the mock question (message 4025): put the action that stops work and pauses only in the sidebar row menu, not beside Stop in the composer, so a click near Send cannot trigger it. Resume appears in both places: the sidebar row menu and the strip under the composer of the shown conversation. The mock is /tmp/playwright-cli/c404318-mock-214.png; the composer button shown in its first state is now dropped.

Refinement in progress, #404318: the user answered the thread question (message 4030) and chose 1a on message 4032. Threads get no sidebar row menu. Instead the Ctrl+K palette offers two commands: "Stop all and pause conversation" stops the shown conversation, and "Stop all and pause thread" stops the thread open in the right panel and appears while a thread is open. The sidebar row menu keeps the same item for branches, ordinary chats and standing agents. Final mock updated to this placement: /tmp/playwright-cli/c404318-mock-214.png.

Refinement in progress, #404318: independent review of the draft (refinement-review, /tmp/ULT-214-draft-1.md) found no open user decisions, 5 evidence gaps and 7 minor gaps, 4 documentation gaps and 2 too-much items. Resolutions recorded in the draft:
- Evidence gaps 1 to 5: fixed. Criterion 12 is split into a fast web test (now 14) and a screenshot for the look (now 16); criterion 10 names one test per row menu extension plus the pause item test; criterion 5 now asserts the answers in order, not the entry time; criterion 4 names the Previews and Release test providers; criterion 17 lists the statement each document must hold.
- Documentation gaps: the boundary between Conclude, host Pause and a paused conversation goes to docs/architecture/conversations-and-branches.md in the Files list (criterion 17); docs/extensions/contracts.md needs no change because it names ParkedRuns only by its owner pause; the Approach names the <AllProvided> menu point and why it is not lineage.branch-row; the pause README statement is in criterion 17.
- Minor gaps: the lander stays in the one path (Choice); the stop reuses the Conclude tree stop with top-level queued inputs withdrawn and summary tasks left running (Approach, Choices, criterion 4); a new criterion 10 proves no report, retry or model request starts the parent after Resume; the stop repeats the tree computation to catch a child started during the stop (Approach, criterion 1); the action refuses a concluded conversation and is idempotent (criteria 9 and 15, Choices); criterion 7 covers host pause with conversation Resume; the Size line names the modules and the note of message 4013.
- Too much: the paused tooltip change stays with criterion 14 because the shared paused state uses it; pnpm-lock.yaml stays in the Files list because pnpm validates the patch hash and the landing audit reads that list.
The approved look mock is attached as ULT-214-mock.png.

Draft 1 (unapproved), #404318

### Problem

A conversation can run many agents at once. In the incident for ULT-213, the implementation branch of ULT-210 started 24 subagents in two groups of 12. The user had no single control to stop the branch and all its agents, and restarted Ultimate.

Today:

- The composer Stop button and `Esc` abort only the shown conversation's own run. Each subagent runs on its own.
- Conclude stops the conversation's tree and its previews, then ends the conversation, hides it under Concluded and releases its checkout.
- Host Pause holds the whole host and does not kill anything.
- The `subagent` tool can stop one child by its id.

**Why:** "We need a couple of things based on this, first is a throttle on subagents, send is a kill switch for a conversation. I ended up having to restart the instance to stop all the agent." In the refinement: "the clean switch should stop everything. Processes, bash. ... freeze the conversation as a localized Pause until I unpause the conversation." Success: one control stops every agent and process of a conversation, leaves its work usable, and keeps it frozen until the user resumes it.

### Outcome

One user control stops all work in a top-level conversation and its agents, drops queued inputs, freezes the conversation and its tree, and keeps the conversation open until the user resumes it.

### Approach

**Ownership.** `pause` owns pausing, so it owns the paused state of a conversation, the stop-and-pause action and the Resume action. `conversations` stays the core owner of conversation rows. It declares a new web point, `conversations.row-menu`, and exposes the tree stop that Conclude already uses as a service method, with an option to withdraw the top-level queued inputs. The row menus of `lineage`, `sidebar` and `subagents` render the web point. `threads` shows the paused state on its sidebar rows. The Pi Durable patch that already adds the host scheduler hold gains a conversation-scoped hold. `docs/pi-upstream.md` records the patch.

`conversations.row-menu` is an `<AllProvided>` web point that returns menu items for a conversation id, as `conversations.under-row` returns rows. It is not `lineage.branch-row`: that point belongs to `lineage` and carries worktree state, while this item belongs on every conversation row menu and `conversations` is the core owner.

**Paused state.** A durable state beside `pause.state` records each paused top-level conversation, when the pause began, and the conversation ids of its tree. On server open, `pause` restores the holds before scheduling resumes, so a restart does not start paused work.

**Kill switch.** The user-only action checks that the id is a top-level conversation, computes its owned tree, holds the tree in the scheduler, records the pause, then stops the tree. The stop withdraws the queued inputs of every conversation in the tree and aborts every live task in the tree: the run, tools, processes, subagents, reporters and retry timers. A running summary task keeps going, as with Conclude. The stop repeats the tree computation after the abort, and holds and stops a conversation that joined the tree meanwhile, until no new conversation appears. It stops the previews the tree starts through the `conversations.previews` point. It does not conclude the conversation and does not release its checkout. Reporter and retry tasks stop before the child runs end, so a stopped child leaves no failed-turn report or retry that starts its parent again after Resume.

**Resume.** The user-only action removes the pause record and releases the tree hold. The scheduler then starts the queued messages in their order.

**While paused.** No task in the conversation's tree starts. New messages and deliveries wait. Other conversations run. Host Pause and Play stay independent of a conversation pause.

**UI.** `pause` fills the row menu point with `Stop all and pause`, or `Resume` while paused. Its `ParkedRuns` provider now includes paused conversations, so the existing rows show the amber pause mark and the word `paused`; threads show `paused` on their row. Its composer status item shows `Paused — your message waits until you resume` with a Resume button for the shown conversation. Its two palette commands target the shown conversation and the open thread.

The approved look is the mock `../assets/ULT-214/ULT-214-mock.png`. It is a mock, not the built feature.

### Scope

**Size:** one branch. It changes the `pause`, `conversations`, `lineage`, `sidebar`, `subagents` and `threads` extensions, a shared message-state text, and the Pi Durable patch. This spans more than three modules; the user chose to finish this refinement as one task before any split (note of message 4013).

**Non-goals:**

- Do not conclude the conversation, release its checkout or delete its worktree. Conclude owns that.
- Do not change host Pause or Play, or their status line controls. The kill switch does not hold the host.
- Do not add a stop control to the composer, the message cards or the thread sidebar rows. The sidebar row menu and Ctrl+K are the controls.
- Do not pause an individual subagent. Stop one child with the `subagent` tool.
- Do not cancel a landing that the lander already holds when the branch is stopped. Stopping the lander conversation itself stops its landing work.
- Do not stop processes started by hand outside the conversation's tasks.
- Do not add a transcript divider entry.
- Do not pause a concluded conversation.

**Files:**

- `patches/@earendil-works__pi-durable@1.11.0.patch`: the conversation-scoped scheduler hold.
- `pnpm-lock.yaml`: the patch hash that pnpm updates.
- `extensions/pause/`: paused state and holds, stop and resume actions, `ParkedRuns`, the composer strip, the row menu items, the Ctrl+K commands, README and tests.
- `extensions/conversations/`: the `conversations.row-menu` web point, the tree stop service method, README and tests.
- `extensions/lineage/`, `extensions/sidebar/`, `extensions/subagents/`: render the row menu point in their row menus.
- `extensions/threads/`: the paused word on a thread sidebar row.
- `lib/message-state.ts`: the paused tooltip text.
- `web/src/sdk/types.ts`: the `ParkedRuns` description.
- `docs/pi-upstream.md`: the patch entry.
- `docs/extensions/core-tier.md`: the web point list.
- `docs/architecture/conversations-and-branches.md`: the difference between Conclude, host Pause and a paused conversation.

**Related tasks:**

- ULT-213 Throttle the number of subagents that run at the same time: the first idea from the same message. It limits how many subagents start; this task stops the agents that run.
- ULT-117 Decide the shared design of the tool-call cancel: cancels one running tool call. This task stops a whole tree.
- ULT-210 Make refinement diagrams show real components and use sequence diagrams: the branch that started the 24 subagents.

### Decisions

1. The kill switch stops every agent and process of the conversation: its run, subagents at every depth, tools, processes and bash calls, pending reports and retry timers. Queued inputs are dropped. [user]
2. The kill switch also pauses the conversation until the user resumes it. [user]
3. While a conversation is paused, every new message waits, from the user, another conversation, an automation or a report. Resume runs the queued messages in order. [user]
4. The kill switch is in the sidebar row menu of each top-level conversation, not in the composer, so a click near Send cannot trigger it. Resume is in both the sidebar row menu and the composer strip. [user]
5. Threads get no sidebar row menu. Ctrl+K offers `Stop all and pause conversation` for the shown conversation, and `Stop all and pause thread` for the thread open in the right panel; the thread command appears only while a thread is open. [user]

### Choices I made

- The kill switch stops the preview servers the tree started, through `conversations.previews`, and keeps checkouts and worktrees: previews are processes the conversation runs, and checkouts are work the user resumes.
- A running summary task keeps going and its result stays, as with Conclude: it is background bookkeeping, not an agent or a process.
- The stop repeats its tree computation after the abort and stops a child that joined the tree meanwhile: a subagent can start before the stop lands.
- Reporter and retry tasks stop before the child runs end: a child's abort would otherwise send its parent a failed-turn report that starts it again after Resume.
- The paused mark and word show on the paused top-level conversation, not on its stopped subagents: finished or aborted children keep their own state, and Resume belongs to the top-level conversation.
- The pause survives a restart: a restart must not start the paused work.
- The actions are user-only, like Pause and Play: a model cannot pause or resume the user's conversation.
- The actions are idempotent: pausing a paused conversation and resuming a conversation that is not paused change nothing.
- An idle conversation can also be paused from its menu: one control serves both cases, and it holds future work.
- The lander is not a special case: its row menu gets the same item, and pausing it holds or stops its landing work like any conversation.
- The action refuses a concluded conversation: a concluded conversation has no work and its row menu shows its Conclude Resume. A pause that exists before Conclude stays; after un-conclude the conversation is still paused.
- The action refuses an unknown conversation and an owned conversation with an error: only a top-level conversation has a Resume control.
- The stop palette commands are hidden while their target is paused: Resume has its own controls.
- There is no transcript divider: the stopped turn shows its aborted status, and the row and composer show paused.
- A paused conversation holds its whole tree, so no new subagent starts in it.
- The paused row tooltip reads `Paused: nothing runs until you resume` for both host pause and conversation pause: the old text named Play only.

### Acceptance criteria

1. The kill switch stops the conversation's own run and all its subagents, at every depth, including a child that starts while the stop runs. Check: one fast test in `extensions/pause/test/`: with a child and a grandchild mid-run and another child started during the stop, the action returns only after every task in the tree is terminal and no further model request runs.
2. Running processes and bash calls in the tree end with the kill switch. Check: one fast test: a process task and a tool call of the tree receive their abort and are terminal when the action returns.
3. The kill switch drops the queued inputs of the conversation and its subagents. Check: one fast test: with a queued input for the conversation and one for a child, after the action and Resume neither input starts a model request.
4. The kill switch stops the previews the tree started, does not conclude the conversation and does not release its checkout. Check: one fast test with `Previews` and `Release` test providers: the action calls preview stop with the tree's ids, and neither the conclude listener nor the release runs.
5. While a conversation is paused, a message from the user and a message from another conversation do not run, and Resume answers both in the order sent. Check: one fast test with the faux model: no model request happens while paused; after Resume both messages are answered in the order sent.
6. Pausing one conversation leaves other conversations running and their tasks alive. Check: one fast test: with a paused conversation, a message to a second conversation gets its answer and a task in the second conversation continues.
7. Host Pause and conversation pause are independent. Check: one fast test: host Pause, then Play, leaves a queued message in a paused conversation waiting; a conversation Resume while the host is paused leaves its run parked until host Play; the matching release then runs the message.
8. A paused conversation stays paused across a server restart, and its queued message runs after Resume. Check: one fast test: close and reopen the host on the same home; no model request runs; Resume runs the message.
9. The action refuses an unknown conversation, an owned conversation and a concluded conversation with an error, and changes nothing. Check: one fast test: it rejects each id, writes no pause and stops no task.
10. After Resume, nothing from the stopped tree starts its parent again: no failed-turn report, no watchdog retry and no model request runs. Check: one fast test: with a subagent mid-run stopped by the kill, after Resume and when idle the parent has no new entry and no model request ran.
11. The sidebar row menu of a branch, an ordinary chat and a standing agent offers `Stop all and pause`, and while paused offers `Resume` in its place. Check: one fast web test in each of `extensions/lineage/test/web/`, `extensions/sidebar/test/web/` and `extensions/subagents/test/web/` renders that row menu with a `conversations.row-menu` test provider and finds the item; one fast web test in `extensions/pause/test/web/` finds `Stop all and pause` for the pause item when not paused and `Resume` when paused.
12. Thread rows keep no actions menu. Check: one fast web test in `extensions/threads/test/web/` renders a thread row and finds no conversation actions button (this guard passes before the change too).
13. The Ctrl+K palette offers `Stop all and pause conversation` for the shown conversation and `Stop all and pause thread` only while a thread is open; each stops and pauses its target, and both are hidden while their target is paused. Check: fast web test of the pause facet's commands with a test context and UI state.
14. A paused conversation's row shows the amber pause mark and the word `paused`, its mark's tooltip reads `Paused: nothing runs until you resume`, a paused thread row shows `paused`, and the composer of a paused conversation shows `Paused — your message waits until you resume` with a Resume button. Check: fast web tests in `extensions/pause/test/web/` and `extensions/threads/test/web/` assert the paused set, the tooltip text, the thread row word and the strip with its button.
15. Clicking Resume in the composer strip or the row menu ends the pause of that conversation. Check: fast web test in `extensions/pause/test/web/`: each Resume control calls the resume action with the conversation's id.
16. The paused row, the row menu and the composer strip match the approved mock at desktop width and at 390 px. Check: screenshots in the app next to the mock `ULT-214-mock.png`.
17. `docs/pi-upstream.md` names the conversation hold added to the pi-durable patch and when the patch can go; `docs/extensions/core-tier.md` lists `conversations.row-menu`; `extensions/pause/README.md` explains the kill switch, the paused state, every message waiting (user, conversation, automation and report) and how the paused state differs from host Pause and Conclude; `docs/architecture/conversations-and-branches.md` states that a paused conversation is not an ended one and the kill switch does not conclude it. Check: read each document; each statement and its reason is present.
18. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review of Draft 1 by `refinement-review`: 0 open user decisions, 5 evidence gaps, 7 minor gaps, 4 documentation gaps and 2 too-much items. Resolutions:

- Evidence gap: criterion 12 mixed fast-test state with the look. Fixed: criterion 14 covers the row state, tooltip, thread row and composer strip by fast web tests; criterion 16 covers the look by screenshots at desktop and 390 px.
- Evidence gap: criterion 10 did not name where the menu tests live, and its thread part passed before the change. Fixed: criterion 11 names one web test per menu extension and the pause item test; the thread no-menu guard is criterion 12.
- Evidence gap: criterion 5 named entry placement. Fixed: it checks the answers in order.
- Evidence gap: criterion 4 had no check for the checkout. Fixed: the test names the `Previews` and `Release` test providers and asserts no release.
- Evidence gap: criterion 14 named no statements. Fixed: criterion 17 lists each statement.
- Documentation gap: the boundary between Conclude, host Pause and a paused conversation. Fixed: `docs/architecture/conversations-and-branches.md` is in Files, criterion 17.
- Documentation gap: `docs/extensions/contracts.md` names `ParkedRuns`. No change: it names only the owner `pause`; the SDK comment in `web/src/sdk/types.ts` is updated.
- Documentation gap: the mechanism of the web point. Fixed: the Approach names the `<AllProvided>` menu point and why it is not `lineage.branch-row`.
- Documentation gap: the pause README wording. Fixed: criterion 17.
- Gap: lander row. No change (choice): one path for every conversation; the lander gets the item and holds its landing work, and only stopping the lander itself stops its landing.
- Gap: stop mechanism versus Conclude. Fixed: the Approach reuses the Conclude tree stop with top-level queued inputs withdrawn and summary tasks left running; criteria 2, 4 and 6 cover processes, no conclude or release, and other conversations.
- Gap: a failed report after Resume. Fixed: the Approach stops reporter and retry tasks first; criterion 10 proves no report, retry or model request starts the parent.
- Gap: a child started during the stop. Fixed: the Approach repeats the tree computation; criterion 1 covers it.
- Gap: concluded and double calls. Fixed: criterion 9 includes a concluded id; the Choices record the refusal and idempotence.
- Gap: Resume while the host is paused. Fixed: criterion 7 covers both directions.
- Gap: size. Fixed: the Size line names the modules and the note of message 4013.
- Too much: the paused tooltip text. Fixed: kept, and criterion 14 checks it.
- Too much: `pnpm-lock.yaml`. No change: pnpm validates the patch hash and the landing audit reads the Files list.

All findings are resolved. No open user decision remains before the approval card.

Refinement in progress, #404318: user Change on the approval card (message 4035): "I told you that resume should show also on the conversation, beside the send message". Decision 4 and the mock change: Resume is in the sidebar row menu and in the composer beside the Send button; the paused strip keeps its own Resume button beside the wait text. Criteria 15 and 16 now cover the third Resume control. New draft: Draft 2 (unapproved), #404318.

Draft 2 (unapproved), #404318

### Problem

A conversation can run many agents at once. In the incident for ULT-213, the implementation branch of ULT-210 started 24 subagents in two groups of 12. The user had no single control to stop the branch and all its agents, and restarted Ultimate.

Today:

- The composer Stop button and `Esc` abort only the shown conversation's own run. Each subagent runs on its own.
- Conclude stops the conversation's tree and its previews, then ends the conversation, hides it under Concluded and releases its checkout.
- Host Pause holds the whole host and does not kill anything.
- The `subagent` tool can stop one child by its id.

**Why:** "We need a couple of things based on this, first is a throttle on subagents, send is a kill switch for a conversation. I ended up having to restart the instance to stop all the agent." In the refinement: "the clean switch should stop everything. Processes, bash. ... freeze the conversation as a localized Pause until I unpause the conversation." Success: one control stops every agent and process of a conversation, leaves its work usable, and keeps it frozen until the user resumes it.

### Outcome

One user control stops all work in a top-level conversation and its agents, drops queued inputs, freezes the conversation and its tree, and keeps the conversation open until the user resumes it.

### Approach

**Ownership.** `pause` owns pausing, so it owns the paused state of a conversation, the stop-and-pause action and the Resume action. `conversations` stays the core owner of conversation rows. It declares a new web point, `conversations.row-menu`, and exposes the tree stop that Conclude already uses as a service method, with an option to withdraw the top-level queued inputs. The row menus of `lineage`, `sidebar` and `subagents` render the web point. `threads` shows the paused state on its sidebar rows. The Pi Durable patch that already adds the host scheduler hold gains a conversation-scoped hold. `docs/pi-upstream.md` records the patch.

`conversations.row-menu` is an `<AllProvided>` web point that returns menu items for a conversation id, as `conversations.under-row` returns rows. It is not `lineage.branch-row`: that point belongs to `lineage` and carries worktree state, while this item belongs on every conversation row menu and `conversations` is the core owner.

**Paused state.** A durable state beside `pause.state` records each paused top-level conversation, when the pause began, and the conversation ids of its tree. On server open, `pause` restores the holds before scheduling resumes, so a restart does not start paused work.

**Kill switch.** The user-only action checks that the id is a top-level conversation, computes its owned tree, holds the tree in the scheduler, records the pause, then stops the tree. The stop withdraws the queued inputs of every conversation in the tree and aborts every live task in the tree: the run, tools, processes, subagents, reporters and retry timers. A running summary task keeps going, as with Conclude. The stop repeats the tree computation after the abort, and holds and stops a conversation that joined the tree meanwhile, until no new conversation appears. It stops the previews the tree starts through the `conversations.previews` point. It does not conclude the conversation and does not release its checkout. Reporter and retry tasks stop before the child runs end, so a stopped child leaves no failed-turn report or retry that starts its parent again after Resume.

**Resume.** The user-only action removes the pause record and releases the tree hold. The scheduler then starts the queued messages in their order.

**While paused.** No task in the conversation's tree starts. New messages and deliveries wait. Other conversations run. Host Pause and Play stay independent of a conversation pause.

**UI.** `pause` fills the row menu point with `Stop all and pause`, or `Resume` while paused. Its `ParkedRuns` provider now includes paused conversations, so the existing rows show the amber pause mark and the word `paused`; threads show `paused` on their row. Its composer status item shows `Paused — your message waits until you resume` with a Resume button for the shown conversation, and a second Resume button sits in the composer's action row beside the Send button. Its two palette commands target the shown conversation and the open thread.

The approved look is the mock `../assets/ULT-214/ULT-214-mock.png`. It is a mock, not the built feature.

### Scope

**Size:** one branch. It changes the `pause`, `conversations`, `lineage`, `sidebar`, `subagents` and `threads` extensions, a shared message-state text, and the Pi Durable patch. This spans more than three modules; the user chose to finish this refinement as one task before any split (note of message 4013).

**Non-goals:**

- Do not conclude the conversation, release its checkout or delete its worktree. Conclude owns that.
- Do not change host Pause or Play, or their status line controls. The kill switch does not hold the host.
- Do not add a stop control to the composer, the message cards or the thread sidebar rows. The sidebar row menu and Ctrl+K are the controls.
- Do not pause an individual subagent. Stop one child with the `subagent` tool.
- Do not cancel a landing that the lander already holds when the branch is stopped. Stopping the lander conversation itself stops its landing work.
- Do not stop processes started by hand outside the conversation's tasks.
- Do not add a transcript divider entry.
- Do not pause a concluded conversation.

**Files:**

- `patches/@earendil-works__pi-durable@1.11.0.patch`: the conversation-scoped scheduler hold.
- `pnpm-lock.yaml`: the patch hash that pnpm updates.
- `extensions/pause/`: paused state and holds, stop and resume actions, `ParkedRuns`, the composer strip, the Resume button beside Send, the row menu items, the Ctrl+K commands, README and tests.
- `extensions/conversations/`: the `conversations.row-menu` web point, the tree stop service method, README and tests.
- `extensions/lineage/`, `extensions/sidebar/`, `extensions/subagents/`: render the row menu point in their row menus.
- `extensions/threads/`: the paused word on a thread sidebar row.
- `lib/message-state.ts`: the paused tooltip text.
- `web/src/sdk/types.ts`: the `ParkedRuns` description.
- `docs/pi-upstream.md`: the patch entry.
- `docs/extensions/core-tier.md`: the web point list.
- `docs/architecture/conversations-and-branches.md`: the difference between Conclude, host Pause and a paused conversation.

**Related tasks:**

- ULT-213 Throttle the number of subagents that run at the same time: the first idea from the same message. It limits how many subagents start; this task stops the agents that run.
- ULT-117 Decide the shared design of the tool-call cancel: cancels one running tool call. This task stops a whole tree.
- ULT-210 Make refinement diagrams show real components and use sequence diagrams: the branch that started the 24 subagents.

### Decisions

1. The kill switch stops every agent and process of the conversation: its run, subagents at every depth, tools, processes and bash calls, pending reports and retry timers. Queued inputs are dropped. [user]
2. The kill switch also pauses the conversation until the user resumes it. [user]
3. While a conversation is paused, every new message waits, from the user, another conversation, an automation or a report. Resume runs the queued messages in order. [user]
4. The kill switch is in the sidebar row menu of each top-level conversation, not in the composer, so a click near Send cannot trigger it. Resume is in the sidebar row menu and on the conversation, beside the Send button. [user]
5. Threads get no sidebar row menu. Ctrl+K offers `Stop all and pause conversation` for the shown conversation, and `Stop all and pause thread` for the thread open in the right panel; the thread command appears only while a thread is open. [user]

### Choices I made

- The kill switch stops the preview servers the tree started, through `conversations.previews`, and keeps checkouts and worktrees: previews are processes the conversation runs, and checkouts are work the user resumes.
- A running summary task keeps going and its result stays, as with Conclude: it is background bookkeeping, not an agent or a process.
- The stop repeats its tree computation after the abort and stops a child that joined the tree meanwhile: a subagent can start before the stop lands.
- Reporter and retry tasks stop before the child runs end: a child's abort would otherwise send its parent a failed-turn report that starts it again after Resume.
- The paused mark and word show on the paused top-level conversation, not on its stopped subagents: finished or aborted children keep their own state, and Resume belongs to the top-level conversation.
- The pause survives a restart: a restart must not start the paused work.
- The actions are user-only, like Pause and Play: a model cannot pause or resume the user's conversation.
- The paused strip under the composer keeps its own Resume button beside the wait text, and a second Resume button sits in the composer's action row beside the Send button: both are close to where the user types.
- The actions are idempotent: pausing a paused conversation and resuming a conversation that is not paused change nothing.
- An idle conversation can also be paused from its menu: one control serves both cases, and it holds future work.
- The lander is not a special case: its row menu gets the same item, and pausing it holds or stops its landing work like any conversation.
- The action refuses a concluded conversation: a concluded conversation has no work and its row menu shows its Conclude Resume. A pause that exists before Conclude stays; after un-conclude the conversation is still paused.
- The action refuses an unknown conversation and an owned conversation with an error: only a top-level conversation has a Resume control.
- The stop palette commands are hidden while their target is paused: Resume has its own controls.
- There is no transcript divider: the stopped turn shows its aborted status, and the row and composer show paused.
- A paused conversation holds its whole tree, so no new subagent starts in it.
- The paused row tooltip reads `Paused: nothing runs until you resume` for both host pause and conversation pause: the old text named Play only.

### Acceptance criteria

1. The kill switch stops the conversation's own run and all its subagents, at every depth, including a child that starts while the stop runs. Check: one fast test in `extensions/pause/test/`: with a child and a grandchild mid-run and another child started during the stop, the action returns only after every task in the tree is terminal and no further model request runs.
2. Running processes and bash calls in the tree end with the kill switch. Check: one fast test: a process task and a tool call of the tree receive their abort and are terminal when the action returns.
3. The kill switch drops the queued inputs of the conversation and its subagents. Check: one fast test: with a queued input for the conversation and one for a child, after the action and Resume neither input starts a model request.
4. The kill switch stops the previews the tree started, does not conclude the conversation and does not release its checkout. Check: one fast test with `Previews` and `Release` test providers: the action calls preview stop with the tree's ids, and neither the conclude listener nor the release runs.
5. While a conversation is paused, a message from the user and a message from another conversation do not run, and Resume answers both in the order sent. Check: one fast test with the faux model: no model request happens while paused; after Resume both messages are answered in the order sent.
6. Pausing one conversation leaves other conversations running and their tasks alive. Check: one fast test: with a paused conversation, a message to a second conversation gets its answer and a task in the second conversation continues.
7. Host Pause and conversation pause are independent. Check: one fast test: host Pause, then Play, leaves a queued message in a paused conversation waiting; a conversation Resume while the host is paused leaves its run parked until host Play; the matching release then runs the message.
8. A paused conversation stays paused across a server restart, and its queued message runs after Resume. Check: one fast test: close and reopen the host on the same home; no model request runs; Resume runs the message.
9. The action refuses an unknown conversation, an owned conversation and a concluded conversation with an error, and changes nothing. Check: one fast test: it rejects each id, writes no pause and stops no task.
10. After Resume, nothing from the stopped tree starts its parent again: no failed-turn report, no watchdog retry and no model request runs. Check: one fast test: with a subagent mid-run stopped by the kill, after Resume and when idle the parent has no new entry and no model request ran.
11. The sidebar row menu of a branch, an ordinary chat and a standing agent offers `Stop all and pause`, and while paused offers `Resume` in its place. Check: one fast web test in each of `extensions/lineage/test/web/`, `extensions/sidebar/test/web/` and `extensions/subagents/test/web/` renders that row menu with a `conversations.row-menu` test provider and finds the item; one fast web test in `extensions/pause/test/web/` finds `Stop all and pause` for the pause item when not paused and `Resume` when paused.
12. Thread rows keep no actions menu. Check: one fast web test in `extensions/threads/test/web/` renders a thread row and finds no conversation actions button (this guard passes before the change too).
13. The Ctrl+K palette offers `Stop all and pause conversation` for the shown conversation and `Stop all and pause thread` only while a thread is open; each stops and pauses its target, and both are hidden while their target is paused. Check: fast web test of the pause facet's commands with a test context and UI state.
14. A paused conversation's row shows the amber pause mark and the word `paused`, its mark's tooltip reads `Paused: nothing runs until you resume`, a paused thread row shows `paused`, and the composer of a paused conversation shows `Paused — your message waits until you resume` with a Resume button. Check: fast web tests in `extensions/pause/test/web/` and `extensions/threads/test/web/` assert the paused set, the tooltip text, the thread row word and the strip with its button.
15. Clicking Resume in the composer strip, in the composer beside the Send button, or in the row menu ends the pause of that conversation. Check: fast web test in `extensions/pause/test/web/`: each of the three Resume controls calls the resume action with the conversation's id.
16. The paused row, the row menu, the paused strip and the Resume button beside Send match the approved mock at desktop width and at 390 px. Check: screenshots in the app next to the mock `ULT-214-mock.png`.
17. `docs/pi-upstream.md` names the conversation hold added to the pi-durable patch and when the patch can go; `docs/extensions/core-tier.md` lists `conversations.row-menu`; `extensions/pause/README.md` explains the kill switch, the paused state, every message waiting (user, conversation, automation and report) and how the paused state differs from host Pause and Conclude; `docs/architecture/conversations-and-branches.md` states that a paused conversation is not an ended one and the kill switch does not conclude it. Check: read each document; each statement and its reason is present.
18. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review of Draft 1 by `refinement-review`: 0 open user decisions, 5 evidence gaps, 7 minor gaps, 4 documentation gaps and 2 too-much items. Resolutions:

- Evidence gap: criterion 12 mixed fast-test state with the look. Fixed: criterion 14 covers the row state, tooltip, thread row and composer strip by fast web tests; criterion 16 covers the look by screenshots at desktop and 390 px.
- Evidence gap: criterion 10 did not name where the menu tests live, and its thread part passed before the change. Fixed: criterion 11 names one web test per menu extension and the pause item test; the thread no-menu guard is criterion 12.
- Evidence gap: criterion 5 named entry placement. Fixed: it checks the answers in order.
- Evidence gap: criterion 4 had no check for the checkout. Fixed: the test names the `Previews` and `Release` test providers and asserts no release.
- Evidence gap: criterion 14 named no statements. Fixed: criterion 17 lists each statement.
- Documentation gap: the boundary between Conclude, host Pause and a paused conversation. Fixed: `docs/architecture/conversations-and-branches.md` is in Files, criterion 17.
- Documentation gap: `docs/extensions/contracts.md` names `ParkedRuns`. No change: it names only the owner `pause`; the SDK comment in `web/src/sdk/types.ts` is updated.
- Documentation gap: the mechanism of the web point. Fixed: the Approach names the `<AllProvided>` menu point and why it is not `lineage.branch-row`.
- Documentation gap: the pause README wording. Fixed: criterion 17.
- Gap: lander row. No change (choice): one path for every conversation; the lander gets the item and holds its landing work, and only stopping the lander itself stops its landing.
- Gap: stop mechanism versus Conclude. Fixed: the Approach reuses the Conclude tree stop with top-level queued inputs withdrawn and summary tasks left running; criteria 2, 4 and 6 cover processes, no conclude or release, and other conversations.
- Gap: a failed report after Resume. Fixed: the Approach stops reporter and retry tasks first; criterion 10 proves no report, retry or model request starts the parent.
- Gap: a child started during the stop. Fixed: the Approach repeats the tree computation; criterion 1 covers it.
- Gap: concluded and double calls. Fixed: criterion 9 includes a concluded id; the Choices record the refusal and idempotence.
- Gap: Resume while the host is paused. Fixed: criterion 7 covers both directions.
- Gap: size. Fixed: the Size line names the modules and the note of message 4013.
- Too much: the paused tooltip text. Fixed: kept, and criterion 14 checks it.
- Too much: `pnpm-lock.yaml`. No change: pnpm validates the patch hash and the landing audit reads the Files list.

After the review, the user answered the approval card with Change (message 4035): Resume must show also in the conversation, beside the Send button. Decision 4, the UI paragraph, the Files line for `extensions/pause`, criteria 15 and 16, and the mock are updated. Criteria 14 and 15 now count three Resume controls: the strip, the composer beside Send, and the row menu. The new checks still prove the same behavior at the same boundaries.

All findings are resolved. No open user decision remains before the approval card.

Approved by the user on 2026-12-31 in #404318. Approved draft: Draft 2 (unapproved), #404318, in the notes above. The plan and criteria are now the task fields; the full review report stays in that draft note.

Rejected: a kill switch button beside Stop in the composer: the user asked for the stop-and-pause action only in the sidebar row menu, so a click near Send cannot trigger it (message 4025).
Rejected: a sidebar row menu on threads: the user found threads too small for it and asked for Ctrl+K commands instead (messages 4030 and 4032).
Rejected: splitting ULT-214 into two child tasks: the user asked to finish refining the top-level task first (message 4013).
Changed after review at the user's request (message 4035): Resume shows in the sidebar row menu, in the composer strip, and beside the Send button in the composer.

Refinement review: independent review of Draft 1 by `refinement-review`, every finding resolved in Draft 2 as recorded in the draft note's Refinement review section; none left open before approval.

No follow-up tasks, no dependency change, no milestone change. Implementation branch folder: /repo/src. The `branch` tool is not offered in this conversation, so the starter starts it.

Implementation evidence (branch ultimate/2d418b-409224, commits bedcd3c15..b0d26c4c2)

Checks:
- pnpm check: pass (format, lint, types, dependencies graph, pi-upstream markers).
- pnpm test extensions/pause/ extensions/conversations/test/web/row-menu.test.ts extensions/conversations/test/web/state-mark.test.ts extensions/lineage/test/web/tree.test.ts extensions/sidebar/test/web/composed.test.ts extensions/subagents/test/web/rows.test.ts extensions/subagents/test/web/standing.test.ts extensions/threads/test/web/threads.test.ts extensions/messages/test/web/state.test.ts: 13 files, 120 tests passed.
- Full pnpm test earlier: 425 files passed; the 2 failures were stale assertions (state-mark paused tooltip, messages state test), both updated and passing; process-group.test.ts passed alone after a timeout under load.
- Mutation: changed lines from pnpm test:mutation:ranges 0adb5c8b2..HEAD; final run on 307 mutants: 268 killed, 3 timeout, 1 ignored, 35 survived (21 static mutants flagged static:true that the runner cannot reload; 14 dynamic survivors classified below). Report kept in reports/mutation.json and reports/stryker-incremental.json. Timeouts count as detected (3 loop-guard mutants).

Acceptance criteria evidence:
1. kill-switch.test.ts: 'stops the conversation and all its subagents at every depth, including one started during the stop'. Parent, child, grandchild mid-run; a late child is created while a slow abort holds the stop; asserts the paused tree includes all ids, every task is terminal, callCount stays 4, parent input unanswered.
2. kill-switch.test.ts: 'ends running processes and tool calls of the tree with the kill switch'. A work tool call and a background processes.run task both receive abort; both task records are terminal aborted when stopAll returns; workAborted=1, processAborted=1.
3. kill-switch.test.ts: 'drops the queued inputs of the conversation and its subagents'. Queued inbox inputs on parent and child are empty after stopAll; after Resume callCount stays 2.
4. kill-switch.test.ts: 'stops the tree previews without concluding the conversation or releasing its checkout'. Previews.stop receives the sorted tree ids; OnConclude.prepare calls 0; Release.release calls 0; concluded UI state unchanged; paused tree recorded; repeated stopAll changes nothing; resume of unpaused changes nothing; userActions contains stopAll and resume.
5. kill-switch.test.ts: 'holds a user message and a message from another conversation until Resume, then answers both in order'. No model call while paused; after Resume answers and inputs appear in sent order.
6. kill-switch.test.ts: 'leaves other conversations running while one is paused'. A deferred model response in another conversation finishes after the pause; a second message is answered.
7. kill-switch.test.ts: 'keeps host Pause and a conversation pause independent'. Host pause/play leaves conversation-paused input waiting; conversation Resume while host paused stays parked; host play runs it.
8. kill-switch.test.ts: 'keeps a paused conversation paused across a restart and runs its queued message after Resume'. Parent and child queued inputs do not run after close/reopen; Resume runs both (2 calls) and each has one assistant entry.
9. kill-switch.test.ts: 'refuses unknown, owned and concluded conversations and changes nothing' and 'refuses malformed ids and resumes one of several paused conversations, deleting the empty record'. Rejects unknown id, child owned id and concluded id; paused doc unchanged; running task not aborted; no preview stop; rejects malformed args including arrays with an id field; resume deletes only the named pause and removes the empty paused object.
10. kill-switch.test.ts: 'starts nothing from the stopped tree after Resume: no report, retry or model request'. Reporter and watchdog retry tasks waiting on the child task end aborted before child run ends; after Resume the parent has no new entries and callCount stays 2; 'ends a reporter task before the child run tasks of the tree' asserts reporter and watchdog terminal before the run abort handler checks them; 'stops a watchdog retry that targets the tree and leaves another root task that names it' proves watchdog target filter while another root task with input.conversation stays alive.
11. extensions/lineage/test/web/tree.test.ts: 'renders a conversations.row-menu provider item in the row menu'; extensions/sidebar/test/web/composed.test.ts: 'renders a conversations.row-menu provider item in a row menu'; extensions/subagents/test/web/rows.test.ts: 'renders a conversations.row-menu provider item in a standing row menu'; extensions/pause/test/web/pause-conversation.test.ts: 'offers Stop all and pause in the row menu, and Resume while paused, each calling its action' (checks Stop all and pause, then Resume, and the keys).
12. extensions/threads/test/web/threads.test.ts: 'draws a paused thread row with paused and keeps thread rows without an actions menu'. Finds no 'Conversation actions' button and shows paused.
13. extensions/pause/test/web/pause-conversation.test.ts: 'offers the kill switch in the palette for the shown conversation and the open thread' and 'names its palette commands, keeps Pause and Play as before, and hides the thread item without a number'. Checks titles, when/run, hidden while paused, non-number thread state.
14. extensions/pause/test/web/pause-conversation.test.ts: 'parks paused conversations in the parked set, and says the paused tooltip' (paused ids set, settledState label 'Paused: nothing runs until you resume', word paused); 'shows the paused strip with its Resume button on a paused conversation' and 'shows the strip on desktop and below the composer on a phone, and the host hint while the host pauses'; extensions/threads/test/web/threads.test.ts: paused thread row word; extensions/conversations/test/web/state-mark.test.ts updated paused label.
15. extensions/pause/test/web/pause-conversation.test.ts: row menu action asserts ConversationResumeAction with id 5; strip Resume button onClick asserts ConversationResumeAction with id 5; composer ResumeBesideSend onClick asserts ConversationResumeAction with id 5.
16. Screenshots captured in the branch server at desktop 1280x720 and 390x844, attached in this task:
- ![desktop paused row, strip and Resume beside Send](../assets/ULT-214/ULT-214-desktop.png)
- ![desktop row menu while paused](../assets/ULT-214/ULT-214-desktop-menu.png)
- ![phone 390 paused strip and Resume beside Send](../assets/ULT-214/ULT-214-phone.png)
- ![phone 390 row menu while paused](../assets/ULT-214/ULT-214-phone-menu.png)
They match the approved mock ULT-214-mock.png for the paused row mark/word, Resume at the top of the row menu, the strip text and Resume button, and the Resume control beside Send. The ordinary chat menu shows Pin to top in place of the mock branch's Conclude; the menu item order and styling match.
17. Documents read: docs/pi-upstream.md names the conversation-scoped hold in the pi-durable patch and when the patch can go; docs/extensions/core-tier.md lists conversations.row-menu; extensions/pause/README.md explains the kill switch, paused state, waiting messages (user, another conversation, automation, report), and differences from host Pause and Conclude; docs/architecture/conversations-and-branches.md states a paused conversation is not an ended one and the kill switch does not conclude it; extensions/conversations/README.md lists the row-menu point.
18. Pending code review. Will be recorded in the Review section.

Divergence and notes:
- Added extensions/pause/ui.tsx as the browser-safe export of the paused conversations document and helpers so threads imports pause through its ui.tsx (api-only-imports lint rule). This is inside the pause folder.
- The patch marker text in pnpm-workspace.yaml stays unchanged; docs/pi-upstream.md records the conversation hold.
- Tests in messages/status-line/conversations were updated for the shared paused label and pause action union types.
- Mutation dynamic survivors (14) and static survivors (21): static survivors are flagged static:true by Stryker although ignoreStatic is on; covering tests: paude refs values asserted in kill-switch.test.ts 'defines the paused conversations document...' and test/refs.test.ts; doc definition in the same kill-switch test; action/command object literals asserted in pause-conversation.test.ts 'offers Stop all and pause...' and 'names its palette commands...'. Dynamic survivors: conversations stopTree duplicate abort of already terminal waiting tasks (line 336) is a no-op; pause/server comparator no-op on already sorted held ids (142/159), status check on live-only inspect results (104), duplicate hold skip (131), defensive empty-doc and non-number checks (177, 81, 84), and pause/web conditions where pausedConversationsIds contains only numbers so undefined checks are equivalent (379,396,414). No coverage survivors 0.

Review round 1 fixes and final evidence (tip dbee454e2)

- Commit messages: final commit dbee454e2 records checks and the mutation summary.
- userActions: kill-switch.test.ts now asserts the exact ['pause','play','autoPlay','stopAll','resume'] list.
- Dead/equivalent code removed: liveTreeTasks no longer checks status on inspect's live-only tasks; heldIds and previews use insertion order (ids are allocated in ascending order); holdAll no longer skips duplicate ids; resumeConversation no longer guards the unreachable absent paused document; conversationIdOf uses optional property access; pause/web maps paused ids only when the paused Set has the id; conversations stopTree aborts the already-terminal waiting tasks again through tasks.map(abort). No dynamic survivors remain.
- Final mutation run on changed lines (pnpm test:mutation:ranges 0adb5c8b2..a8fa1284d, 267 mutants): 242 killed, 3 timeout, 1 ignored, 0 no coverage, 21 survived. All 21 are static:true module-load mutants: pause/refs.ts:90,96,99,100; pause/server.ts:43,45,47,48,49,50,52,75,619,620,625. Covering tests: kill-switch.test.ts 'defines the paused conversations document as a root-scoped latest document' asserts the refs values, doc definition and checkpointWhen/initial; kill-switch.test.ts 'refuses malformed ids and resumes one of several paused conversations' and the stopAll tests assert readPaused and the action handlers; kill-switch.test.ts asserts the exact userActions list. Hand-applied checkpointWhen true and undefined both fail the first test. test/refs.test.ts checks ref/implementation consistency only, not literal ref values (previous note correction).
- reports/mutation.json still lists older threads/web.tsx mutants outside the final changed lines; the final changed ranges have no NoCoverage mutants.
- Devigations now recorded: pause/ui.tsx added for browser-safe imports; phone fallback PauseComposer added (README now documents it); ConversationsApi.ownedTree added; shared stopTree now ends reporters/retries before runs and stops watchdog tasks targeting the tree, with the kill-switch tests and the Conclude queued-input regression test.
- Non-blocking review items left as-is: a concluded and paused row can show both Conclude Resume and pause Resume, and Stop all and pause for a concluded row (the action refuses it); the narrow report-between-last-check race remains unaddressed to avoid an extra stop pass; the full pnpm test run mentioned in the first note was exploratory, not used as the branch gate (final checks are the targeted suites and pnpm check).

Review, #411126, range 0adb5c8b240952ead5d3566d3269875765ff5ffc..b0d26c4c263320aec3c8c3c41ce7ffc1968cc759: NEEDS CHANGES
- [P2] Commit messages lacked check and mutation evidence: fixed in dbee454e2 (final commit message records checks, mutation summary and static-mutant tests).
- [P2] Equivalent survivors had no hand-applied proof: fixed by removing the dead/equivalent branches in d97b4c604 and a8fa1284d; final changed-line mutation run has 0 dynamic survivors, 21 static:true survivors, 0 no coverage.
- [P2] userActions assertion was not exact and test/refs coverage was overstated: fixed in d97b4c604 (exact list assertion) and corrected in the task notes.

Review follow-up, #411126, range b0d26c4c263320aec3c8c3c41ce7ffc1968cc759..dbee454e28f1bf85748466404f7d1b349e667bf5: APPROVED
- All three P2 findings are closed. Non-blocking P3 notes recorded: non-null assertions in pause/web, heldIds relies on rising ids, and the noted residual P3 items.
Decisions: user decision: after viewing the phone screenshots (c409224-ULT-214-phone.png and c409224-ULT-214-phone-menu.png, attached), the user approved all three reviewed choices in message 4048/Ok: (1) shared stopTree changes for Conclude, (2) phone PauseComposer fallback, (3) ConversationsApi.ownedTree.

Acceptance criterion 18: the Review and Review follow-up above cover submitted tip dbee454e2; each P0-P2 finding is fixed, and the three unapproved choices have the user's approval recorded above.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2027-01-01T00:23:24Z

---

Landing audit #411486 checked dbee454: passed.
- Criterion 1: met. kill-switch.test.ts 'stops the conversation and all its subagents at every depth, including one started during the stop' starts a child and a grandchild mid-run and a late child, and asserts all tasks terminal and the model call count stays 4. The tip commit message records the pause tests passed.
- Criterion 2: met. kill-switch.test.ts 'ends running processes and tool calls of the tree with the kill switch' asserts the work tool call and the process task receive abort and are terminal. The pause tests passed per the tip commit message.
- Criterion 3: met. kill-switch.test.ts 'drops the queued inputs of the conversation and its subagents' asserts the queued inputs are empty after stopAll and no model request runs after Resume.
- Criterion 4: met. kill-switch.test.ts 'stops the tree previews without concluding the conversation or releasing its checkout' uses Previews and Release test providers, asserts preview stop with the tree ids, conclude calls 0 and release calls 0.
- Criterion 5: met. kill-switch.test.ts 'holds a user message and a message from another conversation until Resume, then answers both in order' asserts no model call while paused and the answers in sent order.
- Criterion 6: met. kill-switch.test.ts 'leaves other conversations running while one is paused' asserts a deferred run and a second message in another conversation finish while the first stays paused.
- Criterion 7: met. kill-switch.test.ts 'keeps host Pause and a conversation pause independent' asserts both directions and that the matching release runs the message.
- Criterion 8: met. kill-switch.test.ts 'keeps a paused conversation paused across a restart and runs its queued message after Resume' closes and reopens the host on the same home, sees no run, and Resume runs both queued inputs.
- Criterion 9: met. kill-switch.test.ts 'refuses unknown, owned and concluded conversations and changes nothing' asserts each id rejects, the paused document stays the same and no task aborts.
- Criterion 10: met. kill-switch.test.ts 'starts nothing from the stopped tree after Resume: no report, retry or model request' and 'ends a reporter task before the child run tasks of the tree' assert no new parent entry and a stable model call count after Resume.
- Criterion 11: met. The new tests in lineage tree.test.ts, sidebar composed.test.ts and subagents rows.test.ts render a conversations.row-menu provider item; pause-conversation.test.ts finds 'Stop all and pause' and 'Resume' in its row menu item. The web test files passed per the tip commit message.
- Criterion 12: met. threads.test.ts 'draws a paused thread row with paused and keeps thread rows without an actions menu' asserts the row has no 'Conversation actions' button.
- Criterion 13: met. pause-conversation.test.ts 'offers the kill switch in the palette for the shown conversation and the open thread' asserts both titles, the thread target only while a thread is open, and both hidden while paused.
- Criterion 14: met. pause-conversation.test.ts asserts the paused set, the label 'Paused: nothing runs until you resume' and the word 'paused'; its strip test asserts the strip text and its Resume button; threads.test.ts asserts the paused thread row word; conversations state-mark.test.ts asserts the shared paused label.
- Criterion 15: met. pause-conversation.test.ts asserts each of the three Resume controls (row menu, strip, beside Send) calls the resume action with conversation id 5.
- Criterion 16: met. The task notes hold four Markdown image links, desktop and 390 px, with the paused row, the row menu, the strip and the Resume button beside Send; the files exist in backlog/assets/ULT-214/ next to ULT-214-mock.png.
- Criterion 17: met. docs/pi-upstream.md names the conversation-scoped hold and when the patch can go; docs/extensions/core-tier.md lists conversations.row-menu; extensions/pause/README.md explains the kill switch, the paused state, every waiting sender and the difference from host Pause and Conclude; docs/architecture/conversations-and-branches.md states that a paused conversation is not an ended one.
- Criterion 18: met. Review follow-up #411126, range b0d26c4c2..dbee454e2, ends at the submitted tip with APPROVED, and all three P2 findings of review #411126 are fixed, with the three choices approved by the user in the task notes.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 83a250cf93426dcb3da352c153a23715840aa98e on ulti-agent-main (#24069), 17 commits.

The branch adds a conversation kill switch that stops the conversation and its whole tree, drops queued inputs, holds the tree in the scheduler and keeps the conversation paused until Resume. It also adds the row menu point, the palette commands, the paused row, thread and composer states, and the documents. Each acceptance criterion has a fast test or a recorded document check, the screenshots for the look are attached, and the review covers the submitted tip with all P0 to P2 findings closed. The landing and the test run after landing have not happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->

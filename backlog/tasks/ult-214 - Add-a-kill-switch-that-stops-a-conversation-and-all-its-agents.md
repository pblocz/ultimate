---
id: ULT-214
title: Add a kill switch that stops a conversation and all its agents
status: To refine
assignee: []
created_date: '2026-12-30T14:02:24Z'
updated_date: '2026-12-30T15:48:15Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->

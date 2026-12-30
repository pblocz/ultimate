---
id: ULT-214
title: Add a kill switch that stops a conversation and all its agents
status: To refine
assignee: []
created_date: '2026-12-30T14:02:24Z'
updated_date: '2026-12-30T15:42:07Z'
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
<!-- SECTION:NOTES:END -->

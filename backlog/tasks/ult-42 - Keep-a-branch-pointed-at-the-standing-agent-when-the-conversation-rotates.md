---
id: ULT-42
title: Keep a branch pointed at the standing agent when the conversation rotates
status: To Do
assignee: []
created_date: '2026-12-06T15:31:07Z'
labels:
  - lineage
  - agents
dependencies: []
priority: medium
ordinal: 53000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A bag for the cases where a branch's addressee must resolve to a live target, not to a recorded id.

The user's words: "Create a task that is a bag. We need to identify when you are branching out if the branch is pointing to a parent conversation or to a standing agent. So for example, if I rotate the conversation, any reply or message should now go to the new standing agent rather than the previous one."

## What happens today

- The `branch` tool takes a `root` conversation id, and the lineage tree records `#<branch> started by <caller> from #<source>/<at>`, so a branch holds the id of the conversation that started it.
- A reply, a note or a question from that branch goes to that id.
- The agent extension holds a `Standing` document that names the current standing agent conversation. A clear on the standing agent (`agent.clear`) starts a new conversation and moves that document to it, and the old conversation keeps its `agent` label.
- A branch started before a rotation therefore keeps talking to a conversation that is no longer the standing agent. Nobody reads it.

## The bag

Rotation is the first case. Other cases may join, and each one goes in a line here before it becomes a child task:

1. The conversation rotates: the branch's starter id is no longer the standing agent.
2. ? The starter concludes, and a new conversation takes over the same line of work.
3. ? The branch is started by an agent definition rather than by a conversation.

Open question for the refinement: does a branch address a role that resolves at send time, or does it hold an id and follow a rotation event?
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

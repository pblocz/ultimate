---
id: ULT-42
title: A branch still messages the old conversation after the standing agent rotates
status: To refine
assignee: []
created_date: '2026-12-06T15:31:07Z'
updated_date: '2026-12-06T16:29:38Z'
labels:
  - lineage
  - agents
dependencies: []
priority: medium
type: bug
ordinal: 53000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The branch talks to a conversation that is no longer the standing agent.

The user's words: "We need to identify when you are branching out if the branch is pointing to a parent conversation or to a standing agent. So for example, if I rotate the conversation, any reply or message should now go to the new standing agent rather than the previous one."

## Expected

A reply, a note or a question from a branch reaches the standing agent, also after the standing agent moved to a new conversation.

## Actual

- The `branch` tool takes a `root` conversation id, and the lineage tree records `#<branch> started by <caller> from #<source>/<at>`. A branch holds the id of the conversation that started it.
- A reply, a note or a question from that branch goes to that id.
- The agent extension holds a `Standing` document that names the current standing agent conversation. A clear on the standing agent (`agent.clear`) starts a new conversation and moves that document to it. The old conversation keeps its `agent` label.
- A branch started before the rotation keeps talking to the old conversation. The user does not see its answer.

## Open

One of two fixes: a branch addresses a role that resolves when it sends, or it holds an id and follows a rotation event.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

---
id: ULT-213
title: Throttle the number of subagents that run at the same time
status: To refine
assignee: []
created_date: '2026-12-30T14:00:28Z'
labels:
  - subagents
  - limits
milestone: m-2
dependencies: []
ordinal: 266000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#394729): "We need a couple of things based on this, first is a throttle on subagents, send is a kill switch for a conversation. I ended up having to restart the instance to stop all the agent".

What happened: the implementation branch of ULT-210 (#397861, model family `sol`, `openai-codex/gpt-6.2-sol`) ran the `skill-creator` eval loop. It started 12 subagents at once at about 13:47 UTC on 2026-12-30 (#398376 to #398538), and 12 more at about 13:50 UTC (#399558 to #399720), with a codemode `Promise.all`. All 24 ran on the same Codex model. At 13:53 UTC, the runs failed with "Codex error: The usage limit has been reached". The user restarted the instance to stop the agents.

Today: nothing limits how many subagents one conversation, or the whole host, runs at the same time. `extensions/subagents/README.md` says that each child has an independent background anchor and that a stop of the parent does not stop its children. The `skill-creator` eval workflow tells the agent to start the runs of all cases in the same turn.

Related, not the same work:
- ULT-39 "Throttle parallel requests when OpenCode Go reports a rate limit": a reaction to a rate-limit reply from one provider, not a limit on subagents.
- ULT-44 "Add virtual limits on agents and models": a budget on what a model uses, not on how many agents run at once.
- The second idea from the same message: a kill switch for a conversation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

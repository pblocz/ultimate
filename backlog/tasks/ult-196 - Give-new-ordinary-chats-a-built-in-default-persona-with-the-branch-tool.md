---
id: ULT-196
title: Give new ordinary chats a built-in default persona with the branch tool
status: To refine
assignee: []
created_date: '2026-12-25T18:06:51Z'
labels:
  - conversations
  - agents
milestone: m-6
dependencies: []
type: feature
ordinal: 239000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "It seems that a new conversation does not have a persona and the problem is that it lack tools like branch. Why don't you do some investigation on how I have been using ordinary conversations and we build a new persona"

Answers on the first card (#371293, message 3668): name `assistant`; "Built in"; add `branch`, add `remember`, deny `workspace`; use the drafted instructions; "It should be the default"; "It will be a new task that we will refine here".

Facts from the investigation in #371293:
- `branch` (extensions/lineage/branch.ts) and `remember` are registered with `deferred: true`. A conversation gets a deferred tool only when its agent definition names it (docs/extensions/server.md, docs/subagents.md "Tools").
- A new ordinary chat has no persona, so it has neither tool. No setting selects a default persona for new chats. ULT-188 left the persona of a new chat as "an open point for later (user)".
- Of 131 ordinary chats, 9 could not start a branch and used a workaround: a message to @ultimate, a manual `git worktree add`, or an automation that ran as `ultimate`. 12 chats selected the `ultimate` persona as a workaround. That definition is written for the standing agent and denies `subagent`, `workspace` and `conclude`. 13 chats used `subagent`.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

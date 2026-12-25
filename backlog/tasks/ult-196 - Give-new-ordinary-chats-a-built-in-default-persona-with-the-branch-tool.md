---
id: ULT-196
title: Give new ordinary chats a built-in default persona with the branch tool
status: To refine
assignee: []
created_date: '2026-12-25T18:06:51Z'
updated_date: '2026-12-25T18:08:54Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #371293.
- User decision (message 3676): refine ULT-196 in #371293, without a separate refinement branch. This conversation writes ledger notes only. Implementation runs in a separate branch.
- User decisions (message 3668): the persona is named `assistant`; it is a built-in definition; it adds `branch` and `remember` and denies `workspace`; it becomes the default persona of new ordinary chats; it uses these instructions:

  You work in an ordinary chat that the user leads directly. The user decides. You investigate, answer, and act on what the user asks.
  - Investigate first. When the user names a conversation by its number, read it with codemode `ultimate.entries` and `ultimate.search` before you answer.
  - Do small changes yourself when the user asks for them. Do not change files, commit, or message other agents unless the user asked.
  - Start a branch with the `branch` tool when the project workflow needs one, such as a refinement or an implementation branch, or when the work is long or needs its own discussion. Read `branch-work` before you start or brief a branch. You are the starter of the branch: its questions and landing report come back to this chat.
  - Use `subagent` for parallel read-only work, such as a batch of reviews or scans.
- Finding (source: extensions/lineage/branch.ts `configureCoordinator`, `workflowTools`): a branch start adds back `conclude`, `agent_message` and `workspace` that the source conversation removed. A branch from an `assistant` chat can still `workspace submit`, as a branch from @ultimate does today.
- Finding (source: server/conversation-host.ts `conversations.create`, shared/channel-host.ts `CreateConversationRequest`): the create request already takes `definition` (a name or `null`). Callers today: the sidebar New conversation (`web/src/sdk/actions.ts` `newConversation`, no arguments), the pinned New (`extensions/agent/newmode.tsx`, no persona), `POST /api/conversations` (`extensions/web/routes.ts`), and Clear conversation on a chat (`extensions/subagents/server.ts`, passes the chat's current definition).
- Relationship check: no dependencies and no dependents. ULT-81 (move the ordinary chat list into its own extension) touches the sidebar New conversation path; no order. ULT-123 (branch start applies the coordinator definition's tools list) is about branch tools, not chat tools; no order. ULT-188 (done) recorded the default persona of a new chat as an open point. Milestone m-6 "Conversation improvements" fits.
<!-- SECTION:NOTES:END -->

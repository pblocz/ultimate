---
id: ULT-196
title: Give new ordinary chats a built-in default persona with the branch tool
status: Done
assignee: []
created_date: '2026-12-25T18:06:51Z'
updated_date: '2026-12-25T19:24:43Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A chat created with no `definition` has the persona `assistant`: its configuration names `assistant`, its tools include `branch` and `remember` and exclude `workspace`, and its instructions hold the persona text. Check: one fast test on `extensionHarness()`, which loads every built-in extension and the shipped definitions: `conversations.create({})`, then assert the definition, the tool names and the instructions. It fails on the base revision.
- [x] #2 A create with no `definition` and a `preset` gets `assistant` with the preset's model and thinking level. Check: one fast test: `conversations.create({ preset })` gives definition `assistant` and the preset's model and thinking level. It fails on the base revision.
- [x] #3 A create with `definition: null` gives a chat with no persona and without `branch`. Check: a fast regression test on `extensionHarness()` that passes before and after the change.
- [x] #4 When no `assistant` definition is found, a create with no `definition` succeeds and the chat has no persona. Check: a fast regression test on a fixture without `agents/assistant.md` asserts the create succeeds and the configuration names no definition.
- [x] #5 Clear conversation on a chat with no persona gives a fresh chat with no persona, and on a chat with a persona gives a fresh chat with that persona. Check: one fast test of the `subagents` clear action for both cases. The no-persona case fails when the clear passes an empty `definition` after the default exists.
- [x] #6 **No persona** on a chat created with no `definition` removes the persona and the `branch` tool. Check: one fast test on `extensionHarness()`: `conversations.create({})`, then `configure({ definition: null })`, then assert no definition and no `branch`.
- [x] #7 A `configure` with only a preset on a chat created with no `definition` keeps `assistant`. Check: one fast test: `conversations.create({})`, then `configure({ preset })`, then assert the definition is still `assistant`. It fails on the base revision.
- [x] #8 A branch started from a chat created with no `definition` offers `workspace` and `conclude`. Check: a regression test next to the existing test that a branch from @ultimate offers the workflow tools, with the source chat from `conversations.create({})`.
- [x] #9 The shipped `agents/assistant.md` has `deferredTools: [branch, remember]`, `denyTools: [workspace]`, no model, family or thinking level, and the approved description and instructions. Check: one fast test that parses the shipped file and compares these fields and the body with the file in this task's plan.
- [x] #10 The docs state that a new chat starts with the core's default persona `assistant`, that `definition: null` and **No persona** give none, that a user or project `assistant.md` replaces or extends it, that the core names it as `lineage` names `coordinator`, and why (a new chat needs the `branch` tool). Check: read the "Personas" sections of `extensions/subagents/README.md` and `docs/subagents.md`, the Ordinary chat row of `docs/architecture/conversations-and-branches.md` and the create rules of `docs/extensions/channel-host.md`; each states these points.
- [x] #11 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A new ordinary chat starts with no persona. `branch` and `remember` are deferred tools, and a conversation gets a deferred tool only when its agent definition names it. So a new chat cannot start a branch. In #371293, 9 of 131 chats hit this and used a workaround (a message to @ultimate, a manual `git worktree add`, an automation that ran as `ultimate`). 12 chats selected the `ultimate` persona instead, which is written for the standing agent and denies `subagent`.

**Why:** "It seems that a new conversation does not have a persona and the problem is that it lack tools like branch." Success: a new chat can start a branch with no extra step.

### Outcome

Every new ordinary chat that names no persona starts with the built-in `assistant` persona, which has `branch` and `remember` and no `workspace`.

### Approach

The core ships `agents/assistant.md` next to `scout.md`. When a chat create request has no `definition` field, the create path in `server/conversation-host.ts` applies the definition named `assistant` through the existing definition path, the same as an explicit `definition`. This copies the coordinator case: `lineage` owns the branch start, ships `coordinator.md` and names it in its own code. Unlike the coordinator, a missing `assistant` gives a chat with no persona, not a failure. `definition: null` keeps its meaning: no persona. `configure` with no `definition` keeps its meaning: no change. Clear conversation in `subagents` passes the chat's own persona, or `null` when it has none.

The approved file `agents/assistant.md` (message 3668 for the body, message 3698 for the whole file):

```markdown
---
name: assistant
description: Your partner in an ordinary chat. It investigates, answers, makes small changes on request, and starts branches when the work needs one.
deferredTools: [branch, remember]
denyTools: [workspace]
---

You work in an ordinary chat that the user leads directly. The user decides. You investigate, answer, and act on what the user asks.

- Investigate first. When the user names a conversation by its number, read it with codemode `ultimate.entries` and `ultimate.search` before you answer.
- Do small changes yourself when the user asks for them. Do not change files, commit, or message other agents unless the user asked.
- Start a branch with the `branch` tool when the project workflow needs one, such as a refinement or an implementation branch, or when the work is long or needs its own discussion. Read `branch-work` before you start or brief a branch. You are the starter of the branch: its questions and landing report come back to this chat.
- Use `subagent` for parallel read-only work, such as a batch of reviews or scans.
```

### Scope

**Size:** one branch, repository `/repo/src`.

**Non-goals:**
- Do not change existing chats. They keep their stored configuration.
- Do not add a setting for the default persona. A user or project `assistant.md` replaces or extends the built-in one.
- Do not change the Persona button. It still lists every definition and **No persona**.
- Do not change the definitions of @ultimate, branches or children.
- Do not change the tools that a branch gets. ULT-123 owns the coordinator tools list.
- Do not change Telegram. A Telegram clear on a chat with no persona gives a fresh chat with `assistant`, and a new Telegram chat gets `assistant` (user decision, message 3693).

**Files:**
- `agents/assistant.md`: the new built-in definition.
- `server/conversation-host.ts`, `server/conversation-configuration.ts`: apply `assistant` when a create request has no `definition`.
- `extensions/subagents/server.ts`: Clear conversation passes `null` for a chat with no persona.
- `extensions/subagents/README.md`, `docs/subagents.md` ("Personas"), `docs/architecture/conversations-and-branches.md` (the Ordinary chat row), `docs/extensions/channel-host.md` (the create rules): the default persona.

**Related tasks:**
- ULT-81 Move the ordinary chat list into an extension of its own: it moves the sidebar New conversation code. The default applies on the server, so either task can go first.

### Decisions

1. The persona is named `assistant`. [user]
2. It is a built-in definition. [user]
3. It adds `branch` and `remember` and denies `workspace`. [user]
4. Its instructions and description are the file above. [user]
5. It is the default persona of new ordinary chats. [user]
6. Refine in #371293, with ledger notes only; implementation in a separate branch. [user]
7. All ways to make a new chat in the app get the default (the sidebar New conversation, the pinned New, `POST /api/conversations`); `definition: null` gives no persona; Clear conversation keeps what the chat had; existing chats do not change; no setting. [user, message 3681]
8. The core ships and names the definition, as `lineage` does for `coordinator`. [user, message 3691]
9. Telegram stays as it is. [user, message 3693]

### Choices I made

- The default applies only when `definition` is absent. `null` already means "no persona" in the create request, so callers can still opt out.
- A missing `assistant` gives a chat with no persona and a successful create: a new chat must not fail because of the default.
- A branch from an `assistant` chat still gets `workspace` and `conclude`: the branch start adds back the workflow tools today (`workflowTools` in `extensions/lineage/branch.ts`). A regression test guards it.
<!-- SECTION:PLAN:END -->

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

Refinement in progress, #371293. Independent refinement review of Draft 0 (refinement-review subagent), minor findings, draft fixes:
- Criteria 1, 3, 6 named the agent core fixture. That fixture loads no `lineage`, `memory` or `workspaces` and copies no `assistant.md`, so `branch` cannot show and "no `workspace`" passes without the change. Draft fix: these checks use `extensionHarness()` (test/extension-harness.ts), which loads every built-in extension, and assert `branch` and `remember` present and `workspace` absent (criterion 1), `branch` absent (criteria 3, 6).
- Criterion 4: a broken override does not make `assistant` missing, because discovery skips a bad file and the built-in still applies. Draft fix: the check runs without a default (no provider) or with a test provider that names an unknown definition.
- Criterion 7: the source chat must come from `conversations.create({})`, not `definition: 'assistant'`, so the default is covered. Kept as the one check that a new chat can start a branch.
- Configure with no `definition` must keep "no change"; the default applies only on create. Draft fix: added to the create rules and to criterion 6.
- Existing tests that create chats with no `definition` may need updates; part of the change.
- Too much: criteria 8 and 9 merged into one fast test that parses the shipped file and compares its fields and body; the Choices line about model and family dropped (criterion 2 covers it). The reviewer also proposed to drop the review criterion; no change, because refine-task requires it word for word for a source change.
Open for the user: the mechanism by which the server gets the default name; Telegram `clear` and new chats (extensions/telegram/channel.ts copies `definition`, so a cleared chat with no persona would get `assistant`); the documentation of the core-to-extension dependency.

Refinement in progress, #371293. User decision (message 3691), replaces the choice "subagents owns the definition and the server asks it for the name" in Draft 0: the core ships `agents/assistant.md` in the core `agents/` folder (next to `scout.md`) and the chat create path in `server/conversation-host.ts` names `assistant`, as `lineage` ships `extensions/lineage/agents/coordinator.md` and names `coordinator` in `coordinatorOf` (extensions/lineage/branch.ts). If the definition is missing, the chat starts with no persona and the create succeeds (differs from the coordinator, where the branch start fails). Rejected: another configuration service from `subagents` (no need for a lookup when the owner of creation names its own definition); a new point owned by the core (patterns.md allows it only when several extensions call it); a field on `ultimate.persona-application` (its provider is `workspaces`, coding flow); a definition flag like `resident: true` (new field, parse rules, and a rule for two flags). Result for the review's documentation gap: no new dependency from the core to an extension, so `docs/architecture/patterns.md` and `docs/extensions/core-tier.md` need no change; the create rules in `docs/extensions/channel-host.md` record the default.

Refinement in progress, #371293. User decision (message 3693): leave Telegram as it is. `extensions/telegram/` stays out of scope. A Telegram clear on a chat with no persona gives a fresh chat with `assistant`, and a new Telegram chat gets `assistant`. Recorded as a non-goal.

Draft 1 (unapproved), #371293

### Problem

A new ordinary chat starts with no persona. `branch` and `remember` are deferred tools, and a conversation gets a deferred tool only when its agent definition names it. So a new chat cannot start a branch. In #371293, 9 of 131 chats hit this and used a workaround (a message to @ultimate, a manual `git worktree add`, an automation that ran as `ultimate`). 12 chats selected the `ultimate` persona instead, which is written for the standing agent and denies `subagent`.

**Why:** "It seems that a new conversation does not have a persona and the problem is that it lack tools like branch." Success: a new chat can start a branch with no extra step.

### Outcome

Every new ordinary chat that names no persona starts with the built-in `assistant` persona, which has `branch` and `remember` and no `workspace`.

### Approach

The core ships `agents/assistant.md` next to `scout.md`: `deferredTools: [branch, remember]`, `denyTools: [workspace]`, no `model`, `family` or `thinking`, and the approved instructions below. When a chat create request has no `definition` field, the create path in `server/conversation-host.ts` applies the definition named `assistant` through the existing definition path, the same as an explicit `definition`. This copies the coordinator case: `lineage` owns the branch start, ships `coordinator.md` and names it in its own code. Unlike the coordinator, a missing `assistant` gives a chat with no persona, not a failure. `definition: null` keeps its meaning: no persona. `configure` with no `definition` keeps its meaning: no change. Clear conversation in `subagents` passes the chat's own persona, or `null` when it has none.

Instructions of `assistant` (approved, message 3668):

> You work in an ordinary chat that the user leads directly. The user decides. You investigate, answer, and act on what the user asks.
>
> - Investigate first. When the user names a conversation by its number, read it with codemode `ultimate.entries` and `ultimate.search` before you answer.
> - Do small changes yourself when the user asks for them. Do not change files, commit, or message other agents unless the user asked.
> - Start a branch with the `branch` tool when the project workflow needs one, such as a refinement or an implementation branch, or when the work is long or needs its own discussion. Read `branch-work` before you start or brief a branch. You are the starter of the branch: its questions and landing report come back to this chat.
> - Use `subagent` for parallel read-only work, such as a batch of reviews or scans.

### Scope

**Size:** one branch, repository `/repo/src`.

**Non-goals:**
- Do not change existing chats. They keep their stored configuration.
- Do not add a setting for the default persona. A user or project `assistant.md` replaces or extends the built-in one.
- Do not change the Persona button. It still lists every definition and **No persona**.
- Do not change the definitions of @ultimate, branches or children.
- Do not change the tools that a branch gets. ULT-123 owns the coordinator tools list.
- Do not change Telegram. A Telegram clear on a chat with no persona gives a fresh chat with `assistant`, and a new Telegram chat gets `assistant` (user decision, message 3693).

**Files:**
- `agents/assistant.md`: the new built-in definition.
- `server/conversation-host.ts`, `server/conversation-configuration.ts`: apply `assistant` when a create request has no `definition`.
- `extensions/subagents/server.ts`: Clear conversation passes `null` for a chat with no persona.
- `extensions/subagents/README.md`, `docs/subagents.md` ("Personas"), `docs/architecture/conversations-and-branches.md` (the Ordinary chat row), `docs/extensions/channel-host.md` (the create rules): the default persona.

**Related tasks:**
- ULT-81 Move the ordinary chat list into an extension of its own: it moves the sidebar New conversation code. The default applies on the server, so either task can go first.

### Decisions

1. The persona is named `assistant`. [user]
2. It is a built-in definition. [user]
3. It adds `branch` and `remember` and denies `workspace`. [user]
4. Its instructions are the text above. [user]
5. It is the default persona of new ordinary chats. [user]
6. Refine in #371293, with ledger notes only; implementation in a separate branch. [user]
7. All ways to make a new chat in the app get the default (the sidebar New conversation, the pinned New, `POST /api/conversations`); `definition: null` gives no persona; Clear conversation keeps what the chat had; existing chats do not change; no setting. [user, message 3681]
8. The core ships and names the definition, as `lineage` does for `coordinator`. Rejected: a configuration service from `subagents`, a new point owned by the core, a field on `ultimate.persona-application`, a definition flag like `resident: true`. [user, message 3691]
9. Telegram stays as it is. [user, message 3693]

### Choices I made

- The default applies only when `definition` is absent. `null` already means "no persona" in the create request, so callers can still opt out.
- A missing `assistant` gives a chat with no persona and a successful create: a new chat must not fail because of the default.
- A branch from an `assistant` chat still gets `workspace` and `conclude`: the branch start adds back the workflow tools today (`workflowTools` in `extensions/lineage/branch.ts`). A regression test guards it.

### Acceptance criteria

1. A chat created with no `definition` has the persona `assistant`: its configuration names `assistant`, its tools include `branch` and `remember` and exclude `workspace`, and its instructions hold the persona text. Check: one fast test on `extensionHarness()`, which loads every built-in extension and the shipped definitions: `conversations.create({})`, then assert the definition, the tool names and the instructions. It fails on the base revision.
2. A create with no `definition` and a `preset` gets `assistant` with the preset's model and thinking level. Check: one fast test: `conversations.create({ preset })` gives definition `assistant` and the preset's model and thinking level. It fails on the base revision.
3. A create with `definition: null` gives a chat with no persona and without `branch`. Check: a fast regression test on `extensionHarness()` that passes before and after the change.
4. When no `assistant` definition is found, a create with no `definition` succeeds and the chat has no persona. Check: a fast regression test on a fixture without `agents/assistant.md` asserts the create succeeds and the configuration names no definition.
5. Clear conversation on a chat with no persona gives a fresh chat with no persona, and on a chat with a persona gives a fresh chat with that persona. Check: one fast test of the `subagents` clear action for both cases. The no-persona case fails when the clear passes an empty `definition` after the default exists.
6. **No persona** on a chat created with no `definition` removes the persona and the `branch` tool. Check: one fast test on `extensionHarness()`: `conversations.create({})`, then `configure({ definition: null })`, then assert no definition and no `branch`.
7. A `configure` with only a preset on a chat created with no `definition` keeps `assistant`. Check: one fast test: `conversations.create({})`, then `configure({ preset })`, then assert the definition is still `assistant`. It fails on the base revision.
8. A branch started from a chat created with no `definition` offers `workspace` and `conclude`. Check: a regression test next to the existing test that a branch from @ultimate offers the workflow tools, with the source chat from `conversations.create({})`.
9. The shipped `agents/assistant.md` has `deferredTools: [branch, remember]`, `denyTools: [workspace]`, no model, family or thinking level, and the approved instructions as its body. Check: one fast test that parses the shipped file and compares these fields and the body with the text in this task.
10. The docs state that a new chat starts with the core's default persona `assistant`, that `definition: null` and **No persona** give none, that a user or project `assistant.md` replaces or extends it, that the core names it as `lineage` names `coordinator`, and why (a new chat needs the `branch` tool). Check: read the "Personas" sections of `extensions/subagents/README.md` and `docs/subagents.md`, the Ordinary chat row of `docs/architecture/conversations-and-branches.md` and the create rules of `docs/extensions/channel-host.md`; each states these points.
11. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

The refinement-review subagent reviewed Draft 0. Draft 1 changed the mechanism and the Files list by user decision; I checked Draft 1 myself and did not run a second review.
- Criteria 1, 3, 6 named a fixture without `lineage`, `memory`, `workspaces` or `assistant.md`. Fixed: criteria 1, 3, 6 use `extensionHarness()`.
- Criterion 4 could not run (a broken override does not hide the built-in). Fixed: criterion 4 uses a fixture without `agents/assistant.md`.
- Criterion 7 (now 8) had to cover the default. Fixed: the source chat comes from `conversations.create({})`.
- Criterion 5 and the Telegram clear. User decision: Telegram stays as it is; Non-goals.
- Mechanism for the default name, and its documentation. User decision: the core ships and names it (Decision 8). Fixed: Approach, Files; no dependency on an extension, so no change to `patterns.md` or `core-tier.md`; criterion 10 adds the reason.
- Configure with no `definition` must keep "no change". Fixed: Approach, and criterion 7 proves that a preset change keeps `assistant`.
- Existing tests that create chats with no `definition`. Minor: the implementer updates them.
- Criteria 8 and 9 too detailed. Fixed: merged into criterion 9, one parse test.
- Drop the review criterion. No change: refine-task requires it word for word for a source change.
- The Choices line about model and family. Fixed: removed; criterion 2 covers it.
Final criteria check: each criterion has one requirement and a check that the branch can run before submission. Criteria 1, 2, 7 fail on the base revision; 3, 4, 8 are regression tests; 5 and 6 guard behavior that only the default can break; 9 and 10 are file and document checks. No post-landing check. Documentation check: the one lasting decision (the core ships and names the default chat persona) goes in the four documents of criterion 10, which only the implementation makes true.

Approved by the user on 2026-12-25 in #371293 (message 3698, "Approve and request implementation"), for "Draft 1 (unapproved), #371293", with the whole file `agents/assistant.md` shown before approval (message 3696); the `description` line was the agent's proposal in that file.
Rejected: a configuration service from `subagents` for the default name: the owner of chat creation names its own definition, as `lineage` does.
Rejected: a new point owned by the core: patterns.md allows it only when several extensions call it.
Rejected: a field on `ultimate.persona-application`: its provider is `workspaces`, in the coding flow.
Rejected: a definition flag like `resident: true`: a new field, parse rules, and a rule for two flags.
Rejected: changing the Telegram clear command (user decision, message 3693).
Refinement review outcome (review of Draft 0 by refinement-review; Draft 1 checked by the agent, no second review): fixture for criteria 1, 3, 6 fixed to `extensionHarness()`; criterion 4 fixed to a fixture without `agents/assistant.md`; branch criterion (8) fixed to a source chat from `conversations.create({})`; Telegram clear: user decision, Non-goals; mechanism and its documentation: user decision 8, criterion 10 records the reason; configure with no `definition` keeps "no change": Approach and criterion 7; existing tests with no `definition`: minor, the implementer updates them; criteria 8 and 9 of Draft 0 merged into criterion 9; review criterion kept because refine-task requires it; the model and family choice line removed, criterion 2 covers it.

Implementation at tip a6a150579 (commits 0996d45d5, a6a150579). Commit messages record the failing and passing runs and the mutation run.

Acceptance evidence:
1. Met. test/assistant-persona.test.ts > "starts a new chat with the built-in assistant persona, its tools and instructions": extensionHarness(), conversations.create({}) gives configuration definition assistant and preset default; tools include branch and remember and exclude workspace; instructions include the persona text. Failed on base 0290a7e7a (definition undefined), passed at a6a150579.
2. Met. test/assistant-persona.test.ts > "gives a new chat with a preset the assistant persona and the preset model": create({ preset: 'deliberate' }) gives assistant with model faux/faux-2 and thinking high. Failed on base, passed at a6a150579.
3. Met. test/assistant-persona.test.ts > "gives a chat created with a null definition no persona and no branch tool": create({ definition: null }) has no definition and no branch tool. Passed on base and at a6a150579.
4. Met. test/ordinary-definition.test.ts > "creates a chat with no persona when no assistant definition is shipped": agentCoreFixture (no agents/assistant.md) create({}) succeeds, configuration.definition is undefined and Profile is undefined. Passed on base (the configuration assertion; the initial Profile expectation was corrected from {} to undefined from the base run) and at a6a150579.
5. Met. test/assistant-persona.test.ts > "keeps the chat persona and selection when Clear conversation starts a fresh chat": subagents clearConversation on a chat with definition: null and model faux/faux-2 gives a fresh chat with no definition, model faux/faux-2 and thinking off; on a helper chat with preset deliberate gives definition helper, preset deliberate, model faux/faux-2 and thinking high. Before the clear fix (definition ?? null), the no-persona case failed with expected 'assistant' to be undefined; passed at a6a150579.
6. Met. test/assistant-persona.test.ts > "removes the persona and branch tool when No persona is chosen on a default chat": create({}), configure({ definition: null }) gives no definition and no branch tool. Passed on base and at a6a150579.
7. Met. test/assistant-persona.test.ts > "keeps the assistant persona when configure changes only the preset": create({}), configure({ preset: 'deliberate' }) keeps definition assistant with preset deliberate and model faux/faux-2. Failed on base, passed at a6a150579.
8. Met. test/ultimate.test.ts > "offers the workflow tools to a branch started from a chat with no definition": source chat conversations.create({}) starts a branch; the branch offers workspace and conclude. Failed on base, passed at a6a150579.
9. Met. test/assistant-persona.test.ts > "ships the assistant definition with the approved fields and instructions": parses agents/assistant.md and checks name assistant, approved description, deferredTools [branch, remember], denyTools [workspace], no tools/model/family/thinking and the exact approved body. Failed on base (file absent), passed at a6a150579.
10. Met. docs updated: extensions/subagents/README.md "Personas", docs/subagents.md "Personas", docs/architecture/conversations-and-branches.md Ordinary chat row, and docs/extensions/channel-host.md create rules state the default assistant persona, definition: null and No persona giving none, user or project assistant.md replacing or an addTools overlay extending it, that the core names it as lineage names coordinator, and that a new chat needs the branch tool. pnpm exec vp fmt --check passed on all four changed Markdown files.
11. Met. Review sections below cover tip a6a150579; the P2 finding is fixed and no P0 to P2 finding remains.

Checks: pnpm exec vp lint, pnpm exec vp check --no-fmt and pnpm exec vp fmt --check passed on the changed TypeScript files; pnpm test --run on test/assistant-persona.test.ts, test/conversation-configuration.test.ts, test/ordinary-definition.test.ts, test/profile-prompt.test.ts, test/channel-host.test.ts, test/fake-channel.test.ts, test/ultimate.test.ts, extensions/lineage/test/definitions.test.ts: 8 files, 63 tests passed. Earlier targeted runs passed: test/agent-core.test.ts, test/extension-enablement.test.ts, test/channel-host-parity.test.ts, test/image-upload.test.ts, extensions/conversations/test/conversations.test.ts, extensions/conversations/test/conversations-summary.test.ts, extensions/threads/test/threads.test.ts, extensions/subagents/test/standing.test.ts, extensions/coding-workflow/test/prompt.test.ts. Mutation run at a6a150579: 16 Killed, 0 Survived, 0 NoCoverage; ignored static server/conversation-configuration.ts:14 (asserted by the two assistant-persona tests) and disabled server/conversation-host.ts:71 (empty fallback by contract).

Review, #374460, range 0290a7e7a440ef964fced03b740166c80d7eef9b..0996d45d58579ee601320f0aa69c0e1256d705f1: NEEDS CHANGES
- [P2] Markdown tables not formatted, docs/architecture/conversations-and-branches.md:11 and docs/extensions/channel-host.md:19: fixed in a6a150579.
- [P3] Odd Array.of constant, server/conversation-host.ts:70: fixed in a6a150579.
- [P3] New chats record preset default, server/conversation-configuration.ts: no change: follows the existing explicit-definition path and criterion 1 asserts it.
Decisions: none

Review follow-up, #374460, range 0996d45d58579ee601320f0aa69c0e1256d705f1..a6a1505798541bcadebae637341646430a6665f7: APPROVED
- [P2] Markdown formatting, docs/architecture/conversations-and-branches.md:11 and docs/extensions/channel-host.md:19: fixed in a6a150579.
- [P3] Odd constant, server/conversation-host.ts:70: fixed in a6a150579.
- Whole range covered: 0290a7e7a440ef964fced03b740166c80d7eef9b..a6a1505798541bcadebae637341646430a6665f7
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-25T19:15:18Z

---

Landing audit #374711 checked a6a1505: passed.
- Criterion 1: met. test/assistant-persona.test.ts > 'starts a new chat with the built-in assistant persona, its tools and instructions' on extensionHarness(): create({}) gives definition assistant, tools branch and remember, no workspace, and the persona instructions. Commit 0996d45d5 records the fail on base 0290a7e7a and the pass at the tip.
- Criterion 2: met. test/assistant-persona.test.ts > 'gives a new chat with a preset the assistant persona and the preset model': create({ preset: 'deliberate' }) gives definition assistant, model faux/faux-2 and thinking high. Commit 0996d45d5 records the fail on base and the pass.
- Criterion 3: met. test/assistant-persona.test.ts > 'gives a chat created with a null definition no persona and no branch tool' checks definition undefined and no branch tool. Commit 0996d45d5 records that it passes on base and at the tip.
- Criterion 4: met. test/ordinary-definition.test.ts > 'creates a chat with no persona when no assistant definition is shipped' uses agentCoreFixture, which copies no agents/assistant.md, and asserts create({}) succeeds with definition undefined. Commit 0996d45d5 records the pass.
- Criterion 5: met. test/assistant-persona.test.ts > 'keeps the chat persona and selection when Clear conversation starts a fresh chat' calls the subagents clearConversation action for a chat with definition null and for a chat with definition helper, and checks the fresh configurations. Commit 0996d45d5 records that the no-persona case failed before the clear fix and passed after it.
- Criterion 6: met. test/assistant-persona.test.ts > 'removes the persona and branch tool when No persona is chosen on a default chat': create({}) then configure({ definition: null }) gives no definition and no branch tool. Commit 0996d45d5 records the pass.
- Criterion 7: met. test/assistant-persona.test.ts > 'keeps the assistant persona when configure changes only the preset': create({}) then configure({ preset: 'deliberate' }) keeps definition assistant. Commit 0996d45d5 records the fail on base and the pass.
- Criterion 8: met. test/ultimate.test.ts > 'offers the workflow tools to a branch started from a chat with no definition' starts a branch from conversations.create({}) and asserts the branch offers workspace and conclude. Commit 0996d45d5 records the fail on base and the pass at the tip.
- Criterion 9: met. test/assistant-persona.test.ts > 'ships the assistant definition with the approved fields and instructions' parses agents/assistant.md and asserts name assistant, the approved description, deferredTools [branch, remember], denyTools [workspace], no tools, model, family or thinking, and the exact approved body. Commit 0996d45d5 records the fail on base and the pass.
- Criterion 10: met. The changed sections in extensions/subagents/README.md, docs/subagents.md, docs/architecture/conversations-and-branches.md and docs/extensions/channel-host.md each state the default assistant persona, that definition: null and No persona give none, that a user or project assistant.md replaces or extends it, that the core names it as lineage names coordinator, and that a new chat needs the branch tool.
- Criterion 11: met. Review #374460 on 0290a7e7a..0996d45d5 and its follow-up on 0996d45d5..a6a150579 together cover the tip. The P2 finding is fixed in a6a150579, which is in target..tip, and no P0 or P1 finding exists.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 1cdfa28f281065584864dc838480bea1aaebff92 on ulti-agent-main (#24069), 3 commits.

A new ordinary chat with no definition now starts with the built-in assistant persona from agents/assistant.md, with the branch and remember tools and without workspace. Clear conversation in subagents passes null when a chat has no persona, so that chat stays without one. Fast tests on the harness prove criteria 1 to 9, the four documents state the default for criterion 10, and the recorded review covers the tip a6a150579 with its P2 finding fixed. The lander has not yet run the full checks and the landing.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-169
title: >-
  Add a codemode action kind to automations that runs a script in a background
  context conversation
status: Done
assignee: []
created_date: '2026-12-18T23:42:45Z'
updated_date: '2026-12-19T11:39:06Z'
labels:
  - automations
  - codemode
  - extension
dependencies: []
type: epic
ordinal: 202000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, in conversation #313018:

"Another action I have been floating is a code mode action. So you could write a short script and it will run with the same approach as code mode. So it's an in-between. It's a script but it's running inside Ultimate. So it would have all the capabilities of Ultimate of like creating events and maybe even triggering branches, etc."

"If we went this way we wouldn't even need to separate it, right? We could just write a single automation that does the check and then triggers a branch or even creates [the task], because in the end the original goal was to create a backlog task and start the refinement, so the automation could do all that itself in code."

"The new code mode action can have that shallow conversation that we have discussed to have that as the context." The user also suggested that the action selects the family or the standing agent that it acts on behalf of.

The first use is the Pi release check of ULT-168, "Receive webhooks as events and start a Pi upgrade refinement from a script check": one automation checks the seven `@earendil-works/*` packages, creates the `To refine` task and starts its refinement branch.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

An automation today can run a shell command (`script`) or start a model conversation (`conversation`). A check that must act inside Ultimate, such as the Pi release check that creates a ledger task and starts its refinement, needs either a model run on every fire or a path into Ultimate that does not exist.

**Why:** the user's words: "It's a script but it's running inside Ultimate. So it would have all the capabilities of Ultimate", and "the automation could do all that itself in code." Success: one automation checks, creates the task and starts the refinement, with no model run when nothing qualifies.

### Outcome

An automation runs a codemode script in a background context conversation, and the script can create a task and start a branch that reports to a standing agent.

### Children

In order. Each child can land and work alone.

1. ULT-169.1, Run a codemode script as an automation action in a background context conversation: an automation runs a script with the tools of a selected agent definition, makes no model call, and records the result on its run.
2. ULT-169.2, Let an automation script start a branch with a standing agent as its starter: the Pi check script creates the task and starts its refinement branch, which reports to @ultimate. Waits on: ULT-169.1.

**Why this cut:** the work holds two concerns in different modules. Child 1 is the run mechanism (a context conversation, a `ToolTask` with a `Pi upstream:` marker). Child 2 is the branch start in `lineage` and a decision on the user-only rule of `startBranch`. Child 1 is useful alone: a script can call `backlog.createTask` and `automations.run`.

### Non-goals

- Do not build the webhook receiver; ULT-168 keeps it.
- Do not add event emission from scripts.
- Do not change the `script` or `conversation` action kinds.
- Do not create the Pi release check automation record in this epic; it is configuration after ULT-169.2 lands.

### Decisions

1. Where the script runs: in a shallow background conversation created for the run, with a selected definition, that nobody talks to. Rejected: a standing agent's conversation as the context, because the script's calls would fill its chat and share its `store`. [user]
2. One automation does the whole job, with no separate event step. [user]
3. Split into an epic with two children. Rejected: one task, because the two concerns sit in different modules and the user-only decision deserves its own refinement. [user]

### Documentation

- ULT-169.1: a row in "Kinds of conversation" in `docs/architecture/conversations-and-branches.md`, and an entry in `docs/pi-upstream.md` with a `Pi upstream:` marker.
- ULT-169.2: who may start a branch without the user, and the starter rule, in `extensions/lineage/README.md`.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Findings from conversation #313018, 2026-12-18 (not decisions)

Codemode needs a conversation:
- `extensions/codemode/server.ts` takes its tools from `api.agent(context)`. Each tool call runs with that conversation's tool context (ID, folder, durable task, memo). `ultimate.action` acts for that conversation, and `store` is the conversation document `codemode.store`.
- An automation action has no conversation. The tool list comes from an agent definition (`tools`); a model family only selects a model.

Pi Durable (`pi-durable/dist/harness/tool.d.ts`, `generation.js`):
- Only a `ToolTask` builds a `ToolExecutionApi`. Its input is `kind: "model"` (a call in an assistant entry) or `kind: "nested"` (a call from a running tool). There is no input for a call that code starts.
- `ToolTask`, `AssistantEntry`, `tx.appendEntry` and `tx.createTask` are public. The action can create the context conversation (as the `conversation` action does with `SubagentsApi.createChild`), append an assistant entry with one `codemode` call, and create `ToolTask` with `{ kind: "model", assistant, callId }` owned by the automation's task, as `createToolTask` in `generation.js` does.
- Risks: this use is outside the documented use of `ToolTask`, so a Pi upgrade can break it. Readers of run state (`pi.live`, watchdog) may expect a model run; not tested. The context conversation must refuse every input, as the lander does.
- Other options: run the QuickJS sandbox in the action with `ultimate.*` only and new host functions, no `tools.*`; or ask Pi upstream for a way to run a tool call with no model.

Branch start (`extensions/lineage/branch.ts`, `api.ts`):
- The `branch` tool records the caller as the starter and forks at the entry before the assistant entry of its call. From a context conversation that refuses input, the report has no reader, and the fork point can be missing.
- `LineageApi.start` takes `from`, `starter`, `text`, `title` and `settings`. The action can expose one function on it with @ultimate as the starter and `settings: { task }`. `startBranch` is user-only, so codemode cannot call it.

Actions a script can call today: `automations.run`, `backlog.board`, `backlog.createTask`. `lineage.startBranch` and `threads.start` are user-only. No action emits an event.

Open points: one context conversation per run or per automation; how the script gets tools; the duplicate check (for example a task for the release on the board); what happens when the server stops in the middle of a script (codemode does not run it again).

Refinement in progress, #313018: the user chose on 2026-12-18 to refine this task in chat #313018 instead of a separate refinement branch (answer to message 3045). Effects: a lasting decision that needs a document goes in the Files list with a criterion, because this chat cannot land a document; "Approve and implement here" is not offered.

Refinement in progress, #313018: the user decided on 2026-12-18 to split ULT-169 into an epic with two children (answer to message 3047): 1. Run a codemode script as an automation action in a background context conversation; 2. Let an automation script start a branch with a standing agent as its starter, which depends on child 1. Reason for the cut: running the script and the branch start with its user-only decision are separate concerns, and each child lands and works alone.

Draft 1 (unapproved), #313018: epic plan

### Problem

An automation today can run a shell command (`script`) or start a model conversation (`conversation`). A check that must act inside Ultimate, such as the Pi release check that creates a ledger task and starts its refinement, needs either a model run on every fire or a path into Ultimate that does not exist.

**Why:** the user's words: "It's a script but it's running inside Ultimate. So it would have all the capabilities of Ultimate", and "the automation could do all that itself in code." Success: one automation checks, creates the task and starts the refinement, with no model run when nothing qualifies.

### Outcome

An automation runs a codemode script in a background context conversation, and the script can create a task and start a branch that reports to a standing agent.

### Children

In order. Each child can land and work alone.

1. Run a codemode script as an automation action in a background context conversation: an automation runs a script with the tools of a selected agent definition, makes no model call, and records the result on its run.
2. Let an automation script start a branch with a standing agent as its starter: the Pi check script creates the task and starts its refinement branch, which reports to @ultimate. Waits on: child 1.

**Why this cut:** the work holds two concerns in different modules. Child 1 is the run mechanism (automations or codemode, a context conversation, a `ToolTask` with a `Pi upstream:` marker). Child 2 is the branch start in `lineage` and a decision on the user-only rule of `startBranch`. Child 1 is useful alone: a script can call `backlog.createTask` and `automations.run`.

### Non-goals

- Do not build the webhook receiver; ULT-168, "Receive webhooks as events and start a Pi upgrade refinement from a script check", keeps it.
- Do not add event emission from scripts.
- Do not change the `script` or `conversation` action kinds.
- Do not create the Pi release check automation record in this epic; it is configuration after child 2 lands.

### Decisions

1. Where the script runs: in a shallow background conversation created for the run, with a selected definition, that nobody talks to. Rejected: a standing agent's conversation as the context, because the script's calls would fill its chat and share its `store`. [user]
2. One automation does the whole job, with no separate event step. [user]
3. Split into an epic with two children. Rejected: one task, because the two concerns sit in different modules and the user-only decision deserves its own refinement. [user]

### Documentation check

- The new kind of conversation needs a row in "Kinds of conversation" in `docs/architecture/conversations-and-branches.md`: child 1's Files list and a criterion.
- The `ToolTask` use needs an entry in `docs/pi-upstream.md` and a `Pi upstream:` marker: child 1.
- Who may start a branch without the user, and the starter rule: `extensions/lineage/README.md` in child 2.
- No document is true before the implementation, so this refinement lands none.

Refinement review: skipped, as `references/epics.md` says for an epic, which has no criteria. Each child gets its own review.

Approved by the user on 2026-12-18 in #313018 (answer to message 3049, "Approve and refine the first child here"), draft label "Draft 1 (unapproved), #313018". Rejected: one task instead of an epic: the two concerns sit in different modules. Rejected: a standing agent's conversation as the script's context: its chat and `store` would fill with the script's calls. Children: ULT-169.1, ULT-169.2 (waits on ULT-169.1).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed after both children reached Done.

- ULT-169.1, "Run a codemode script as an automation action in a background context conversation", landed as d9649f8 on ulti-agent-main (#24069) and added the built-in `codemode` automation action kind, its tests, and its documentation.
- ULT-169.2, "Let an automation script start a branch with a standing agent as its starter", landed as 376835f on ulti-agent-main (#24069). The `branch` tool now takes an optional `starter` field with the `@name` of a standing agent.

The epic has no branch of its own. The Pi release check automation is configuration after this epic and is not part of it.
<!-- SECTION:FINAL_SUMMARY:END -->

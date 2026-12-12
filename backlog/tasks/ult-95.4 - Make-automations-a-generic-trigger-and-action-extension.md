---
id: ULT-95.4
title: Make automations a generic trigger and action extension
status: To refine
assignee: []
created_date: '2026-12-12T01:44:06Z'
updated_date: '2026-12-12T12:05:40Z'
labels: []
milestone: m-7
dependencies:
  - ULT-95.6
parent_task_id: ULT-95
type: feature
ordinal: 115000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Keep automations generic and simple: a durable trigger, an optional condition, then a durable action. Supply Schedule and Event triggers initially. Support actions that send a prompt to an existing conversation, start a new conversation, or run a supplied script. Let other extensions provide extra triggers and actions through extension points. Keep feature-specific behavior out of the base automation extension. Remove the built-in watcher-agent workflow and other feature-specific behavior from the base extension; extensions can supply that behavior if needed.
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
## Research for refinement

- User decision in conversation #124345: use a durable trigger, an optional condition, and a durable action. Start with Schedule and Event triggers. Keep the ability to send a prompt to an existing conversation, start a new conversation, or run a script. Let extensions provide additional triggers and actions. Keep feature policy out of the base automation extension.
- Upstream reference, not the target: [Automations rebuild](https://github.com/HazAT/ultimate/commit/4e4e4ed62), [v2 automation contract](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/automations/README.md), [v2 plan, step 4](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md), and [migration skill](https://github.com/HazAT/ultimate/blob/5e8abb3d2/skills/migrate-to-v2/SKILL.md). Upstream keeps Schedule, Event, and Context triggers. Its only action wakes existing conversations. It removes automatic creation of prompt-run conversations, supervised scripts, watcher agents, and their repair and escalation behavior. Its guide recommends external timers for old scripts. Our task retains new-conversation and script actions, so do not copy that removal or migration policy.
- Our [current automation contract](../../extensions/automations/README.md) documents prompt-run conversations, subscribed conversations, the supervised `ask` script path, and project manifests. Separate the generic start-conversation action from the old prompt-run workflow. Decide the handling of current records and manifests during refinement. A condition that tests whether an action can run is separate from a Context trigger. Context is not one of the initial triggers the user named.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md) and the parent repository's `plans/agent-core-decoupling.md`: reuse Pi Durable and the existing extension host. Do not put feature policy in the host, require a coding coordinator, or add a second scheduler or store. The provider for each initial action and the contract for recovery still need refinement.
- Overlap: ULT-59, Let an automation start its work in a chosen folder. This task does not add a folder picker or change ULT-59's status.
<!-- SECTION:NOTES:END -->

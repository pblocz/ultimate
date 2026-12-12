---
id: ULT-95.11
title: Remove debug and document how to read the trace and event log
status: To refine
assignee: []
created_date: '2026-12-12T03:00:18Z'
updated_date: '2026-12-12T03:00:26Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 123000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove the `debug` extension and its tool, which five calls used only for the `events` query. Document the alternatives in the self maintenance skill: durable events through the System extension's `stream` action, recorded calls through `ultimate.trace()`, the task graph through `ultimate.taskGraph()`, and extension contracts through `ultimate.catalogue()`, `ultimate.apis()` and `ultimate.api(name)`. Remove `debug` from @ultimate's tool list.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `extensions/debug/` is deleted, and no built-in extension, agent definition, skill or doc names the `debug` tool.
- [ ] #2 `@ultimate`'s definition no longer lists `debug`, and no other agent definition lists it.
- [ ] #3 `extensions/self/skills/maintain-ultimate/SKILL.md` names the replacements: the System extension's `stream` action for durable events, `ultimate.trace()` and `ultimate.traceTree()` for recorded calls, `ultimate.taskGraph()` for live work, and `ultimate.catalogue()`, `ultimate.apis()` and `ultimate.api(name)` for extension contracts.
- [ ] #4 `pnpm check` passes.
<!-- AC:END -->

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

- User decision in conversation #124345: remove `debug` and document the alternative in the self maintenance skill.
- **Use:** 5 calls in 2 conversations, all with `call: "events"`. #45452 asked for `workspaces.check` and `workspaces.landed` while investigating why no checks ran after a landing, then `ultimate.notice` and `notice` while hunting the right event name. #102462 asked for `workspaces.landed`, `workspaces.submitted` and `workspaces.landing-failed`. Our fork defines only `workspaces.landed` of those names, so most queries proved the absence of an event. `trace`, `reactors`, `catalogue`, `apis` and `api` were never called.
- **Alternatives that work today:** `ultimate.action('system', 'stream', { sources: ['event'], limit })` returns event rows with name, summary, conversation and trace id; it is the System extension's action, and System is enabled here. `ultimate.trace()` and `ultimate.traceTree()` cover calls and call trees. `ultimate.taskGraph()` covers live work. `ultimate.catalogue()`, `ultimate.apis()` and `ultimate.api(name)` cover extension contracts. There is no dedicated codemode method for durable events.
- **Code boundary:** delete `extensions/debug/` (server tool, README, tests). Remove the `debug` entry at `extensions/supercoordinator/agents/ultimate.md:11`. Rewrite the sentence at `extensions/self/skills/maintain-ultimate/SKILL.md:27` that says "If `debug` is available, use the relevant events, failures, or trace." Check the settings files and the docs for the name after removal. Upstream removed `debug` in [step 8](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md) and tells agents to use Codemode; its [System surface](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/system/README.md) provides the same stream.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md): the System extension owns the event log and trace reads. Do not add a new codemode method or another extension for them.
<!-- SECTION:NOTES:END -->

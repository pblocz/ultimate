---
id: ULT-95.11
title: Remove debug and document how to read the trace and event log
status: Done
assignee: []
created_date: '2026-12-12T03:00:18Z'
updated_date: '2026-12-12T03:39:10Z'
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
- [x] #1 `extensions/debug/` is deleted, and no extension, agent definition, skill, doc or test names the `debug` tool. Check: `git ls-files extensions/debug` is empty, and `grep -rnw debug` over the repository, without `node_modules/` and `backlog/`, finds only the word in prose and the logger method `debug() {}` in `extensions/telegram/server.ts`.
- [x] #2 The definition of `@ultimate` no longer lists `debug`, and no other agent definition lists it. Check: read `extensions/supercoordinator/agents/ultimate.md`, and run `pnpm test test/ultimate.test.ts`.
- [x] #3 The maintenance skill names the four replacements and the path that joins them, states that a failed reactor run is a row with `ok: false` whose summary names the event id, and states that a cursor and lag are not readable. Check: read the skill.
- [x] #4 `docs/extensions/introspection.md` no longer names the `debug` tool or `extensions/debug/README.md`, and does not describe `ultimate.action` as write-only. Check: read the doc.
- [x] #5 The `apiSummary` cases run in their new place. Check: `pnpm test test/api-files.test.ts`.
- [x] #6 The two updated fixtures pass. Check: `pnpm test extensions/coding-workflow/` and `pnpm test extensions/subagents/`.
- [x] #7 `pnpm check` passes.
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

`debug` is a read-only tool that only `@ultimate` gets: it is deferred, so no other agent receives it. Five recorded calls used it, all for its `events` query, and the same data is readable today through `codemode` and the System extension. The tool costs an extension folder with a server tool, a README and four tests, and it teaches a second way to read what the trace and the event log already hold. The maintenance skill tells an agent to use it, so the two must change together.

**Why:** the v2 refactor (ULT-95 "v2 refactor") removes what the fork does not use. Success: the tool is gone, and the maintenance skill tells an agent which reads replace it.

### Outcome

`debug` no longer exists. `@ultimate` inspects the running system through codemode's `ultimate.*` reads and the System extension's `stream` action, and `extensions/self/skills/maintain-ultimate/SKILL.md` says how.

### Approach

Delete `extensions/debug/`. Remove `debug` from the tool list in `extensions/supercoordinator/agents/ultimate.md`. Replace the sentence in the maintenance skill that offers `debug`, under "Diagnose, update, and restart", with a short passage that names each replacement with one example call:

- the System extension's `stream` action, through `ultimate.action('system', 'stream', …)`: durable events, failed calls and reactor runs in one list. A failed reactor row carries `ok: false` (`errors: true` keeps failures only), and its summary names the event id it failed on (`beta.pinged → gamma  {"event":42}`). That event stays pending and is retried. A reactor's cursor and lag are not readable by an agent.
- `ultimate.trace()` and `ultimate.traceTree(id)`: recorded calls, and one call tree.
- `ultimate.taskGraph()`: live work.
- `ultimate.catalogue()`, `ultimate.apis()` and `ultimate.api(name)`: extension contracts.
- the path that joins them: take a row's `trace` in the stream, then read its tree.

The filters and the row shape stay in `extensions/system/README.md`, and the trace details stay in `docs/extensions/introspection.md`; the skill links to both instead of repeating them, as `self-docs` requires.

`docs/extensions/introspection.md` loses its pointer to `extensions/debug/README.md`, and stops calling `ultimate.action` "its one write", because the System stream is a read that goes through it.

Two tests in `test/ultimate.test.ts` use `debug` as the example of a deferred tool that `addTools` loads; another deferred tool takes its place. The `apiSummary` unit test cases move from the deleted debug test folder into `test/api-files.test.ts`, because the `api.ts` lint rule depends on `apiSummary`. The two fixtures that use `debug` as an arbitrary `addTools` name get a tool name that exists.

### Scope

**Size:** small change: one folder deleted, six files edited, one test file added.

**Non-goals:**
- Do not add a reactor read to the System extension.
- Do not change the System extension, `codemode` or `lib/api-files.ts`.
- Do not rewrite the rest of the maintenance skill.

**Files:**
- `extensions/debug/`: deleted (server tool, README, tests).
- `extensions/supercoordinator/agents/ultimate.md`: remove `debug` from the tool list.
- `extensions/self/skills/maintain-ultimate/SKILL.md`: the new passage.
- `docs/extensions/introspection.md`: the two sentences.
- `test/ultimate.test.ts`: the `debug` assertions and the deferred-tool example.
- `extensions/coding-workflow/test/definitions.test.ts` and `extensions/subagents/test/subagents.test.ts`: the `debug` name in `addTools`.
- `test/api-files.test.ts`: new, the `apiSummary` cases moved here.

**Related tasks:**
- ULT-95.1 "Remove unused extensions": edits the same `test/ultimate.test.ts` fixture, which disables and enables extensions there. Either task can go first, so no dependency.

### Decisions

1. How reactor state is read after the removal: through the trace and the stream only; a reactor's cursor and lag are not readable by an agent. [user] Rejected: a `reactors` action on the System extension, because it adds code and a test to a second extension and upstream gives agents no reactor read either; and keeping `debug` for that one query, because it keeps the tool that the task removes.
2. The two test fixtures that use `debug` as an arbitrary tool name change to a name that exists. [user]

### Choices I made

- The `apiSummary` cases move to `test/api-files.test.ts`: the `api.ts` lint rule reads that helper, so its multi-line first sentence would otherwise be untested.
- The skill names the reads and gives one example call each, and links to the stream README and the introspection doc for filters and shapes, following `self-docs`.
- `docs/extensions/introspection.md` gains no agent-facing section; the diagnosis path lives in the skill.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Research for refinement

- User decision in conversation #124345: remove `debug` and document the alternative in the self maintenance skill.
- **Use:** 5 calls in 2 conversations, all with `call: "events"`. #45452 asked for `workspaces.check` and `workspaces.landed` while investigating why no checks ran after a landing, then `ultimate.notice` and `notice` while hunting the right event name. #102462 asked for `workspaces.landed`, `workspaces.submitted` and `workspaces.landing-failed`. Our fork defines only `workspaces.landed` of those names, so most queries proved the absence of an event. `trace`, `reactors`, `catalogue`, `apis` and `api` were never called.
- **Alternatives that work today:** `ultimate.action('system', 'stream', { sources: ['event'], limit })` returns event rows with name, summary, conversation and trace id; it is the System extension's action, and System is enabled here. `ultimate.trace()` and `ultimate.traceTree()` cover calls and call trees. `ultimate.taskGraph()` covers live work. `ultimate.catalogue()`, `ultimate.apis()` and `ultimate.api(name)` cover extension contracts. There is no dedicated codemode method for durable events.
- **Code boundary:** delete `extensions/debug/` (server tool, README, tests). Remove the `debug` entry at `extensions/supercoordinator/agents/ultimate.md:11`. Rewrite the sentence at `extensions/self/skills/maintain-ultimate/SKILL.md:27` that says "If `debug` is available, use the relevant events, failures, or trace." Check the settings files and the docs for the name after removal. Upstream removed `debug` in [step 8](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md) and tells agents to use Codemode; its [System surface](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/system/README.md) provides the same stream.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md): the System extension owns the event log and trace reads. Do not add a new codemode method or another extension for them.

## Approved for implementation

Approved by the user on 2026-12-12 in #130490, after two questions: how reactor state is read once `debug` is gone, and whether the two test fixtures that use `debug` as an arbitrary tool name change.

- Rejected: a `reactors` action on the System extension: it adds code and a test to a second extension, and upstream gives agents no reactor read either.
- Rejected: keeping `debug` for the reactor query only: it keeps the tool that the task removes.

Upstream check: at `5e8abb3d2` upstream has no `debug` extension. Its v2 plan step "Keep only System" says agents read `ultimate.trace`, `taskGraph` and `catalogue` in codemode instead, and no agent definition names a `debug` tool.

Correction from the refinement review: a failed reactor row carries `ok: false`; `errors: true` is the filter, not a row field. The event a reactor failed on stays pending and is retried, so later events still take the top of the stream; the row's summary names the event id.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 001eca64a2287064a6b85f9eaa49fd339f8a3f8b on main (#30170), 2 commits.

The work deletes extensions/debug/ with its server tool, README and tests, and removes `debug` from @ultimate's tool list. The maintenance skill now names the reads that replace the tool: the System extension's `stream` action for durable events, failed calls and reactor runs, `ultimate.trace` and `ultimate.traceTree`, `ultimate.taskGraph`, and `ultimate.catalogue`, `ultimate.apis` and `ultimate.api(name)`; it also states the path that joins them, the reactor row with `ok: false` that names its event id, and that a reactor's cursor and lag are not readable. docs/extensions/introspection.md loses its pointer to the deleted README and no longer calls `ultimate.action` a write-only call. The apiSummary cases moved to test/api-files.test.ts, and the fixtures that used `debug` as an arbitrary addTools name now use `todo` and `recall`. The branch reports `pnpm test test/ultimate.test.ts` (17 tests), `pnpm test test/api-files.test.ts` (1 test), `pnpm test extensions/coding-workflow/` (21 tests), `pnpm test extensions/subagents/` (80 tests) and `pnpm check` with exit 0. Limits: the criterion 1 grep also matches the npm package `debug` in pnpm-lock.yaml, which the dependency tree requires and the branch reports; no extension, agent, skill, doc or test names the tool. The parent tip commit only moves the src pointer to 05147b62e. Nothing has landed or been pushed.
<!-- SECTION:FINAL_SUMMARY:END -->

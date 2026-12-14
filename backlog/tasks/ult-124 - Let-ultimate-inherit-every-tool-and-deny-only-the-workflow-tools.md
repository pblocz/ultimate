---
id: ULT-124
title: Let @ultimate inherit every tool and deny only the workflow tools
status: To implement
assignee: []
created_date: '2026-12-14T12:30:34Z'
updated_date: '2026-12-14T13:08:55Z'
labels: []
milestone: m-4
dependencies: []
ordinal: 156000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
### Problem

The user: remove the `tools` list from the shipped `@ultimate` definition and add `denyTools` for `workspace`, `conclude` and `subagent`, "the things that might conflict with the workflow".

`@ultimate` (`extensions/supercoordinator/agents/ultimate.md`) has an allow list of tools, so it does not get a tool that a new extension adds. That is how it missed the `backlog` tool. A definition with no `tools` list already inherits every tool, and `denyTools` already removes tools (`lib/agents.ts`). Claude Code and GitHub Copilot use the same model.

A definition with no list cannot load a deferred tool today. The model gets a deferred tool (`branch`, `compact`, `remember`, `conclude`) only when the definition names it, and a base definition cannot use `addTools`, because that field marks an overlay. Without a fix, `@ultimate` would lose `branch`, `compact` and `remember`.

This task replaces ULT-17, "Let an agent be open or closed to extension tools", and ULT-122, "Add an open or closed switch to the Agents panel". The user chose this approach in #207312.

### Outcome

`@ultimate` has no `tools` list. It gets every tool of the enabled extensions except `workspace`, `conclude` and `subagent`, and it loads the deferred tools `branch`, `compact` and `remember`. A new extension tool reaches `@ultimate` with no edit to its definition.

### Approach

- A definition gets a new optional field, `deferredTools`: the deferred tools that it loads. It uses the path in `lib/agents.ts` that overlays already use to load deferred tools for a definition with no list.
- When the definition also has a `tools` list, the `deferredTools` names join that list. An overlay's `deferredTools` joins the base's list, as `denyTools` does.
- The `@ultimate` file drops `tools`, and adds `deferredTools: [branch, compact, remember]` and `denyTools: [workspace, conclude, subagent]`.
- The serializer and the save action keep `deferredTools`, so a save from the Agents panel does not drop it. The panel gets no new field.
- Check when the running `@ultimate` conversation receives the new tool set, and report it.

### Scope

**Non-goals:**
- No panel field for `deferredTools`.
- No change to the other shipped definitions.
- No edit to the user's overlay `~/.ultimate/agents/ultimate.md`, where `addTools: [ddgs_search, ddgs_extract, backlog]` becomes redundant.
- No change to what `deferred` means.
- ULT-123, "Make the branch start apply the coordinator definition's tools list", stays separate.

**Files:**
- `lib/agents.ts`
- `extensions/supercoordinator/agents/ultimate.md`
- `extensions/subagents/`: `server.ts`, `definitions.tsx`, `refs.ts` if the save type needs it, `README.md`, tests
- `docs/subagents.md`
- `test/ultimate.test.ts`
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A definition with no `tools` list and `deferredTools: [x]` offers every parent tool that `denyTools` does not remove, loads the deferred tool `x`, and does not load a deferred tool that it does not name. Check: a fast test of `definitionAgent`.
- [ ] #2 With a `tools` list, a name in `deferredTools` is offered and loaded, as when `tools` names it. An overlay's `deferredTools` joins the base's list. Check: fast tests.
- [ ] #3 A `deferredTools` value that is not a list of names fails to parse, with a message that names the field. Check: a fast test.
- [ ] #4 The shipped `@ultimate` file has no `tools` list. The standing `@ultimate` offers `backlog`, `branch`, `compact` and `remember`, and does not offer `workspace`, `conclude` or `subagent`. Check: `pnpm test --run test/ultimate.test.ts`, with the assertion changed to match.
- [ ] #5 A save from the Agents panel keeps `deferredTools`, and a reread shows the same list. Check: a fast test under `extensions/subagents/test/`.
- [ ] #6 `extensions/subagents/README.md` and `docs/subagents.md` describe `deferredTools`. Check: read both documents.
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
Refinement in #207312, with the user's confirmed exception: no refinement branch and no refinement review (answer to message 2250).

User decisions:
- Remove the `tools` list from `@ultimate` and deny `workspace`, `conclude` and `subagent` (answer to message 2243).
- A new field names the deferred tools that a definition loads, in addition to `denyTools`; its name is `deferredTools` (answer to message 2250).

Approved by the user on the approval card in #207312 (answer to message 2252).
<!-- SECTION:NOTES:END -->

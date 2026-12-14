---
id: ULT-126
title: Give the Agents panel controls for the deferred and denied tools
status: To refine
assignee: []
created_date: '2026-12-14T14:45:21Z'
updated_date: '2026-12-14T15:40:32Z'
labels:
  - ui
  - agents
  - tools
milestone: m-4
dependencies: []
priority: medium
ordinal: 158000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "is there an UI for that deferred tools?"

There is none: `deferredTools` and `denyTools` exist only in a definition's frontmatter, and the Agents panel keeps them as read. The user asked to create this task and to start a branch for it.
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
Refinement in progress, #217576.

Facts checked at 49e335dbb (main). The create call of this task carried these facts, but the task held no notes; they are recorded here:

- `extensions/subagents/definitions.tsx`: the dialog form edits `tools` with `ToolsField`. `Draft` holds `denyTools: string[]` as "Kept as read: the form has no control for it, and a save must not drop it" and writes it back unchanged with `fieldsOf`. `deferredTools` is not in `Draft`.
- `extensions/subagents/server.ts`: `saveDefinition` copies `existing?.deferredTools` into the fields, so a panel save keeps the list. The `definitions` action sends the root conversation's tools merged from `main.tools` and `main.deferred` as `{name, description}`, without a mark for a deferred tool.
- `extensions/subagents/refs.ts`: the `Definition` read type has both `deferredTools` and `denyTools`; `DefinitionFields` has `denyTools` but not `deferredTools`.
- `lib/agents.ts`: `serializeDefinition` writes both fields. `saveOverlay` writes the form's additions over the base: `deferredTools` is the form's list minus the base's (an empty list included); `denyTools` is the form's list minus the base's; a save that drops a base deny entry throws "An overlay cannot allow <names> again: edit <base>, or Duplicate <name>". An overlay can add to the base lists but cannot remove an entry the base sets.
- What the fields mean, from `docs/subagents.md`: `deferredTools` names the deferred tools the definition loads; with a `tools` list a name here is offered as if the list named it, and without a list it is the only way a deferred tool loads (apart from an overlay's `addTools`). `denyTools` removes names from the explicit list or the inherited tools; unknown names are ignored.
- Today the main conversation has 19 ordinary tools and 4 deferred tools (`compact`, `remember`, `branch`, `conclude`). With "inherit all" on, the Tools grid is disabled and shows all tools ticked, `subagent` excepted. So it shows a deferred tool ticked, although the definition does not load it, and it shows `workspace` ticked for `ultimate`, although `denyTools` removes it.
- The Agents panel is the Settings page's **Agents & model families** section; the controls go in its definition dialog (`definitions.tsx`).

Decision [user], answer to message 2276 in #217576: the form gets three checklists, one per frontmatter field:
- **Tools**: the ordinary tools of the main conversation (19 today); "inherit all" and the existing behavior stay. A denied tool shows unticked.
- **Deferred tools**: the deferred tools of the main conversation (4 today), ticked from `deferredTools`. Deferred tools leave the Tools list.
- **Denied tools**: every tool of the main conversation, ticked from `denyTools`.

Rejected: one Tools list that holds the ordinary tools and the deferred tools under a divider, with an unticked box meaning denied. The user chose the separate checklists because each field of the file then has its own control, and an unticked box has one meaning.

Refinement in progress, #217576.

Decision [user], answer to message 2280: the three checklists stay (answer to message 2276), and the Denied tools control depends on `inherit all`:
- With `inherit all` on (no `tools` list in the file), the agent gets all tools, and Denied tools shows to remove tools from it. Denied tools are unticked in the Tools list.
- With `inherit all` off, the `tools` list is a closed list that names the tools the agent gets, so Denied tools is hidden.
- Deferred tools always shows, with the switch on or off: the deferred tools are their own thing.

This replaces the earlier decision (answer to message 2276) where Denied tools was always shown.

The user's question, "does this sound correct?", is right for the normal case. One exception exists: with a `tools` list, `denyTools` still removes a tool that the definition gets without naming it. `definitionAgent` grants `agent_message` to a definition whose list names `branch` or `subagent` (`lib/agents.ts`).

Draft choices (not user decisions):
- With `inherit all` off, a `denyTools` list that a file already has stays as read, and a save keeps it. The hidden control does not drop the list. The reason is the `agent_message` grant above.
- The field order under Tools is: Deferred tools, then Denied tools.
<!-- SECTION:NOTES:END -->

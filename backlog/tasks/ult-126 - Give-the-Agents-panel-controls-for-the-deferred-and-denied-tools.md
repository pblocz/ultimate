---
id: ULT-126
title: Give the Agents panel controls for the deferred and denied tools
status: To refine
assignee: []
created_date: '2026-12-14T14:45:21Z'
updated_date: '2026-12-14T16:07:20Z'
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

Refinement in progress, #217576.

Refinement review (subagent `refinement-review`, openai-codex/gpt-6.2-sol, on the draft in /home/node/refine/ult-126/draft.md). No finding asked for less detail; no criterion needed a post-landing check.

- Criterion 4 (evidence): a save test that hands the lists to the server can pass while the checkboxes do not reach Save. Fixed in the draft: the check now has a form test that changes the checkboxes and reads the Save request, a save-action test over temporary files, and the case of the last deferred tool unticked (`[]` clears the list, an omitted field keeps it).
- Criteria 1 to 3 (evidence): assert the complete rows of each list, ticked and unticked, and turn the `inherit all` switch to show that Denied tools disappears while Deferred tools stays. Fixed in the draft.
- Criteria 6 and 7 (evidence): the overlay tests start with an overlay that has no `deferredTools`, and check that neither file changes when a refusal fails. Fixed in the draft; the deferred refusal has its own case beside the existing deny message.
- Criterion 5 (evidence): the check now drives the form, changes an unrelated field and reads `denyTools` in the Save request while the control is hidden. Fixed in the draft.
- Criterion 8 (evidence): the check now asserts that the unknown row starts ticked, stays in the Save request after an unrelated edit, and leaves it when unticked. Fixed in the draft.
- Documentation gap (README): the README criterion did not say that a hidden deny list still applies and Save keeps it. Fixed in the draft criterion 9 (draft fix).
- Deferred name in a `tools` list: the first draft moved it to `deferredTools` on save, and `saveOverlay` refuses to remove a name from the base's `tools` list, so an overlay save would fail. Fixed in the draft: the name stays in `tools` and shows ticked in Deferred tools; an overlay save still refuses to remove it from the base `tools` list (draft fix).
- `inherit all` switched off while a deny list is in effect: the draft did not say what happens. Fixed in the draft: the deny list stays in the draft across the switch; a denied tool shows unticked in Tools and ticking it there removes the deny entry (draft fix).
- Deferred tools via an overlay's `addTools`: the mock's hint said Deferred tools is the only way to load a deferred tool without a `tools` list, which is false for an overlay's `addTools`. Fixed in the mock's hint and in the draft: the checkboxes hold the `deferredTools` field, not every deferred tool the model can receive; `addTools` stays as it is.
- Open question to the user (see the next note): the overlay refusal for a dropped base deferred entry needs a change in `lib/agents.ts`, which is outside the draft's Files list.

Refinement in progress, #217576.

Draft fixes after the refinement review, final draft:
- Criterion 1 to 3: the checks assert the complete rows, and criterion 3 turns the `inherit all` switch.
- Criterion 4: a form test reads the Save request, and a save test shows that an unticked last deferred tool clears the list while an omitted field keeps it.
- Criterion 5: a form test changes the description and reads `denyTools` in the Save request while its control is hidden.
- Criterion 6 and 7: the overlay tests start with an overlay without `deferredTools`, and the deferred and denied refusals are separate cases.
- Criterion 8: the unknown name starts ticked, stays in the Save request after another edit, and leaves it when unticked.
- Criterion 9: the README must say that a hidden deny list still applies and that Save keeps it.
- Criterion 10: the approved look is `backlog/assets/ult-126/tools-controls.png`, two states: `ultimate` with `inherit all` on, and a definition with a `tools` list. The Deferred tools hint in the mock no longer says that the checkboxes are the only way to load a deferred tool: an overlay's `addTools` also loads one.
- Choices: the deferred name in a `tools` list stays in `tools`; a deny list stays when the `inherit all` switch goes off and on; a denied tool in list mode can be ticked in Tools to remove its deny entry.
- Scope question (the `lib/agents.ts` refusal) was asked in #217576 and got no answer. The draft adds `lib/agents.ts` to the Files list as a choice I made, with its reason; the approval card shows the Files list.

Refinement in progress, #217576.

Decision [user], answer to message 2287 on the approval card (not an approval): the Tools checklist and Denied tools never show together.
- With `inherit all` on (no `tools` list in the file), the Tools checklist is hidden; the definition inherits the main conversation's ordinary tools except the denied ones. Denied tools shows, with every tool of the main conversation.
- With `inherit all` off, Denied tools is hidden; the Tools checklist shows the ordinary tools of the main conversation and names the tools the agent gets.
- Deferred tools always shows.

This replaces the earlier rule (answer to message 2280) that the Tools checklist stayed visible and disabled while `inherit all` is on, with denied rows unticked in it.

Draft changes from this decision:
- The mock is rebuilt: state 1 (`ultimate`, `inherit all` on) has the Tools field with the switch and a hint, and no grid; state 2 (`helper`, `tools: [read, bash]`) has the Tools grid and Deferred tools.
- Problem, Outcome and Approach describe the two positions.
- Decision 2 names the new rule and the rejected rule.
- Criteria 1 to 4 describe each position and the switch; old criteria 1 and 2 are split, and the old criterion 2 (the `ultimate` state) drops the Tools rows that are now hidden.
- Criterion 11 (the look) describes both states.
- A choice is added: with `inherit all` off, a tool that has a deny entry shows unticked in the Tools checklist, and ticking it there removes the deny entry.

Pre-approval note done before these edits: the approval card is sent again with the revised draft.
<!-- SECTION:NOTES:END -->

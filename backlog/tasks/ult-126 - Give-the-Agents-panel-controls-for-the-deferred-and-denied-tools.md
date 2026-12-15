---
id: ULT-126
title: Give the Agents panel controls for the deferred and denied tools
status: Done
assignee: []
created_date: '2026-12-14T14:45:21Z'
updated_date: '2026-12-15T00:43:17Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 With `inherit all` on, the dialog shows no Tools checklist; it shows Deferred tools with the main conversation's 4 deferred tools (`compact`, `remember`, `branch`, `conclude`) and Denied tools with all 23 tools of the main conversation. Check: one fast test in `extensions/subagents/` renders the dialog for a definition with no `tools` list and asserts the complete rows of Deferred tools and of Denied tools, ticked and unticked, and that there is no Tools checklist.
- [x] #2 With `inherit all` off, the dialog shows the Tools checklist with the main conversation's 19 ordinary tools and no deferred tool, and Deferred tools with its 4 deferred tools; it shows no Denied tools list. Check: one fast test in `extensions/subagents/` renders the dialog for a definition with a `tools` list and asserts the complete rows of each list, ticked and unticked, and that there is no Denied tools list.
- [x] #3 Turning the `inherit all` switch changes which lists show: off hides Denied tools and shows the Tools checklist; on shows Denied tools and hides the Tools checklist; Deferred tools shows in both positions. Check: one fast test in `extensions/subagents/` renders the dialog for a definition without a `tools` list, turns the switch each way, and asserts which lists show.
- [x] #4 The `ultimate` definition shows its state: Deferred tools has `branch`, `compact` and `remember` ticked and `conclude` unticked; Denied tools has `workspace`, `conclude` and `subagent` ticked and the other tools unticked. Check: one fast test in `extensions/subagents/` renders the dialog with the fields of `extensions/supercoordinator/agents/ultimate.md` and asserts the ticked and unticked rows of each list.
- [x] #5 Ticking and unticking write the lists: a ticked deferred tool is in `deferredTools` and an unticked one is not; a ticked denied tool is in `denyTools` and an unticked one is not. Check: one fast test in `extensions/subagents/`: a form test changes a box in Deferred tools and a box in Denied tools and reads both lists in the Save request; a save test over temporary files saves and reads the file and the definition back, and shows that unticking the last deferred tool clears the list while an omitted `deferredTools` keeps the list discovery read.
- [x] #6 With `inherit all` off, a `denyTools` list that the file has stays in the file after a save from the dialog, although the Denied tools list is hidden. Check: one fast test in `extensions/subagents/`: a form test for a definition with `tools: [read]` and `denyTools: [agent_message]` changes the description and reads `denyTools: [agent_message]` in the Save request; the save writes the same list to the file.
- [x] #7 A definition with an overlay file: a deferred tool or a denied tool that the base does not name is written into the overlay file alone, and the base file keeps its list. Check: one fast test in `extensions/subagents/` with a base `deferredTools: [branch]` and an overlay that has no `deferredTools`; a save with `deferredTools: [branch, remember]` adds `deferredTools: [remember]` to the overlay file and leaves the base file unchanged.
- [x] #8 A definition with an overlay file: a save that drops a deferred or denied entry the base sets fails and writes nothing. Check: one fast test in `extensions/subagents/` with a base `deferredTools: [branch]` and `denyTools: [workspace]`: a save with `deferredTools: []` fails with `An overlay cannot drop branch from deferredTools: edit <base path>, or Duplicate <name>`; a save with `denyTools: []` fails with `An overlay cannot allow workspace again: edit <base path>, or Duplicate <name>`; neither file changes.
- [x] #9 A name in `deferredTools` or `denyTools` that is not a tool of the main conversation shows ticked in its list in error colour, stays in the Save request after an edit to another field, and leaves it when unticked. Check: one fast test in `extensions/subagents/` renders the dialog for a definition with an unknown name in both fields and changes its boxes and another field; the row is ticked in error style, and the Save request keeps the name until it is unticked.
- [x] #10 `extensions/subagents/README.md` names the three tool controls, that Deferred tools always shows, that Denied tools shows and the Tools checklist hides while `inherit all` is on, that a `denyTools` list still applies and is kept by Save while the control is hidden, and that an overlay save cannot drop an entry the base sets. Check: read the README and compare it with the dialog.
- [x] #11 The dialog matches the approved mock `backlog/assets/ult-126/tools-controls.png` in both states: the `inherit all` switch in the Tools field header; with the switch on no Tools checklist, Deferred tools and Denied tools as checkbox grids in the Tools list's style; with the switch off the Tools checklist and Deferred tools, and no Denied tools; fields in the order Tools, Deferred tools, Denied tools. Check: a screenshot of the running dialog for the `ultimate` definition and for a definition with a `tools` list, next to the mock.
- [x] #12 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The Agents panel is the **Agents & model families** section of the Settings page. Its definition dialog has one tools control: a Tools checklist of every tool of the main conversation, with an `inherit all` switch. It has no control for `deferredTools` or `denyTools`. The form keeps `denyTools` as read, and the server keeps `deferredTools` from the file, so the only way to change either field is to edit the Markdown.

Today the Tools list also holds the deferred tools (`compact`, `remember`, `branch`, `conclude`). While `inherit all` is on it shows them ticked and disabled: it shows `branch` as inherited for a definition that does not load it, and `workspace` as inherited for `@ultimate` that denies it.

**Why:** the user asked "is there an UI for that deferred tools?" and asked for a task to add the panel controls. Success: the two fields have controls in the dialog, the dialog shows the tools the definition really gets, and a save writes them to the file.

### Outcome

The definition dialog shows the Tools checklist only while `inherit all` is off, and the Denied tools checklist only while it is on; Deferred tools always shows. Both states match the approved mock, and a save writes the ticks into `tools`, `deferredTools` and `denyTools`.

![The two states of the tool controls in the definition dialog: with inherit all on, the Tools field has only the switch, then Deferred tools and Denied tools; with inherit all off, the Tools checklist and Deferred tools and no Denied tools](../assets/ult-126/tools-controls.png)

### Approach

The Tools field keeps the `inherit all` switch. With the switch on, the Tools checklist is hidden: the definition inherits the main conversation's ordinary tools, except the denied ones. With the switch off, the Tools checklist shows the ordinary tools of the main conversation (so the deferred tools leave it) and names the tools the agent gets.

Two checklists in the same style as Tools go under it:

- **Deferred tools** lists the deferred tools of the main conversation (today `compact`, `remember`, `branch`, `conclude`), ticked from `deferredTools`. It always shows.
- **Denied tools** lists every tool of the main conversation, ticked from `denyTools`. It shows only while the switch is on.

Discovery must tell the deferred tools apart from the ordinary tools: today the `definitions` action sends them in one flat list. The save sends the three lists in the frontmatter and the server writes them. `lib/agents.ts` compares a save with the base definition of an overlay: for `deferredTools` it refuses to drop a base entry, as it already does for `denyTools`.

### Scope

**Size:** one branch.

**Non-goals:**
- Do not add a control for `addTools` or for any other frontmatter field. The Deferred tools checkboxes hold `deferredTools` only: an overlay's `addTools` can still load a deferred tool that the checkboxes do not show.
- Do not change what `tools`, `deferredTools` or `denyTools` mean, or how a definition is applied to a conversation.
- Do not change how the Tools list shows `subagent` (unticked while `inherit all` is off).
- Do not edit a shipped definition file.
- Do not let the user add a deferred tool by name that the main conversation does not have.

**Files:**
- `extensions/subagents/`: the definition dialog (`definitions.tsx`, `fields.tsx`), the discovery and save actions (`server.ts`, `refs.ts`), the README and the tests.
- `lib/agents.ts`: the overlay save refuses a save that drops a base `deferredTools` entry.

**Related tasks:**
- ULT-124 Let @ultimate inherit every tool and deny only the workflow tools: added `deferredTools` and the overlay merge rules that this form reuses.

### Decisions

1. The shape of the tools controls: three checklists, one per frontmatter field: Tools, Deferred tools, Denied tools. Deferred tools leave the Tools list. [user] Rejected: one Tools list with the deferred tools under a divider inside the grid and an unticked box meaning denied, because one box would then mean "offered" for an ordinary tool and "loaded" for a deferred tool.
2. The Tools checklist and Denied tools never show together: with `inherit all` on, the Tools checklist is hidden and Denied tools shows; with the switch off, Denied tools is hidden and the Tools checklist shows. Deferred tools always shows. [user] Rejected: keeping the Tools checklist visible and disabled while `inherit all` is on, with denied rows unticked in it.

### Choices I made

- `lib/agents.ts` is in the Files list for the deferred-tools refusal. Without it, unticking a base deferred tool and saving the definition has no effect and the box comes back ticked with no message.
- With `inherit all` off, a `denyTools` list that a file has stays as read: the control is hidden and a save keeps the list. A definition whose `tools` list names `branch` or `subagent` also gets `agent_message` without naming it, and `denyTools` can still deny that tool (`lib/agents.ts`).
- With `inherit all` off, a tool that has a deny entry shows unticked in the Tools checklist, and ticking it there removes the deny entry. The deny list in the draft stays when the `inherit all` switch goes off and on.
- The fields stay in the mock's order: Tools, Deferred tools, Denied tools.
- A name in `deferredTools` or `denyTools` that is not a tool of the main conversation shows as a ticked row in error colour in its list, like an unknown name in the Tools list, so the user can untick it.
- A deferred tool that a file's `tools` list names shows ticked in Deferred tools, and a save keeps it in `tools`. Unticking it removes it from both. `saveOverlay` refuses to remove a name from the base's `tools` list, and the tools the definition gets and loads stay the same.
- A save from the dialog that unties an entry the base sets fails on Save and writes nothing: `An overlay cannot drop <names> from deferredTools: edit <base path>, or Duplicate <name>` for a deferred entry; the existing `An overlay cannot allow <names> again: edit <base path>, or Duplicate <name>` for a denied entry.
- A frontmatter that omits `deferredTools` keeps the list discovery read, as an omitted `skills` keeps its saved choice. An empty `deferredTools: []` clears the list. The ULT-124 save test stays a regression check.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-14 in #217576.

Rejected approaches:
- One Tools list: the deferred tools sit under a divider inside the Tools grid, and an unticked box means denied. Rejected because one box would mean "offered" for an ordinary tool and "loaded" for a deferred tool.
- Keeping the Tools checklist visible and disabled while `inherit all` is on, with denied rows unticked in it. Rejected because the list would show nothing the user can change, and the Tools field and Denied tools never need to show together.

Refinement review (subagent `refinement-review`, openai-codex/gpt-6.2-sol), findings and results:
- Criterion 5 (then criterion 4): a direct save test could pass while the checkboxes do not reach Save. Fixed: the criterion requires a form test that changes the boxes and reads the Save request, a save test over temporary files, and the unticked-last-deferred-tool case (an empty list clears the list; an omitted field keeps it).
- Criteria 1 to 3: the checks could miss absent rows, and two renders do not prove the switch. Fixed: the criteria assert the complete rows, ticked and unticked, and criterion 3 turns the `inherit all` switch.
- Criteria 7 and 8 (then 6 and 7): an existing overlay could hide a wrong addition. Fixed: the overlay starts without `deferredTools`, the deferred refusal is a separate case from the existing deny refusal, and neither file changes on failure.
- Criterion 6 (then 5): a direct save test could pass while the form drops the hidden list. Fixed: a form test reads the hidden `denyTools` in the Save request.
- Criterion 9 (then 8): an error row unchecked is not proved. Fixed: the row starts ticked, stays in the Save request after another edit, and leaves it when unticked.
- Documentation gap: the README criterion did not say that a hidden deny list still applies and that Save keeps it. Fixed: criterion 10 names both.
- Deferred name in a `tools` list: the first draft moved it to `deferredTools` on save, and `saveOverlay` refuses to remove a name from the base `tools` list. Fixed: Choices say the name stays in `tools` and shows ticked in Deferred tools.
- `inherit all` switched off with a deny list in effect: the draft was silent. Fixed: Choices say the list stays, a denied tool shows unticked in the Tools checklist, and ticking it removes the deny entry.
- The mock's Deferred tools hint said the checkboxes are the only way to load a deferred tool without a `tools` list, false for an overlay's `addTools`. Fixed in the mock, the Approach and the Non-goals.
- Overlay refusal needs `lib/agents.ts`, outside the first Files list. Fixed: `lib/agents.ts` is in the Files list, as a choice in Choices; the user approved the draft with it.
- Documentation check: no lasting decision needs a design document before the work. `extensions/subagents/README.md` becomes false with the change and is in the Files list with criterion 10. No other document changes.

Approved look: `backlog/assets/ult-126/tools-controls.png` (two states), committed in the ledger checkout as d0bf16250.

Implementation, branch ultimate/2d418b-231861, tip 985599f74 (commits fe80a4b27, 40a159fd0, 985599f74).

What changed:
- extensions/subagents/fields.tsx: ToolsField draws Tools (ordinary tools, inherit all switch), Deferred tools (always) and Denied tools (while inherit all is on). Tools hides while inherit all is on; Deferred lists the main conversation's deferred tools; Denied lists all ordinary and deferred tools. Unknown names show ticked in error colour. The switch keeps a deferred name from the old tools list ticked in Deferred tools via a draft-only carriedTools field, restores it to tools when switched back before Save, and Save while on writes it in deferredTools. Unticking a known deferred row removes it from both lists; unticking an unknown deferred row removes only deferredTools.
- extensions/subagents/definitions.tsx: Draft has deferredTools and carriedTools; fieldsOf sends tools, deferredTools and denyTools when the file had or the form changed them (an empty list clears, an omitted field keeps discovery); the explicit ext.subagents.definition UI state key opens the definition the Agents panel names (the panel renders under the Settings extension context, the overlay dialog under subagents).
- extensions/subagents/server.ts: definitions classifies the union of main.tools and main.deferred by tool.deferred; saveDefinition validates deferredTools and writes it (omitted keeps existing).
- extensions/subagents/refs.ts: Discovery.main.deferredTools and DefinitionFields.deferredTools.
- lib/agents.ts: saveOverlay refuses to drop a base deferredTools entry with "An overlay cannot drop <names> from deferredTools: edit <base>, or Duplicate <name>".
- extensions/subagents/README.md: names the three controls, visibility rules, hidden deny list kept by Save, unknown rows and the overlay refusal.

Acceptance criteria evidence:
1. Fast test "shows Deferred tools and Denied tools, and no Tools checklist, while inherit all is on" asserts no Tools rows, complete Deferred and Denied rows ticked/unticked, the inherit-all hint, grid style and Deferred hint.
2. "shows the ordinary Tools checklist and Deferred tools, and no Denied tools, while inherit all is off" asserts all 19 ordinary rows, no deferred tool in them, complete Deferred rows and no Denied field.
3. "turns the inherit all switch..." and switch round-trip tests assert which lists show and that Deferred tools stays.
4. "shows the ultimate definition as the file names it" builds the definition from extensions/supercoordinator/agents/ultimate.md and asserts branch, compact, remember ticked and conclude unticked in Deferred; workspace, conclude, subagent ticked in Denied.
5. "writes the Deferred tools and Denied tools ticks into the Save request"; "writes deferredTools, clears it with an empty list, and keeps it when the field is omitted" over temporary files; "writes lists the definition never had when a box is ticked".
6. "keeps a hidden denyTools list in the Save request while inherit all is off" and "keeps a denyTools list in the saved file with the tools list"; the save test also passed unchanged on base 82238c15d (1 passed, 7 skipped) with the final test file copied.
7. "writes a deferred tool the base does not name into the overlay file alone" (base unchanged, overlay gets deferredTools: [remember]).
8. "refuses an overlay save that drops a base deferred or denied entry and writes nothing" (both exact messages, including several dropped names, neither file changes) and "refuses an overlay form that omits deferredTools when its base names one".
9. "shows unknown names ticked in error colour, keeps them on another edit, and drops them when unticked" asserts error style, Save request keeps unknown names until unticked, and known names remain; also the ordinary-name error row test.
10. README read and compared with the dialog.
11. Preview screenshots (worktree source, scratch server with the user's extension switches, 1280x1000): /tmp/playwright-cli/c231861-ultimate-controls2.png shows ultimate with inherit all on, no Tools grid, Deferred tools (compact, remember, branch ticked; conclude unticked), Denied tools 23 rows (workspace, subagent, conclude ticked), hints and field order matching the mock; /tmp/playwright-cli/c231861-helper-controls.png shows helper (user, tools [read, bash], deferredTools [branch]) with inherit all off, 19 ordinary Tools rows (read, bash ticked, hint "2 of 19 tools selected..."), Deferred tools (branch ticked) and no Denied tools. Later review fixes changed loaded-deferred classification and switch round-trip only; these default states are unchanged.
12. Code review rounds below: final approval covers tip 985599f74.

Checks:
- pnpm test --run extensions/subagents/ : 10 files, 124 tests passed (final tip).
- pnpm exec vp check --no-fmt extensions/subagents lib/agents.ts : pass (0 warnings/lint/type errors).
- pnpm exec vp fmt --check <changed ts/tsx files> : pass.
- Mutation on changed ranges (82238c15d..985599f74): 215 killed, 0 survived, 0 no coverage, 100%, with --ignoreStatic and a fresh --incrementalFile /tmp/ult126-stryker-fresh.json because the shared incremental report retained mutants from an earlier wider range. Ignored static mutants: definitions.tsx:50 key string, asserted by "opens the definition the Agents panel names through the key its dialog reads"; definitions.tsx:58 useShown arrow, exercised by "opens New definition with its controls when no definition is shown" and the opener test.
- Failing runs: initial new tests failed 11 of 12 at base 82238c15d; review-fix tests failed at earlier tips as recorded below.

Drift: definitions.tsx also fixes the pre-existing Agents panel opener mismatch (the panel wrote ext.settings.definition while the overlay dialog read ext.subagents.definition, opening the previous or a new definition). The reviewer judged it justified and in scope because it opens the definition these controls edit. Added draft-only carriedTools to keep deferred names from the tools list across the inherit all switch.

Review, #235090, range 82238c15d..fe80a4b27: NEEDS CHANGES
- [P1] Loaded deferred tools classified as ordinary tools, extensions/subagents/server.ts:499: fixed in 40a159fd0 (classify union by tool.deferred; loaded-deferred test).
- [P2] Inherit-all switch drops a deferred selection in tools, extensions/subagents/fields.tsx:343: fixed in 40a159fd0, corrected in 985599f74.
- [P2] Unticking a Deferred error row removes a valid ordinary tool, extensions/subagents/fields.tsx:445: fixed in 40a159fd0.
- [P2] Base evidence missing for hidden denyTools save test, extensions/subagents/test/definition-tools-save.test.ts:168: fixed by base pass recorded above.
- [P3] Opener test did not check the dialog reads the same key, extensions/subagents/test/web/tools-controls.test.ts:429: fixed in 40a159fd0.

Review follow-up, #235090, range fe80a4b27..40a159fd0: NEEDS CHANGES
- [P2] Switch on and off before Save moved branch from tools to deferredTools and an overlay over tools [read, branch] rejected the save: fixed in 985599f74.
- Earlier P1, P2s and P3: fixed.
Decisions: none.

Review follow-up, #235090, range 40a159fd0..985599f74: APPROVED (cumulative 82238c15d..985599f74)
- Remaining P2 fixed: branch stays in tools on switch round trip before Save; tests cover Save while on and unticking a carried deferred tool; review recorded for criterion 12.
Decisions: none.

Criterion 11 final-tip screenshot evidence (preview run of 985599f74, dark theme, 1280x1000, compared with the approved mock ../assets/ult-126/tools-controls.png):

![ultimate dialog with inherit all on: no Tools checklist, Deferred tools with compact, remember and branch ticked and conclude unticked, Denied tools with workspace, subagent and conclude ticked](../assets/ult-126/ultimate-dialog.png)

![helper dialog with inherit all off: Tools checklist 2 of 19 selected (read, bash), Deferred tools with branch ticked, no Denied tools](../assets/ult-126/helper-dialog.png)

The ultimate dialog has the inherit all switch in the Tools field header, the Tools hint "Inherits every ordinary tool of the main conversation, except the denied ones.", Deferred tools (compact, remember, branch ticked; conclude unticked), Denied tools (23 rows; workspace, subagent, conclude ticked), the grid style and field order matching the mock. The helper dialog (tools [read, bash], deferredTools [branch]) has inherit all off, the 19-tool Tools checklist (read, bash ticked; hint "2 of 19 tools selected. Select subagent explicitly to allow child delegation."), Deferred tools (branch ticked) and no Denied tools, matching mock state 2. These final-tip screenshots supersede the earlier /tmp paths recorded above.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-15T00:35:45Z

---

Landing audit #235998 checked 985599f: blocked.
- Criterion 1: met. Commit fe80a4b27 adds the test 'shows Deferred tools and Denied tools, and no Tools checklist, while inherit all is on' in extensions/subagents/test/web/tools-controls.test.ts. It renders a definition with no tools list and asserts no Tools rows plus the complete ticked and unticked rows of Deferred tools and Denied tools. Commit 985599f74 records the passing run of pnpm test --run extensions/subagents/ (124 tests).
- Criterion 2: met. Commit fe80a4b27 adds the test 'shows the ordinary Tools checklist and Deferred tools, and no Denied tools, while inherit all is off'. It asserts all 19 ordinary rows, no deferred tool in Tools, the complete Deferred tools rows and no Denied tools field. Commit 985599f74 records the passing run of the suite.
- Criterion 3: met. Commit fe80a4b27 adds the test 'turns the inherit all switch: Denied tools and the Tools checklist swap, Deferred tools stays'. It turns the switch each way and asserts which lists show and that Deferred tools keeps its tick. Commit 985599f74 records the passing run of the suite.
- Criterion 4: met. Commit fe80a4b27 adds the test 'shows the ultimate definition as the file names it'. It reads extensions/supercoordinator/agents/ultimate.md and asserts branch, compact and remember ticked in Deferred tools with conclude unticked, and workspace, conclude and subagent ticked in Denied tools with the rest unticked. Commit 985599f74 records the passing run of the suite.
- Criterion 5: met. Commit fe80a4b27 adds the form test 'writes the Deferred tools and Denied tools ticks into the Save request' and the temporary-file save test 'writes deferredTools, clears it with an empty list, and keeps it when the field is omitted'. That save test reads the file and the definition back and shows that an empty list clears the field while an omitted field keeps discovery's list. Commit 985599f74 records the passing run of the suite.
- Criterion 6: met. Commit fe80a4b27 adds the form test 'keeps a hidden denyTools list in the Save request while inherit all is off' for tools: [read] and denyTools: [agent_message], and the save test 'keeps a denyTools list in the saved file with the tools list'. Commit 40a159fd0 records that the save test passed unchanged on base 82238c15d (1 passed, 7 skipped). Commit 985599f74 records the passing run of the suite.
- Criterion 7: met. Commit fe80a4b27 adds the test 'writes a deferred tool the base does not name into the overlay file alone' with base deferredTools: [branch] and an overlay without deferredTools. It asserts the overlay gets deferredTools: [remember] and the base file stays unchanged. Commit 985599f74 records the passing run of the suite.
- Criterion 8: met. Commit fe80a4b27 adds the tests 'refuses an overlay save that drops a base deferred or denied entry and writes nothing' and 'refuses an overlay form that omits deferredTools when its base names one'. They assert the two exact messages and that neither file changes. Commit 985599f74 records the passing run of the suite.
- Criterion 9: met. Commit fe80a4b27 adds the test 'shows unknown names ticked in error colour, keeps them on another edit, and drops them when unticked', plus the two ordinary-name error row tests from commit 40a159fd0. They assert error style, that an unrelated edit keeps the unknown names in the Save request, and that unticking removes them. Commit 985599f74 records the passing run of the suite.
- Criterion 10: met. The README diff in commit fe80a4b27 names the three checklists, that Deferred tools always shows, that Denied tools shows and the Tools checklist hides while inherit all is on, that a hidden denyTools list still applies and Save keeps it, and that an overlay save cannot drop a base deferredTools or denyTools entry. The implementation notes record that the README was read and compared with the dialog.
- Criterion 11: unmet. The task notes list the screenshot paths /tmp/playwright-cli/c231861-ultimate-controls2.png and /tmp/playwright-cli/c231861-helper-controls.png as text, not as Markdown image links, so the notes do not hold the screenshot evidence. The screenshots were taken at fe80a4b27, before 40a159fd0 and 985599f74, and no user decision in the notes allows a landing without this evidence.
- Criterion 12: met. The Review sections cover the tip: Review, #235090, range 82238c15d..fe80a4b27; Review follow-up, #235090, range fe80a4b27..40a159fd0; Review follow-up, #235090, range 40a159fd0..985599f74, APPROVED with cumulative 82238c15d..985599f74. Each P0 to P2 finding has a result, and the fix commits 40a159fd0 and 985599f74 are in the range from the target to the tip.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as d8caab9f7de5ce44b39571ba2277d1c1858f6d29 on ulti-agent-main (#24069), 4 commits.

The definition dialog now has Tools, Deferred tools and Denied tools controls that follow the inherit all switch, and a Save writes tools, deferredTools and denyTools. The branch records passing fast tests, checks and mutation runs for the tip 985599f74, the recorded code review covers the tip, and the task notes now hold final-tip screenshots for both states next to the approved mock. Every acceptance criterion is met and all changed files are in the Files list. No landing or push has happened.
<!-- SECTION:FINAL_SUMMARY:END -->

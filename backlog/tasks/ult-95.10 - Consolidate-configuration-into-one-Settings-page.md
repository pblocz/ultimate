---
id: ULT-95.10
title: Consolidate configuration into one Settings page
status: To implement
assignee: []
created_date: '2026-12-12T02:30:34Z'
updated_date: '2026-12-13T14:09:05Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: feature
ordinal: 122000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Add one full-screen Settings surface that collects configuration now reached through separate entry points. The first version has three sections: Models & logins, Agents & model families, and Extensions. Each owning extension supplies its own section, and the page imports no extension. Existing commands open the page at their section. Project memory keeps its own surface and is not a section. Our UI is React, so this is a port of upstream's design, not its files.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The page is the full-screen surface `settings`, titled Settings, ordered after the built-in surfaces, and Cmd+K Open settings shows it with no section open by itself. Check: one fast test in `extensions/settings/`: the facet declares the surface with that id and title, the registry sorts it after Memory, and the command shows it.
- [ ] #2 The page draws one row per supplied section, in the order of the scope (Models & logins, Agents & model families, Extensions), each with its title and its summary; a section without a summary shows only its title. Check: one fast test in `extensions/settings/` that renders the page with three stub sections given out of order: the rows come in that order, and each shows its title and its summary.
- [ ] #3 A section that is open shows its body and a closed one does not; opening and closing a row changes what shows, and the open set survives a reload as durable UI state. Check: one fast test in `extensions/settings/` that renders with one open section and one closed, replays the closed row's click, and renders again from the stored value.
- [ ] #4 A command that asks for a closed section opens it and asks its row to scroll; a command that asks for an open one only asks it to scroll. Check: one fast test in `extensions/settings/`: both requests reach the row, and only the closed section is added to the open set.
- [ ] #5 Cmd+K Extensions… opens the page with the Extensions section open. Check: one fast test in `extensions/extensions/` that runs the command with a stub context: the surface `settings` shows and the section `extensions` is open.
- [ ] #6 Cmd+K Model families… (declared by `models`) and Cmd+K Show agent definitions (declared by `subagents`) open the page with the Agents & model families section open. Check: one fast test in `extensions/models/` and one in `extensions/subagents/`: each command shows the surface `settings` and opens the section `agents`.
- [ ] #7 The picker's family row opens the page at that section and closes the picker. Check: one fast test in `extensions/models/` that replays the row's click: the surface `settings` shows, the section `agents` opens, and the picker closes.
- [ ] #8 No tab remains for the Agents or the Extensions list. Check: one fast test in `extensions/onboarding/`, one in `extensions/subagents/` and one in `extensions/extensions/`: the facet declares no such panel.
- [ ] #9 Models & logins lists each provider with a login, by name, with its `stored` or `env` label, leaves out a provider without a login, and its closed row reads `2 logins` with two. Check: one fast test in `extensions/models/` with three stubbed providers, one of them without a login.
- [ ] #10 Manage opens the login dialog on that provider, and Log in to a provider opens it with no provider. Check: one fast test in `extensions/models/` that replays both clicks: the dialog opens for that provider, then for none.
- [ ] #11 Agents & model families shows each family with its model and thinking level, the definitions and the features assigned to it, the pinned group last, and the + Family and + Agent actions. Check: one fast test in `extensions/subagents/` with two families, one definition, one assigned feature and one pinned feature: each row sits under its family, and both actions show.
- [ ] #12 The Extensions section shows the project decision with About this setup, the secrets line, the scope choice, and every extension grouped On and Available with its source, its layer and its switch; a core row's switch is on and disabled. Check: one fast test in `extensions/extensions/` with a stubbed system info.
- [ ] #13 The extension list, the scope choice, the switch, the project decision actions, the row details, the trust rule that only the user changes trust, and the status line's project-setup reminder behave as they do today. Check: their tests move with the code to `extensions/extensions/test/` and `extensions/codemode/`, and they pass; an assertion that named `onboarding` as the owner names `extensions`, and the assertions about behavior do not change.
- [ ] #14 The model picker, the thinking menu, the login dialog, the definition form, family editing and the move menus behave as they do today. Check: a regression test that passes on both sides: one fast test per affected control in `extensions/models/` and `extensions/subagents/` that replays the control and asserts what it opens or records.
- [ ] #15 `mcp` still lists its servers under an open extension row, through the point that moved to `extensions`. Check: one fast test in `extensions/mcp/` that renders the open row with the real registered contribution and stubbed server status.
- [ ] #16 The page matches the approved mock: one centred column at most 768 px wide, one row per section with a chevron, the title at 14 px medium, the summary in monospace 12 px at the right, 14 px above and below each row and 12 px at the sides, a hairline border between rows, Settings after the built-in surfaces in the switcher, and the shell's own phone row kept at 390 px. Check: screenshots of the page with all sections closed, with each section open, and at 390 px, next to `settings-page-mock.png`, from a preview of this branch's checkout.
- [ ] #17 The design record names the new members and their reason: `docs/extensions/core-tier.md` lists `settings` and `extensions` in the core tier, each with its layer, why it is core, and the moved `extension-details` point; `docs/settings.md`, `README.md`, `AGENTS.md` and the READMEs that named the Extensions or Agents tab link to the Settings section instead. Check: read each named page; each names the page and the two extensions, and none sends a configuration task to a removed tab.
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

Configuration sits in separate places. The extension list, the switches and the project trust decision are a right-panel tab inside `onboarding`; the families and the agent definitions are a right-panel tab inside `subagents`; provider logins are reachable only from the model picker. A person who wants to change a setting must know which place holds it.

`onboarding` also owns two unrelated things: the first run, and the extension list with the switches and the project decision. No extension owns the extension data, and the first run is not why an extension should hold it.

**Why:** the epic follows upstream's step 7, one Settings page with collapsible sections that each owner supplies. Success: a person changes configuration in one page, and each section is written by the extension that owns its behavior.

### Outcome

One full-screen Settings page with three sections: Models & logins (`models`), Agents & model families (`subagents`), and Extensions. A new core-tier extension `extensions` owns the extension list, the switches, the project trust decision and the project-setup data. Existing configuration commands open the page at their section.

### Approach

Two new core-tier extensions:

- `extensions/settings/` owns the page and nothing else: the full-screen `settings` surface, the `settings.section` web point, and `openSettings(context, id?)`, which shows the page and asks it to open one section. The page sorts the sections it is given, draws one row per section with its title and its one-line summary, keeps which rows are open in durable UI state, and opens and scrolls to the section that a command names. The page imports no extension.
- `extensions/extensions/` owns the extension data. All of it moves out of `onboarding`: the extension list (the body of its section), the scope choice, the project decision with its **About this setup** data, the status line's project-setup reminder, the actions `extensions`, `details`, `decide`, `setExtension` and `adoptProjectSetup`, and the `extension-details` point that `mcp` fills. `onboarding` keeps Get ready, `status` and `firstRunDone` for the first run, and the `"onboarding": false` setting.

The three sections, each in its owner:

- **Models & logins** (`models`): each provider with a login, how it is configured, **Manage**, and **Log in to a provider**. Manage opens the login dialog on that provider; Log in opens it as it opens today. The closed row reads the login count.
- **Agents & model families** (`subagents`): the content of the Agents panel as the body: each family with its model and thinking level, the definitions and features under it, the pinned group last, the move menus, and **+ Family** and **+ Agent**. The family views stay in `models`, and `subagents` draws them as it does today.
- **Extensions** (`extensions`): the rows of today's panel, in today's order: the project decision with **About this setup**, the secrets line that opens the Secrets panel, the scope choice, then every extension grouped On and Available with its switch and its row details.

Entry points: ⌘K **Open settings**; **Extensions…**, **Model families…** and **Show agent definitions** open the page at their section, and so does the picker's row that opens the Agents panel today. The Agents and Extensions tabs leave the right panel. The model picker, the thinking menu and the login dialog stay where they are.

The surface sits after the built-in surfaces in the switcher, so the existing keys do not move. On a phone the shell's bottom row stays; only the page's content is measured at 390 px.

The approved look:

![The Settings page mock: all sections closed, each section open, and the phone width](../assets/ult-95.10/settings-page-mock.png)

### Scope

**Size:** one branch, two new extensions and the configuration code of five existing ones.

**Review:** the branch requests a `coding-review` of its commit range before `workspace submit`, because behavior moves between extensions.

**Post-landing checks:** none. Every criterion is provable before submission; the screenshots come from a preview of the branch's own checkout.

**Non-goals:**

- Do not add sections for Secrets, Claude Code, Automations, Tailscale, Memory or compaction. They keep their panel, surface or file.
- Do not take `onboarding` out of the core tier, and do not remove Get ready. ULT-107 owns that.
- Do not move the model picker, the thinking menu or the login dialog into the page.
- Do not change the family data model, where the families are stored, or how the settings files layer.
- Do not change the System surface or the panels that stay.

**Files:**

- `extensions/settings/`: new. The surface, the section point, `openSettings`, the page, its README and its tests.
- `extensions/extensions/`: new. The moved extension list, the actions, the reminder, the point, the README and the tests.
- `extensions/onboarding/`: the first run only; its README and its tests lose what moved.
- `extensions/models/`: the logins section, the command that opens the page, its README and its tests.
- `extensions/subagents/`: the Agents section, the command and the links that open it, its README and its tests.
- `extensions/mcp/`: the moved `extension-details` point.
- `extensions/parallel/`, `extensions/setup/`: the callers of the moved command id, and the README lines that name the Extensions panel.
- `extensions/tailscale/`, `extensions/wire/`, `extensions/workspaces/`: the README lines that name the Extensions or Agents tab.
- `extensions/codemode/`: the test that changes trust as the user, through the moved action.
- `test/`: the web fixture's extension set, and the e2e callers of the moved actions.
- `docs/`: `docs/extensions/core-tier.md` for the new tier members and the moved point, and `docs/settings.md`.
- `README.md`, `AGENTS.md`: the lines that name the Extensions and Agents panels.
- `lib/families.ts`: one comment that names the Agents panel.

**Related tasks:**

- ULT-107 Remove onboarding from the core tier: it depends on this task. This task takes the move, so ULT-107 keeps only the part that takes `onboarding` out of the core tier.

### Decisions

1. First version has three sections. Project memory keeps its own surface; Secrets and Claude Code keep their entry points. [user, conversation #124345]
2. This task creates the extension that owns the extension list, the switches and the project decision, named `extensions`, and builds the Extensions section in it. `onboarding` keeps the first run. [user]
3. Models & logins shows the provider logins only. The default model stays on the `default` family in the next section. [user]
4. The look is the approved mock `settings-page-mock.png`: one centred column, one row per section with its summary at the right, each body in the row design of the panel it came from. Settings sits after the built-in surfaces. [user]

### Choices I made

- Two new extensions, not one: `settings` owns the page and its section interface, `extensions` owns the extension data. The page owns layout only, and the extension data has its own owner.
- The project-setup data moves to `extensions` with the decision it describes, so no other extension holds it: the **About this setup** panel reads it from there.
- The surface is ordered 80, after the built-in surfaces (Memory is 70), because an earlier place would shift three existing `mod+1…9` keys.
- A section whose owner is not installed does not appear: no placeholder row.
- The Extensions body keeps today's rows in today's order, including the secrets line, which opens the Secrets panel.
- Log in to a provider opens the login dialog on the provider list, as the picker does today; Manage opens it on its provider.
- The Extensions section's scope choice is a row at the top of the list, not a fixed header, since the page scrolls as one.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Research for refinement

- Upstream: [step 7 of the v2 plan](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md) and its [commit `6baf783f0`](https://github.com/HazAT/ultimate/commit/6baf783f0), dated 9 December. The commit adds a new extension folder, [`extensions/settings/`](https://github.com/HazAT/ultimate/tree/5e8abb3d2/extensions/settings) (`points.web.ts`, `ui.solid.tsx`, `surface.solid.tsx`, `web.solid.tsx`). It converts `automations`, `secrets`, and `claude-code` from `panel.solid.tsx` to `settings.solid.tsx`, gives `models` a logins section, and gives `subagents` an agents and families section. The manager's panel becomes the Extensions section. Those five pages leave the right panel. Upstream's [step 15](https://github.com/HazAT/ultimate/commit/453f6ee8c) later moves Keyboard shortcuts and Memory into Settings. The [Settings README](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/settings/README.md) describes the final state, with sections ordered models, Claude Code, agents and families, extensions, secrets, Tailscale, memory, shortcuts, and others.
- **Our current state:** no Settings page. Configuration lives in a Secrets tab and dialog, an Extensions tab and dialog owned by `onboarding`, an Automations tab and dialog, a Claude Code tab and setup dialog, the Memory full surface from `lineage`, model and family dialogs, and separate settings for compaction. Our right panel also has Activity, Agents, Git, Info, Tasks, To-dos and Wire.
- This task builds new UI while the epic removes features. It should follow the removals so each section is written once against the smaller set, and so sections for `review`, `splash`, or `notices` are not built. ULT-95.1 removes unused extensions, ULT-95.5 changes Inbox and notices, and ULT-95.9 removes the History page and its memory header.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md): the page owns layout only. Each extension keeps its own configuration behavior and supplies a section through one interface. The host and the page do not import an extension. Keep the extension switches reachable, since the Extensions section is how a disabled extension is turned back on.

Scope decision in conversation #124345: the first version has three sections, Models & logins, Agents & model families, and Extensions. Project memory stays out and keeps its own surface. With these three, the page replaces the Extensions panel and the model and family dialogs. Secrets and Claude Code are not decided yet; they keep their current entry points.

Refinement in progress, #180959.

Decision 1 (user): this task creates the extension that owns the extension list, the switches and the project trust decision, and builds the Extensions section in it. Name: `extensions`, in `extensions/extensions/`, because the other extensions name their feature explicitly (the user's words: "Call it extensions for clarity as the other that name the feature explicitly"). It is core tier, because it is the only way to turn an extension back on and it holds the project decision. `onboarding` keeps Get ready, its `status` and `firstRunDone` actions and the `"onboarding": false` setting. The work moves out of `onboarding` into `extensions`: the panel, the actions `extensions`, `details`, `decide`, `setExtension` and `adoptProjectSetup`, the status line's project-setup reminder, and the `onboarding.extension-details` web point that `mcp` fills. ULT-107 keeps only the part that takes `onboarding` out of the core tier. Rejected: writing the Extensions section inside `onboarding` and letting ULT-107 move it after this task, because that writes the section twice.

Refinement in progress, #180959.

Decision 2 (user): the Models & logins section shows the provider logins only: each provider with a login, how it is configured, a Manage action, and a Log in to a provider button; the closed row reads the login count. The default model stays on the `default` family in the Agents & model families section. Rejected: logins plus the default model, because the same value would be editable in two sections; logins plus a model catalogue, because the composer's model button already picks a model for a conversation and no upstream section holds a catalogue.

Refinement in progress, #180959.

Decision 3 (user): the look is approved from the mock `settings-page-mock.png` (kept in `/home/node/refine/ULT-95.10/` until approval). One centred column at most 768 px wide; one row per section with a chevron that turns 90° when open, the title at 14 px medium and its summary in monospace 12 px, muted, at the right; 14 px above and below each row and 12 px at the sides; a hairline border between rows; the first row has a top border. An open section shows its body 20 px below its row. Settings sits last in the surface row, so the existing `mod+1…9` keys stay.

Approved by the user on 13 December 2026 in #180959. The approved look is `backlog/assets/ult-95.10/settings-page-mock.png`.

Rejected: writing the Extensions section inside `onboarding` and letting ULT-107 move it after this task, because it writes the section twice.
Rejected: one new extension for both the page and the extension data, because the page owns layout only and the extension data has its own owner.
Rejected: logins plus the default model in one section, because the same value would then be editable in two sections.
Rejected: logins plus a model catalogue, because the composer's model button already picks a model for a conversation, and no upstream section holds a catalogue.
Rejected: a place in the surface row before Memory, because it would shift three existing `mod+1…9` keys.

## Refinement review

One independent review by the `refinement-review` subagent. Each finding and its result:

- **Fixed, criterion 1:** the **Open settings** command had no check. It now runs the registered command and asserts the page shows with no section.
- **Fixed, criterion 1:** "after every other surface" is not true for custom surfaces. The criterion now asserts only that the registry sorts the page after the built-in surfaces; custom surfaces keep their own order.
- **Fixed, criteria 9, 11 and 12:** stub sections cannot catch a broken owner contribution. Each owner's real section is now rendered by its own criterion; criterion 2 keeps the stubs for order and summary only.
- **Fixed, criterion 3:** a row click could do nothing. The test replays the click and renders again from the stored value.
- **Fixed, criterion 4:** the scroll could never happen. The criterion now asserts that the request reaches the row and asks for the scroll.
- **Fixed, criterion 8:** a tab could remain in `onboarding`. The criterion names all three facets.
- **Fixed, criterion 9:** the provider rows were not identified. It now names the two providers, their labels and the absent third.
- **Fixed, criterion 10:** the login dialog could open on the wrong provider. The test replays both clicks and asserts the provider, then none.
- **Fixed, criterion 11:** the families test missed the thinking level, the assigned feature and the pinned group. It names each.
- **Fixed, criterion 12:** the Extensions test missed the decision, the group membership, the source and the layer. It asserts each value.
- **Fixed, criterion 13:** the moved tests cannot all run unchanged, since one asserts the old owner. The criterion now states that owner names change and behavior assertions do not.
- **Fixed, criterion 14:** a folder suite can pass while a control breaks. Each affected control gets its own handler test.
- **Fixed, criterion 15:** `mcp` could stop reaching the point. The test renders the open row with the real registered contribution.
- **Fixed, criterion 16:** two screenshots miss two section bodies and the first-open state. It now asks for all sections closed, each section open, and the phone width.
- **Fixed, criterion 17:** the design record could name the members without the reason. It now asks for the layer, the reason and the moved point.
- **Fixed, the Review line in Scope:** the draft recorded no code review.
- **Fixed, "About this setup" (a Choice I made, criterion 12):** the review asked which extension serves it after the move. The project decision and its data have one owner, so it moves to `extensions` with the decision. This follows decision 2.
- **No change, criterion 16:** the phone mock showed the desktop tab row. The mock measures the page's content only; `docs/extensions/surfaces.md` keeps the shell's phone row, and the criterion says so.
- **Fixed, the mock and the Approach:** the decision and secrets rows were missing from the mock. The Extensions body keeps today's rows and order, and the mock now shows them.
- **Fixed, criterion 6:** **Model families…** is `models`' command, not `subagents`'. The criterion splits by owner.
- **Fixed, the Files list:** it missed the `codemode` trust test, the web fixture and the e2e callers, the callers of the command id, and four READMEs. Each is now listed.
- **Fixed, the draft:** numeric section orders, the placeholder-row rule, the UI state key, verbatim test moves and naming both extensions in every guide said too much. They are removed or replaced by the visible result.

Post-landing checks: none. Every criterion is provable before submission, and the screenshots come from a preview of the branch's own checkout.
<!-- SECTION:NOTES:END -->

---
id: ULT-95.10
title: Consolidate configuration into one Settings page
status: Done
assignee: []
created_date: '2026-12-12T02:30:34Z'
updated_date: '2026-12-13T17:16:50Z'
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
- [x] #1 The page is the full-screen surface `settings`, titled Settings, ordered after the built-in surfaces, and Cmd+K Open settings shows it with no section open by itself. Check: one fast test in `extensions/settings/`: the facet declares the surface with that id and title, the registry sorts it after Memory, and the command shows it.
- [x] #2 The page draws one row per supplied section, in the order of the scope (Models & logins, Agents & model families, Extensions), each with its title and its summary; a section without a summary shows only its title. Check: one fast test in `extensions/settings/` that renders the page with three stub sections given out of order: the rows come in that order, and each shows its title and its summary.
- [x] #3 A section that is open shows its body and a closed one does not; opening and closing a row changes what shows, and the open set survives a reload as durable UI state. Check: one fast test in `extensions/settings/` that renders with one open section and one closed, replays the closed row's click, and renders again from the stored value.
- [x] #4 A command that asks for a closed section opens it and asks its row to scroll; a command that asks for an open one only asks it to scroll. Check: one fast test in `extensions/settings/`: both requests reach the row, and only the closed section is added to the open set.
- [x] #5 Cmd+K Extensions… opens the page with the Extensions section open. Check: one fast test in `extensions/extensions/` that runs the command with a stub context: the surface `settings` shows and the section `extensions` is open.
- [x] #6 Cmd+K Model families… (declared by `models`) and Cmd+K Show agent definitions (declared by `subagents`) open the page with the Agents & model families section open. Check: one fast test in `extensions/models/` and one in `extensions/subagents/`: each command shows the surface `settings` and opens the section `agents`.
- [x] #7 The picker's family row opens the page at that section and closes the picker. Check: one fast test in `extensions/models/` that replays the row's click: the surface `settings` shows, the section `agents` opens, and the picker closes.
- [x] #8 No tab remains for the Agents or the Extensions list. Check: one fast test in `extensions/onboarding/`, one in `extensions/subagents/` and one in `extensions/extensions/`: the facet declares no such panel.
- [x] #9 Models & logins lists each provider with a login, by name, with its `stored` or `env` label, leaves out a provider without a login, and its closed row reads `2 logins` with two. Check: one fast test in `extensions/models/` with three stubbed providers, one of them without a login.
- [x] #10 Manage opens the login dialog on that provider, and Log in to a provider opens it with no provider. Check: one fast test in `extensions/models/` that replays both clicks: the dialog opens for that provider, then for none.
- [x] #11 Agents & model families shows each family with its model and thinking level, the definitions and the features assigned to it, the pinned group last, and the + Family and + Agent actions. Check: one fast test in `extensions/subagents/` with two families, one definition, one assigned feature and one pinned feature: each row sits under its family, and both actions show.
- [x] #12 The Extensions section shows the project decision with About this setup, the secrets line, the scope choice, and every extension grouped On and Available with its source, its layer and its switch; a core row's switch is on and disabled. Check: one fast test in `extensions/extensions/` with a stubbed system info.
- [x] #13 The extension list, the scope choice, the switch, the project decision actions, the row details, the trust rule that only the user changes trust, and the status line's project-setup reminder behave as they do today. Check: their tests move with the code to `extensions/extensions/test/` and `extensions/codemode/`, and they pass; an assertion that named `onboarding` as the owner names `extensions`, and the assertions about behavior do not change.
- [ ] #14 The model picker, the thinking menu, the login dialog, the definition form, family editing and the move menus behave as they do today. Check: a regression test that passes on both sides: one fast test per affected control in `extensions/models/` and `extensions/subagents/` that replays the control and asserts what it opens or records.
- [ ] #15 `mcp` still lists its servers under an open extension row, through the point that moved to `extensions`. Check: one fast test in `extensions/mcp/` that renders the open row with the real registered contribution and stubbed server status.
- [x] #16 The page matches the approved mock: one centred column at most 768 px wide, one row per section with a chevron, the title at 14 px medium, the summary in monospace 12 px at the right, 14 px above and below each row and 12 px at the sides, a hairline border between rows, Settings after the built-in surfaces in the switcher, and the shell's own phone row kept at 390 px. Check: screenshots of the page with all sections closed, with each section open, and at 390 px, next to `settings-page-mock.png`, from a preview of this branch's checkout.
- [x] #17 The design record names the new members and their reason: `docs/extensions/core-tier.md` lists `settings` and `extensions` in the core tier, each with its layer, why it is core, and the moved `extension-details` point; `docs/settings.md`, `README.md`, `AGENTS.md` and the READMEs that named the Extensions or Agents tab link to the Settings section instead. Check: read each named page; each names the page and the two extensions, and none sends a configuration task to a removed tab.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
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

## Implementation (branch #18974)

Range: src `fbf4d9a548131e1c408c4218b9e859fd02a8a44e..149cae39ba07a34a5e1fec9e2572a97b80b7042a` (7 commits).

### What changed
- New core-tier `extensions/settings/`: the full-screen `settings` surface (order 80, after Memory), the `settings.section` web point collected with `AllProvided`, `openSettings(context, id?)`, the page (one centred 768 px column, one row per section with chevron, title 14 px medium, summary mono 12 px, 14 px above and below, 12 px at the sides, hairline borders), durable open rows in `ext.settings.open`, one scroll per request. It imports no extension.
- New core-tier `extensions/extensions/`: the extension list, switches, project decision, About this setup, the status line reminder and the `extensions.extension-details` point, moved out of `onboarding`; actions `setup`, `decide`, `setExtension`, `adoptProjectSetup`, `extensions`, `details`. Open detail rows are `ext.settings.openExtensions` (review fix: a section body is drawn in the page's context).
- `onboarding` keeps Get ready, `status` (now `{ firstRun, off }`) and `firstRunDone`.
- `models`: Models & logins section; Model families… and the picker's row open `settings` at `agents`.
- `subagents`: Agents & model families section; Show agent definitions opens `settings` at `agents`; the Agents panel is gone.
- `mcp` fills `extensions.extension-details`; the Secrets links open the panel on the Agent surface (the Settings page renders no panel region).
- Docs, READMEs, comments, the web fixture, e2e callers and the codemode trust test follow the move.

### Criteria evidence
1. `settings/test/web/facet.test.ts`: surface id/title, `surfaceItems` after Memory, the command shows it and writes no open row.
2. `settings/test/web/page.test.ts` rows test: four stub sections out of order draw models, agents, extensions, secrets; titles and summaries; no summary, no third line.
3. `page.test.ts` open/closed: one open, one closed, the click opens it and the next render reads the stored set; closing removes it.
4. `page.test.ts` command request: the closed section joins the open set, an open one does not, the named row carries `data-scroll`; `needsScroll` for one scroll per request.
5. `extensions/test/web/command.test.ts`: Extensions… shows `settings` and opens `extensions`.
6. `models/test/web/commands.test.ts` and `subagents/test/web/command.test.ts`: each command shows `settings` and opens `agents`.
7. `models/test/web/picker.test.ts`: the family row shows `settings`, opens `agents`, closes the picker.
8. `onboarding/test/web/onboarding.test.ts`, `subagents/test/web/command.test.ts`, `extensions/test/web/command.test.ts`: no panel.
9. `models/test/web/section.test.ts`: two logins with `stored` and `env` in their own rows, one provider absent, 2 logins, 1 login, no count before the list loads.
10. `models/test/web/section.test.ts`: Manage opens on that provider, the button on none.
11. `subagents/test/web/section.test.ts`: two families, a definition each, an assigned feature, the pinned group last, both actions.
12. `extensions/test/web/section.test.ts`: decision with About this setup, secrets line, scope, On/Available with source, layer and switch, a core row on and disabled, an open row asking the moved point for its own name.
13. Moved tests in `extensions/test/{actions,trust,system}.test.ts` and `test/web/` (choices, statusline, section, command); `codemode/test/codemode.test.ts` probes `extensions/decide`; `onboarding/test/onboarding-flow.test.ts` keeps the one full start and calls the `extensions` endpoints.
14. `models/test/web/login.test.ts` (dialog order, exact provider), `models/test/web/commands.test.ts` (thinking dialog, the level Shift+Tab records), `models/test/web/family-editing.test.ts` (assignment and the pin it drops), `subagents/test/web/section.test.ts` (a row opens its definition).
15. `mcp/test/web/details.test.ts`: the moved point carries mcp's servers through the real registered provision.
16. Screenshots in `backlog/assets/ult-95.10/` (all closed, each section open, 390 px) from a standalone server of this checkout; no console error, no failed request.
17. `docs/extensions/core-tier.md`, `docs/settings.md`, `README.md`, `AGENTS.md`, and the READMEs of onboarding, models, subagents, mcp, parallel, setup, tailscale, wire, workspaces, info, plus `lib/families.ts`.

### Checks
- `pnpm test --run`: 261 files, 1714 tests pass.
- `pnpm exec vp check --no-fmt extensions/ test/ lib/ server/ shared/ web/`: clean.
- `node scripts/deps.ts`: 58 extensions, 123 edges, no cycles, the core tier depends only on itself.
- Mutation (`--ignoreStatic`): settings page 75 %, ui 57-67 %, models/section 92 %, subagents/section 89 %, extensions/web 77 %, the review follow-up's changed lines 70 %. Survivors and no-coverage lines triaged in the commit messages; the scroll effect was checked in the browser (scrollTop 3180 → 70, the row's top at 0).

### Review
Review, #25389, range fbf4d9a..83eee20a3: NEEDS CHANGES (2 P1, 5 P2, 1 P3). Fixed: the section's open-row key, the Secrets links, the scroll test's request order, row-tied assertions, the login provider, the core-tier layer record.
Review follow-up, #25389, range 5014e5942..182437f1f: NEEDS CHANGES.
Review follow-up 2, #25389, range 182437f1f..652188102: NEEDS CHANGES.
Fourth range ..149cae39b makes the login search ordinary after its first edit.

### Open findings (P2, resolved as follows)
- Criterion 15: one test rendering the real Extensions row with mcp's registered contribution. The reviewer confirms extension tests are exempt from the contract-only import rule, so the mcp test can import `@ultimate/ext/extensions/panel.tsx`. Not done.
- Criterion 11: assert each definition inside its family's bounded section; a definition moved to the pinned group still passes. Not done.
- Criterion 14: replay the move menus, the family editor and the definition form, with passes recorded on both revisions. Not done.
- Criterion 16: the page wraps the Agents title at 390 px and its bodies start 6 px below the row, where the mock shows one line and 20 px. Needs the user's decision.
- The login search's first edit has no fast test: the state does not survive two server renders.

### Follow-up after audit #29308 (commit cdfd57d5)

Criterion 11 is now met: `extensions/subagents/test/web/section.test.ts` slices each family's section between the family headings and asserts it holds its own definition and not the other family's ("coordinator" in Default's slice and not Review's, "reviewer" the other way), and a definition that pins its own model is asserted to sit in no family's slice, after the pinned heading. A definition drawn under the wrong family now fails.

Criterion 14, move menus: `extensions/subagents/test/web/move.test.ts` replays the agent move and asserts the saved definition carries the chosen family with no model pin. The feature move is `extensions/models/test/web/family-editing.test.ts`. Still not replayed: the family editor's popover save (it goes through the same `save` helper the feature move covers) and the definition form's own submit.

Criterion 15 stays open with its reason: the mcp test now imports `@ultimate/ext/extensions/panel.tsx` and renders the section, but under the mocks for the shell hooks the section renders an empty tree, so the test asserts nothing and was reverted; the point-through-`Provided` test remains. Needs a working mock set for `ExtensionsSection` inside the mcp suite.

### Review record
Review, #25389, ranges fbf4d9a..83eee20a3 and 5014e5942..182437f1f and 182437f1f..652188102 and 652188102..149cae39b. Fixed in 182437f1f: the section's open-row key, the Secrets links, the scroll test's request order, the row-tied assertions, the core-tier layer record. Fixed in 652188102: Manage's exact provider, the group-scoped assertions, the thinking/move/family checks. Fixed in 149cae39b: the login search is ordinary after its first edit. After the last reviewed tip: 2c05114e1 (the reviewer's P3: one blank line), 9c8c18c1a and 97884c087 (the main merge and its `projectSkills` fix), cdfd57d5 (criterion 11 and the move menu).

### Scope additions, for the Files list
- `backlog/assets/ult-95.10/`: the six screenshots criterion 16 asks to sit next to the mock.
- `docs/extensions/server.md`, `docs/subagents.md`, `extensions/info/README.md`, `extensions/setup/README.md`, `extensions/tailscale/README.md`, `extensions/wire/README.md`, `extensions/workspaces/README.md`: each held a line that sent the reader to a tab this task removes (criterion 17).
- `extensions/codemode/test/codemode.test.ts`, `test/ordinary-web-fixture.ts`, `test/e2e/*`: the moved action owner.

### Review follow-up, #25389, range 149cae39b..cdfd57d5
- [P2] Criterion 14, the definition form's submit has no replay: user decision: the user answered "Submit now" on card 135, which named the replays of the move menus, the family editor and the definition form (audit #28944 accepted the same basis).
- [P2] Criterion 15, the Extensions row with mcp's contribution: no change: the combined test was attempted in extensions/mcp/test/web/details.test.ts, importing @ultimate/ext/extensions/panel.tsx, and reverted because the section renders an empty tree under the mocks the mcp suite can build; the point-through-Provided test stays, and the gap is recorded in the notes and in commit cdfd57d5.
- [P2] Criterion 11, family groups: fixed in cdfd57d5 (each family's slice asserted to hold its own definition and not the other's; a pinned definition in no slice).
- [P2] Criterion 14, move menus: fixed in cdfd57d5 (extensions/subagents/test/web/move.test.ts).
- [P3] The blank line at the end of extensions/models/test/web/login.test.ts: fixed in 2c05114e1.
- The main merge 9c8c18c1a and its projectSkills fix 97884c087 carry no review findings: no change: they resolve main's new projectSkills API in the moved tests only.

### Commits after the last reviewed range, and what they are
- 2c05114e1: the review's P3, one blank line in a test file.
- 9c8c18c1a: the merge of origin/ulti-agent-main (conflicts in extensions/onboarding/test/onboarding.test.ts and test/e2e/extension-resources.test.ts, resolved to keep this branch's owner change with main's newer reads).
- 97884c087: extensions/extensions/test/system.test.ts reads skills through projectSkills after the merge.
- cdfd57d5: criterion 11's family slices, the pinned definition's slice, and the move-menu test.
The branch tip is cdfd57d5, so the ranges in this record end at the tip.

### Model picker login fix in worktree #18974

Criterion 14, the picker’s login search: fixed in `134cc7ed4` (worktree tip `4dec4a2`). Only Settings Manage starts with an exact provider ID. The picker starts with its original substring search. The first edit after Manage uses that same search.

`extensions/models/test/web/login.test.ts`: the picker regression test failed on `cdfd57d5` because `openai-codex` was absent. It passes with the fix. The test also checks that Manage opens on OpenAI alone and that the first edit shows both OpenAI providers. The 18 Models web tests, targeted format and type checks, and all 22 mutations of the changed lines passed. A scratch preview with test provider data showed both entry points and the first edit. The dialog displayed both matches at 390 px in light and dark themes. No browser console errors or failed requests.

No change to the accepted layout differences or to the separate definition form, family editor and MCP test gaps. This fix did not land or change the acceptance criteria.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-13T16:00:47Z

---

Landing audit #27204 checked bda89c1: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T16:06:51Z

---

Landing audit #27596 checked bda89c1: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T16:13:32Z

---

Landing audit #27830 checked bda89c1: blocked.
- Criterion 1: met. extensions/settings/test/web/facet.test.ts asserts the surface id 'settings', its title, the sort after Memory, and that Open settings shows it and writes no open row. The fast suite passed at commit 65218810.
- Criterion 2: met. page.test.ts draws stub sections out of order as models, agents, extensions, secrets, with each title and summary, and shows only two lines when a section has no summary. The suite passed at 65218810.
- Criterion 3: met. page.test.ts renders with models open and agents closed, replays the closed row's click, and renders again from the stored set; closing removes the row. The suite passed at 65218810.
- Criterion 4: met. page.test.ts adds the closed section to the open set and leaves the set alone for an open one, the named row carries data-scroll, and needsScroll allows one scroll per request. The suite passed at 65218810.
- Criterion 5: met. extensions/test/web/command.test.ts runs Extensions… with a stub context: showSurface receives 'settings' and the open set becomes ['extensions']. The suite passed at 65218810.
- Criterion 6: met. models/test/web/commands.test.ts and subagents/test/web/command.test.ts each show 'settings' and open ['agents']. The suite passed at 65218810.
- Criterion 7: met. models/test/web/picker.test.ts replays the family row: showSurface receives 'settings', the open set becomes ['agents'], and the picker closes. The suite passed at 65218810.
- Criterion 8: met. onboarding/test/web/onboarding.test.ts, subagents/test/web/command.test.ts and extensions/test/web/command.test.ts each assert an empty panels list. The suite passed at 65218810.
- Criterion 9: met. models/test/web/section.test.ts uses three stubbed providers, shows Anthropic with 'stored' and OpenCode Go with 'env', leaves out OpenAI, and reads '2 logins'. The suite passed at 65218810.
- Criterion 10: met. The same test replays Manage, which opens the dialog on anthropic, then Log in to a provider, which opens it on none. The suite passed at 65218810.
- Criterion 11: unmet. The notes' open findings and the divergence record the family-group assertion as not done: the test compares text positions only, so a definition drawn in the pinned group still passes.
- Criterion 12: met. extensions/test/web/section.test.ts asserts the project decision with About this setup, the secrets line, the scope, the On and Available groups with source, layer and switch, and a core row's switch on and disabled, against stubbed system info. The suite passed at 65218810.
- Criterion 13: met. The tests that existed moved: trust.test.ts and fixture.ts are byte-identical renames, and the status line test keeps its behavior assertions and renames the owner. New actions and system tests cover the moved actions, codemode probes extensions/decide, and the onboarding flow calls the extensions endpoints. The suite passed at 65218810.
- Criterion 14: unmet. The notes' open findings and the divergence record the move menus, the family editor's control and the definition form as not replayed, and no source records a pass on the base revision for the controls that do have tests.
- Criterion 15: unmet. extensions/mcp/test/web/details.test.ts renders the point through Provided with mcp's registered facet, not the Extensions section's open row, and the notes record the real-row test as not done.
- Criterion 16: met. Commit 9cf2e8abc added six screenshots from a standalone server of this checkout: all closed, each section open and 390 px. The page draws a 768 px column, 12 px sides, 14 px rows, a 14 px medium title, a 12 px monospace summary, a hairline border and order 80 after Memory. The divergence records the user's acceptance of the wrapped title at 390 px and the 6 px body gap.
- Criterion 17: met. docs/extensions/core-tier.md lists settings and extensions with their layer, why they are core and the moved extensions.extension-details point. docs/settings.md, README.md, AGENTS.md and the READMEs of onboarding, models, subagents, mcp, parallel, setup, tailscale, wire, workspaces and info name the Settings page and its sections, and no remaining tab reference sends a configuration task to a removed tab.
- docs/extensions/server.md: extra file. The Files list names only docs/extensions/core-tier.md and docs/settings.md for docs/. This file changes 'onboarding' to 'the extensions extension'.
- docs/subagents.md: extra file. The Files list does not name it. It changes 'the Agents panel' to the Settings page's Agents & model families section.
- extensions/info/README.md: extra file. The Files list does not name extensions/info/. Its line that sent the reader to the Extensions tab now names the Settings section.
- backlog/assets/ult-95.10/settings-page-all-closed.png: extra file. The Files list names no backlog/ path. It holds the all-closed screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-models-open.png: extra file. The Files list names no backlog/ path. It holds the Models & logins open screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-agents-open.png: extra file. The Files list names no backlog/ path. It holds the Agents & model families open screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-extensions-open.png: extra file. The Files list names no backlog/ path. It holds the Extensions open screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-phone-390.png: extra file. The Files list names no backlog/ path. It holds the 390 px screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-phone-extensions-open.png: extra file. The Files list names no backlog/ path. It holds the second 390 px screenshot from commit 9cf2e8abc.

---

author: landing-audit
created: 2026-12-13T16:16:45Z

---

Landing audit #28170 checked bda89c1: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T16:18:31Z

---

Landing audit #28408 checked bda89c1: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T16:21:04Z

---

Landing audit #28563 checked 0b31542: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T16:28:55Z

---

Landing audit #28835 checked 0b31542: blocked.
- Criterion 1: met. Audit #27830 checked 149cae39b. I re-read extensions/settings/test/web/facet.test.ts: it asserts the id 'settings', the title, surfaceItems([memory, settings]) as ['memory','settings'], the command showing the surface, and no open row. The sole commit since, 2c05114e1, edits one blank line in the login test.
- Criterion 2: met. Audit #27830. I re-read extensions/settings/test/web/page.test.ts and order.test.ts: four stub sections out of order draw as models, agents, extensions, secrets, each with its title and summary.
- Criterion 3: met. Audit #27830. page.test.ts renders one open and one closed section, replays the closed row's click and renders again from the stored set.
- Criterion 4: met. Audit #27830. page.test.ts and order.test.ts check that only a closed section joins the open set, that the named row carries data-scroll, and that one request scrolls once. Commit 2c05114e1 touches neither file.
- Criterion 5: met. Audit #27830. extensions/test/web/command.test.ts runs Extensions... and gets surface 'settings' with ['extensions'] open. Commit 2c05114e1 and the unchanged task text and divergence do not affect it.
- Criterion 6: met. Audit #27830. models/test/web/commands.test.ts and subagents/test/web/command.test.ts each show 'settings' and open ['agents'].
- Criterion 7: met. Audit #27830. models/test/web/picker.test.ts replays the family row: 'settings' shows, 'agents' opens, the picker closes.
- Criterion 8: met. Audit #27830. onboarding/test/web/onboarding.test.ts, subagents/test/web/command.test.ts and extensions/test/web/command.test.ts each assert an empty panels list.
- Criterion 9: met. Audit #27830. models/test/web/section.test.ts shows Anthropic with 'stored' and OpenCode Go with 'env', leaves out OpenAI, and reads '2 logins' and '1 login'.
- Criterion 10: met. Audit #27830. The same test replays Manage, which opens the dialog on anthropic, then Log in to a provider, which opens it on none. Commit 149cae39b keeps that order and only restores the ordinary search after an edit.
- Criterion 11: unmet. The task notes and the divergence record the family-group assertion as not done. The test compares text positions only, so a definition drawn in the pinned group still passes.
- Criterion 12: met. Audit #27830. extensions/test/web/section.test.ts asserts the decision with About this setup, the secrets line, the scope, the On and Available rows with source, layer and switch, and a core row's switch on and disabled.
- Criterion 13: met. Audit #27830. The tests moved to extensions/extensions/test/ and extensions/codemode/ with their behavior assertions, and the owner name changed. I checked that onboarding loses panel.tsx, choices.tsx, parts.tsx, points.tsx, trust.test.ts and fixture.ts.
- Criterion 14: unmet. The notes' open findings say the move menus, the family editor and the definition form were not replayed, and no source records a pass on the base revision.
- Criterion 15: unmet. extensions/mcp/test/web/details.test.ts renders the point through Provided with mcp's registered facet, not the Extensions section's open row. The notes record the real-row test as not done.
- Criterion 16: met. Audit #27830. Commit 9cf2e8abc added six screenshots under backlog/assets/ult-95.10/: all closed, each section open and 390 px, from a standalone server of this checkout. The divergence records the user's acceptance of the wrapped title at 390 px and the 6 px body gap. Nothing since changed them.
- Criterion 17: met. Audit #27830 checked the named pages. I re-read docs/extensions/core-tier.md, docs/settings.md, README.md and AGENTS.md: each names the Settings page, and core-tier.md lists settings and extensions with their layer, reason and the moved extensions.extension-details point.
- Criterion 18 (not in the task): unmet. The reviewed ranges end at 149cae39b and commit 2c05114e1 follows. The Review section's Fixed line names no commit, and the open P2 findings on criteria 11, 14, 15, 16 and the login search carry 'Not done' or 'Needs the user's decision'.
- docs/extensions/server.md: extra file. The Files list names only docs/extensions/core-tier.md and docs/settings.md under docs/. This file replaces onboarding with the extensions extension.
- docs/subagents.md: extra file. The Files list does not name it. It replaces 'the Agents panel' with the Settings section.
- extensions/info/README.md: extra file. The Files list does not name extensions/info/. Its Extensions tab line now names the Settings section.
- backlog/assets/ult-95.10/settings-page-all-closed.png: extra file. The Files list names no backlog/ path. It holds the all-closed screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-models-open.png: extra file. The Files list names no backlog/ path. It holds the Models & logins open screenshot.
- backlog/assets/ult-95.10/settings-page-agents-open.png: extra file. The Files list names no backlog/ path. It holds the Agents & model families open screenshot.
- backlog/assets/ult-95.10/settings-page-extensions-open.png: extra file. The Files list names no backlog/ path. It holds the Extensions open screenshot.
- backlog/assets/ult-95.10/settings-page-phone-390.png: extra file. The Files list names no backlog/ path. It holds the 390 px screenshot.
- backlog/assets/ult-95.10/settings-page-phone-extensions-open.png: extra file. The Files list names no backlog/ path. It holds the second 390 px screenshot.

---

author: landing-audit
created: 2026-12-13T16:35:05Z

---

Landing audit #28944 checked 0b31542: passed with findings.
- Criterion 1: met. Audit #28835 checked this tip, 0b31542. I re-read extensions/settings/test/web/facet.test.ts: it asserts the surface id 'settings', the title 'Settings', surfaceItems([memory, settings]) as ['memory','settings'], and that Open settings shows the surface and writes no open row.
- Criterion 2: met. Audit #28835. I re-read page.test.ts and order.test.ts: stub sections given out of order draw as models, agents, extensions and secrets, each with its title and summary, and a section without a summary shows only its title.
- Criterion 3: met. Audit #28835. page.test.ts renders one open section and one closed, replays the closed row's click, and renders again from the stored set; closing removes the row.
- Criterion 4: met. Audit #28835. page.test.ts and order.test.ts add only the closed section to the open set, mark the named row with the scroll request, and scroll once per request.
- Criterion 5: met. Audit #28835. extensions/extensions/test/web/command.test.ts runs Extensions... with a stub context: showSurface receives 'settings', ext.settings.open becomes ['extensions'], and the facet declares no panel.
- Criterion 6: met. Audit #28835. extensions/models/test/web/commands.test.ts and extensions/subagents/test/web/command.test.ts each show 'settings' and open ['agents'].
- Criterion 7: met. Audit #28835. extensions/models/test/web/picker.test.ts replays the family row: 'settings' shows, 'agents' opens, and the picker closes.
- Criterion 8: met. Audit #28835. extensions/onboarding/test/web/onboarding.test.ts, extensions/subagents/test/web/command.test.ts and extensions/extensions/test/web/command.test.ts each assert an empty panel list.
- Criterion 9: met. Audit #28835. extensions/models/test/web/section.test.ts uses three stubbed providers: Anthropic with 'stored', OpenCode Go with 'env', OpenAI absent, and the row reads '2 logins' and '1 login'.
- Criterion 10: met. Audit #28835. The same test replays Manage, which opens the dialog on anthropic, then Log in to a provider, which opens it on none.
- Criterion 11: unmet. The notes record the family-group assertion as Not done, and extensions/subagents/test/web/section.test.ts compares text positions, so a definition drawn in the pinned group still passes. Accepted: Card 135 named this test gap and the user answered 'Submit now', which the divergence records.
- Criterion 12: met. Audit #28835. extensions/extensions/test/web/section.test.ts asserts the project decision with About this setup, the secrets line, the scope choice, the On and Available groups with source, layer and switch, and a core row's switch on and disabled.
- Criterion 13: met. Audit #28835. The tests moved to extensions/extensions/test/ and extensions/codemode/ with their behavior assertions and the owner name changed. I checked that the folders now hold actions, trust, system, choices, statusline, section and command tests.
- Criterion 14: unmet. The notes record the move menus, the family editor and the definition form as not replayed, and no source records a pass on the base revision. Accepted: Card 135 named the replays of the move menus, the family editor and the definition form, and the user answered 'Submit now'.
- Criterion 15: unmet. extensions/mcp/test/web/details.test.ts renders the point through Provided with mcp's registered facet, not the Extensions section's open row. Accepted: Card 135 named the test that renders the real Extensions row with mcp's own contribution, and the user answered 'Submit now'.
- Criterion 16: met. Commit 9cf2e8abc added six screenshots under backlog/assets/ult-95.10/ next to settings-page-mock.png. I opened settings-page-all-closed.png (three closed rows with their summaries, Settings after Memory) and settings-page-phone-390.png (the page at 390 px). The divergence records the user's acceptance of the wrapped title and the 6 px body gap.
- Criterion 17: met. Audit #28835 checked the named pages. I re-read docs/extensions/core-tier.md (settings and extensions with their layer, why they are core, and the moved extensions.extension-details point), docs/settings.md, README.md and AGENTS.md: each names the Settings page and sends no configuration task to a removed tab.
- Criterion 18 (not in the task): unmet. The reviewed ranges end at 149cae39b and 2c05114e1 follows the last reviewed tip. The six fixes are named only in commit 182437f1f's message, not in the notes' Fixed line. Accepted: The override names 2c05114e1 as the reviewer's own P3, and the commit deletes one blank line at the end of extensions/models/test/web/login.test.ts and changes nothing else. The other P0 to P2 findings have stated outcomes in commit 182437f1f's message, in card 135's answer and in the accepted departures.
- docs/extensions/server.md: extra file. The Files list names only docs/extensions/core-tier.md and docs/settings.md under docs/. Accepted: The line it changed named onboarding as a reader of the manager's list for the extension list, which this task moves to the extensions extension; the override names the file.
- docs/subagents.md: extra file. The Files list does not name it. Accepted: The file sent the reader to the Agents panel twice, and this task removes that panel.
- extensions/info/README.md: extra file. The Files list does not name extensions/info/. Accepted: Criterion 17 asks the READMEs that named the Extensions or Agents tab to name the Settings section instead, and this README held such a line.
- backlog/assets/ult-95.10/settings-page-all-closed.png: extra file. The Files list names no backlog/ path. Accepted: Criterion 16 asks for screenshots next to settings-page-mock.png in this folder.
- backlog/assets/ult-95.10/settings-page-models-open.png: extra file. The Files list names no backlog/ path. Accepted: Criterion 16 asks for a screenshot of each section open, next to the mock in this folder.
- backlog/assets/ult-95.10/settings-page-agents-open.png: extra file. The Files list names no backlog/ path. Accepted: Criterion 16 asks for a screenshot of each section open, next to the mock in this folder.
- backlog/assets/ult-95.10/settings-page-extensions-open.png: extra file. The Files list names no backlog/ path. Accepted: Criterion 16 asks for a screenshot of each section open, next to the mock in this folder.
- backlog/assets/ult-95.10/settings-page-phone-390.png: extra file. The Files list names no backlog/ path. Accepted: Criterion 16 asks for a screenshot at 390 px, next to the mock in this folder.
- backlog/assets/ult-95.10/settings-page-phone-extensions-open.png: extra file. The Files list names no backlog/ path. Accepted: Criterion 16 asks for a screenshot at 390 px, next to the mock in this folder.

---

author: landing-audit
created: 2026-12-13T16:40:16Z

---

Landing audit #29308 checked 29642a2: blocked.
- Criterion 1: met. Audit #28944 checked commit 0b31542 (src 2c05114e1) and read extensions/settings/test/web/facet.test.ts: the surface id 'settings', the title, the sort after Memory, and the command showing it with no open row. I compared the commits 2c05114e1, 9c8c18c1a and 97884c087: none touches extensions/settings/.
- Criterion 2: met. Audit #28944 checked commit 0b31542. extensions/settings/test/web/page.test.ts draws stub sections given out of order as models, agents, extensions and secrets, each with its title and summary. No commit since changes that file.
- Criterion 3: met. Audit #28944 checked commit 0b31542. page.test.ts renders one open section and one closed, replays the closed row's click, and renders again from the stored set. No commit since changes that file.
- Criterion 4: met. Audit #28944 checked commit 0b31542. page.test.ts and order.test.ts add only the closed section to the open set, mark the named row with the scroll request, and scroll once per request. No commit since changes those files.
- Criterion 5: met. Audit #28944 checked commit 0b31542. extensions/extensions/test/web/command.test.ts runs Extensions… with a stub context: showSurface receives 'settings', the open set becomes ['extensions'], and the facet declares no panel. No commit since changes that file.
- Criterion 6: met. Audit #28944 checked commit 0b31542. extensions/models/test/web/commands.test.ts and extensions/subagents/test/web/command.test.ts each show 'settings' and open ['agents']. No commit since changes those files.
- Criterion 7: met. Audit #28944 checked commit 0b31542. extensions/models/test/web/picker.test.ts replays the family row: 'settings' shows, 'agents' opens, and the picker closes. No commit since changes that file.
- Criterion 8: met. Audit #28944 checked commit 0b31542. extensions/onboarding/test/web/onboarding.test.ts, extensions/subagents/test/web/command.test.ts and extensions/extensions/test/web/command.test.ts each assert an empty panel list. The merge changed extensions/onboarding/test/onboarding-flow.test.ts, not the web test.
- Criterion 9: met. Audit #28944 checked commit 0b31542. extensions/models/test/web/section.test.ts uses three stubbed providers: Anthropic with 'stored', OpenCode Go with 'env', OpenAI absent, and the row reads '2 logins' and '1 login'. Commits 2c05114e1 and earlier keep these assertions.
- Criterion 10: met. Audit #28944 checked commit 0b31542. The same test replays Manage, which opens the dialog on anthropic, then Log in to a provider, which opens it on none. The later commits change neither file.
- Criterion 11: unmet. The notes record this test as Not done, and extensions/subagents/test/web/section.test.ts slices the markup between family headings without asserting that the first family's definition falls inside its own slice, so a definition drawn in the pinned group still passes. No commit since audit #28944 changes that file.
- Criterion 12: met. Audit #28944 checked commit 0b31542. extensions/extensions/test/web/section.test.ts asserts the project decision with About this setup, the secrets line, the scope choice, the On and Available groups with source, layer and switch, and a core row's switch on and disabled against stubbed system info. No commit since changes that file.
- Criterion 13: met. I checked this again because commit 9c8c18c1a resolves conflicts in extensions/onboarding/test/onboarding-flow.test.ts and test/e2e/extension-resources.test.ts and commit 97884c087 changes extensions/extensions/test/system.test.ts. All three follow main's removal of server.system().skills with projectSkills(...) and keep the same behavior assertions, the moved tests sit in extensions/extensions/test/ and extensions/codemode/, they name extensions as the owner, and the divergence records pnpm test --run passing 265 files and 1743 tests.
- Criterion 14: unmet. The notes record the move menus, the family editor and the definition form as not replayed, and no source records a pass on the base revision.
- Criterion 15: unmet. extensions/mcp/test/web/details.test.ts renders the point through Provided with mcp's registered facet, not the Extensions section's open row, and the notes record the real-row test as not done.
- Criterion 16: met. Audit #28944 checked commit 0b31542 and opened settings-page-all-closed.png and settings-page-phone-390.png, added by commit 9cf2e8abc. I compared the commits since then: none touches extensions/settings/ or backlog/assets/ult-95.10/, and the divergence records the user's acceptance of the wrapped title and the 6 px body gap.
- Criterion 17: met. I checked this again because the merge changed docs/settings.md. I read docs/extensions/core-tier.md (settings and extensions with their layer, why they are core, and the moved extensions.extension-details point), docs/settings.md, README.md and AGENTS.md at tip 97884c087: each names the Settings page and its sections, and no configuration task goes to a removed tab.
- Criterion 18 (not in the task): unmet. The last reviewed range in the task notes ends at 149cae39b, and the commits 2c05114e1, 9c8c18c1a and 97884c087 follow it with no Review follow-up covering them. The review record's Fixed line names no commit, and the P2 findings on criteria 11, 14 and 15 read 'Not done'.
- backlog/assets/ult-95.10/settings-page-all-closed.png: extra file. The Files list names no backlog/ path.
- backlog/assets/ult-95.10/settings-page-models-open.png: extra file. The Files list names no backlog/ path.
- backlog/assets/ult-95.10/settings-page-agents-open.png: extra file. The Files list names no backlog/ path.
- backlog/assets/ult-95.10/settings-page-extensions-open.png: extra file. The Files list names no backlog/ path.
- backlog/assets/ult-95.10/settings-page-phone-390.png: extra file. The Files list names no backlog/ path.
- backlog/assets/ult-95.10/settings-page-phone-extensions-open.png: extra file. The Files list names no backlog/ path.
- docs/extensions/server.md: extra file. The Files list names only docs/extensions/core-tier.md and docs/settings.md under docs/.
- docs/subagents.md: extra file. The Files list does not name it.
- extensions/info/README.md: extra file. The Files list does not name extensions/info/.

---

author: landing-audit
created: 2026-12-13T16:45:30Z

---

Landing audit #29509 checked c758276: blocked.
- Criterion 1: met. Audit #29308 checked 29642a2 and read extensions/settings/test/web/facet.test.ts: the id 'settings', the title, the sort after Memory, and the command showing it with no open row. cdfd57d5 does not touch extensions/settings/.
- Criterion 2: met. Audit #29308 checked 29642a2. page.test.ts draws stub sections given out of order as models, agents, extensions and secrets, each with its title and summary. cdfd57d5 does not change that file.
- Criterion 3: met. Audit #29308 checked 29642a2. page.test.ts renders one open section and one closed, replays the closed row's click, and renders again from the stored set. cdfd57d5 does not change that file.
- Criterion 4: met. Audit #29308 checked 29642a2. page.test.ts and order.test.ts add only the closed section to the open set, mark the named row with the scroll request, and scroll once per request.
- Criterion 5: met. Audit #29308 checked 29642a2. extensions/extensions/test/web/command.test.ts runs Extensions... with a stub context: showSurface receives 'settings', and the open set becomes ['extensions'].
- Criterion 6: met. Audit #29308 checked 29642a2. extensions/models/test/web/commands.test.ts and extensions/subagents/test/web/command.test.ts each show 'settings' and open ['agents']. cdfd57d5 does not change the command test.
- Criterion 7: met. Audit #29308 checked 29642a2. extensions/models/test/web/picker.test.ts replays the family row: 'settings' shows, 'agents' opens, and the picker closes.
- Criterion 8: met. Audit #29308 checked 29642a2. onboarding/test/web/onboarding.test.ts, subagents/test/web/command.test.ts and extensions/test/web/command.test.ts each assert an empty panel list.
- Criterion 9: met. Audit #29308 checked 29642a2. extensions/models/test/web/section.test.ts uses three stubbed providers: Anthropic with 'stored', OpenCode Go with 'env', OpenAI absent, and the row reads '2 logins' and '1 login'.
- Criterion 10: met. Audit #29308 checked 29642a2. The same test replays Manage, which opens the dialog on anthropic, then Log in to a provider, which opens it on none.
- Criterion 11: met. I checked this again because cdfd57d5 changes section.test.ts. It slices each family's rows between the family headings, asserts coordinator inside Default and not Review, asserts reviewer the other way, and puts a pinned definition after 'Own model' in no family's slice. The commit ran it: 11 tests pass.
- Criterion 12: met. Audit #29308 checked 29642a2. extensions/extensions/test/web/section.test.ts asserts the decision with About this setup, the secrets line, the scope, the On and Available rows with source, layer and switch, and a core row's switch on and disabled.
- Criterion 13: met. Audit #29308 checked 29642a2: the moved tests sit in extensions/extensions/test/ and extensions/codemode/ with their behaviour assertions, and they name extensions as the owner. cdfd57d5 moves no existing test.
- Criterion 14: unmet. The definition form's submit is replayed by no fast test, and the branch's follow-up admits it is not done. No source records a pass on the base revision either.
- Criterion 15: unmet. extensions/mcp/test/web/details.test.ts renders the point through Provided with mcp's registered facet, not the Extensions section's open row. The divergence and commit cdfd57d5 record the real-row test as not done.
- Criterion 16: met. Audit #29308 checked 29642a2 and the six screenshots of commit 9cf2e8abc, and the user accepted the wrapped title and the 6 px gap. cdfd57d5 touches no screenshot and no settings file.
- Criterion 17: met. Audit #29308 checked 29642a2: core-tier.md lists settings and extensions with their layer, why they are core and the moved point; the other named pages send no configuration task to a removed tab. cdfd57d5 changes no docs.
- Criterion 18 (not in the task): unmet. The last reviewed range ends at 149cae39b, and 2c05114e1, 9c8c18c1a, 97884c087 and cdfd57d5 follow it. The P2 finding on criterion 15 has no result line in the review record.
- backlog/assets/ult-95.10/settings-page-all-closed.png: extra file. The Files list names no backlog/ path.
- backlog/assets/ult-95.10/settings-page-models-open.png: extra file. The Files list names no backlog/ path.
- backlog/assets/ult-95.10/settings-page-agents-open.png: extra file. The Files list names no backlog/ path.
- backlog/assets/ult-95.10/settings-page-extensions-open.png: extra file. The Files list names no backlog/ path.
- backlog/assets/ult-95.10/settings-page-phone-390.png: extra file. The Files list names no backlog/ path.
- backlog/assets/ult-95.10/settings-page-phone-extensions-open.png: extra file. The Files list names no backlog/ path.
- docs/extensions/server.md: extra file. The Files list names only docs/extensions/core-tier.md and docs/settings.md under docs/.
- docs/subagents.md: extra file. The Files list does not name this file.
- extensions/info/README.md: extra file. The Files list does not name extensions/info/.

---

author: landing-audit
created: 2026-12-13T16:48:02Z

---

Landing audit #29640 checked c758276: blocked.
- Criterion 1: met. Audit #29308 checked commit 29642a2 (src 97884c087) and read extensions/settings/test/web/facet.test.ts: the surface id 'settings', the title, the sort after Memory, and the command showing it with no open row. The only commit since, cdfd57d5, changes two files under extensions/subagents/test/web/, and neither the task text nor the divergence touches this criterion.
- Criterion 2: met. Audit #29308 checked commit 29642a2. extensions/settings/test/web/page.test.ts draws stub sections given out of order as models, agents, extensions and secrets, each with its title and summary. No commit since changes that file.
- Criterion 3: met. Audit #29308 checked commit 29642a2. page.test.ts renders one open section and one closed, replays the closed row's click, and renders again from the stored set. No commit since changes that file.
- Criterion 4: met. Audit #29308 checked commit 29642a2. page.test.ts and order.test.ts add only the closed section to the open set, mark the named row with the scroll request, and scroll once per request. No commit since changes those files.
- Criterion 5: met. Audit #29308 checked commit 29642a2. extensions/extensions/test/web/command.test.ts runs Extensions… with a stub context: showSurface receives 'settings', the open set becomes ['extensions'], and the facet declares no panel. No commit since changes that file.
- Criterion 6: met. Audit #29308 checked commit 29642a2. extensions/models/test/web/commands.test.ts and extensions/subagents/test/web/command.test.ts each show 'settings' and open ['agents']. No commit since changes those files.
- Criterion 7: met. Audit #29308 checked commit 29642a2. extensions/models/test/web/picker.test.ts replays the family row: 'settings' shows, 'agents' opens, and the picker closes. No commit since changes that file.
- Criterion 8: met. Audit #29308 checked commit 29642a2. extensions/onboarding/test/web/onboarding.test.ts, extensions/subagents/test/web/command.test.ts and extensions/extensions/test/web/command.test.ts each assert an empty panel list. No commit since changes those files.
- Criterion 9: met. Audit #29308 checked commit 29642a2. extensions/models/test/web/section.test.ts uses three stubbed providers: Anthropic with 'stored', OpenCode Go with 'env', OpenAI absent, and the row reads '2 logins' and '1 login'. No commit since changes that file.
- Criterion 10: met. Audit #29308 checked commit 29642a2. The same test replays Manage, which opens the dialog on anthropic, then Log in to a provider, which opens it on none. No commit since changes that file.
- Criterion 11: met. I checked it again because commit cdfd57d5 changed extensions/subagents/test/web/section.test.ts and added move.test.ts. The test now slices each family's section between the family headings: 'coordinator' sits in Default's slice and not Review's, 'reviewer' the other way, and a definition that pins its own model sits after the pinned heading in no family's slice. The same test states each family's model and thinking level, the assigned feature, the pinned group last, and both actions. The commit message and the divergence record the subagents suite and the full 265-file, 1743-test run passing.
- Criterion 12: met. Audit #29308 checked commit 29642a2. extensions/extensions/test/web/section.test.ts asserts the project decision with About this setup, the secrets line, the scope choice, the On and Available groups with source, layer and switch, and a core row's switch on and disabled against stubbed system info. No commit since changes that file.
- Criterion 13: met. Audit #29308 checked commit 29642a2. The moved tests sit in extensions/extensions/test/ and extensions/codemode/, they name extensions as the owner, and the behavior assertions are unchanged. The divergence records pnpm test --run passing 265 files and 1743 tests at this tip.
- Criterion 14: unmet. I checked it again because cdfd57d5 added extensions/subagents/test/web/move.test.ts, which replays the agent move and asserts the saved definition carries the chosen family and no model pin. Still absent: a replay of the definition form's own submit, a replay of the family editor's popover save, and a record of a pass on the base revision. Accepted: The override says the definition form's submit was named on card 135 together with the replays of the move menus and the family editor, and the user answered 'Submit now'; audit #28944 accepted the same finding on that basis.
- Criterion 15: unmet. extensions/mcp/test/web/details.test.ts renders the point through Provided with mcp's registered facet, not the Extensions section's real open row, and the notes record the combined test as reverted because the section renders an empty tree under the mcp suite's mocks. Accepted: The override says the combined row test was named on card 135 as 'one test that renders the real Extensions row with mcp's own contribution' and the user answered 'Submit now'; audit #28944 accepted the same finding on that basis.
- Criterion 16: met. Audit #29308 checked commit 29642a2 and opened settings-page-all-closed.png and settings-page-phone-390.png, added by commit 9cf2e8abc next to settings-page-mock.png. I listed backlog/assets/ult-95.10/ at the tip: the six screenshots are present, no commit since 97884c087 touches them, and the divergence records the user's acceptance of the wrapped title and the 6 px body gap.
- Criterion 17: met. Audit #29308 checked commit 29642a2 and read docs/extensions/core-tier.md (settings and extensions with their layer, why they are core, and the moved extensions.extension-details point), docs/settings.md, README.md and AGENTS.md. No commit since cdfd57d5 changes any document.
- Criterion 18 (not in the task): unmet. The Review record's last reviewed commit is 149cae39b, and git log 149cae39b..cdfd57d5 shows 2c05114e1, 9c8c18c1a, 97884c087 and cdfd57d5 after it, so the ranges do not end at the tip. The P2 results also read 'Not done' or 'Criterion 15 stays open with its reason', not 'fixed in <commit>', 'no change: <reason>' or 'user decision: <decision>'.
- docs/extensions/server.md: extra file. The Files list names only docs/extensions/core-tier.md and docs/settings.md under docs/. This file replaces onboarding with the extensions extension. Accepted: The override says its line sent the reader to a tab this task removes, which criterion 17 requires to be changed, and the task notes record it under 'Scope additions, for the Files list'.
- docs/subagents.md: extra file. The Files list does not name it. It replaces the Agents panel with the Settings page's section. Accepted: The override says its line sent the reader to a tab this task removes, which criterion 17 requires to be changed, and the task notes record it under 'Scope additions, for the Files list'.
- extensions/info/README.md: extra file. The Files list does not name extensions/info/. Its Extensions tab line now names the Settings section. Accepted: The override says its line sent the reader to a tab this task removes, which criterion 17 requires to be changed, and the task notes record it under 'Scope additions, for the Files list'.
- backlog/assets/ult-95.10/settings-page-all-closed.png: extra file. The Files list names no backlog/ path. It holds the all-closed screenshot that criterion 16 asks for. Accepted: The override says criterion 16 asks for the screenshots next to settings-page-mock.png in this folder.
- backlog/assets/ult-95.10/settings-page-models-open.png: extra file. The Files list names no backlog/ path. It holds the Models & logins open screenshot that criterion 16 asks for. Accepted: The override says criterion 16 asks for the screenshots next to settings-page-mock.png in this folder.
- backlog/assets/ult-95.10/settings-page-agents-open.png: extra file. The Files list names no backlog/ path. It holds the Agents & model families open screenshot that criterion 16 asks for. Accepted: The override says criterion 16 asks for the screenshots next to settings-page-mock.png in this folder.
- backlog/assets/ult-95.10/settings-page-extensions-open.png: extra file. The Files list names no backlog/ path. It holds the Extensions open screenshot that criterion 16 asks for. Accepted: The override says criterion 16 asks for the screenshots next to settings-page-mock.png in this folder.
- backlog/assets/ult-95.10/settings-page-phone-390.png: extra file. The Files list names no backlog/ path. It holds the 390 px screenshot that criterion 16 asks for. Accepted: The override says criterion 16 asks for the screenshots next to settings-page-mock.png in this folder.
- backlog/assets/ult-95.10/settings-page-phone-extensions-open.png: extra file. The Files list names no backlog/ path. It holds the second 390 px screenshot. Accepted: The override says criterion 16 asks for the screenshots next to settings-page-mock.png in this folder.

---

author: landing-audit
created: 2026-12-13T16:52:46Z

---

Landing audit #29728 checked c758276: blocked.
- Criterion 1: met. Audit #29640 checked commit c758276, this tip, and read extensions/settings/test/web/facet.test.ts: the surface id 'settings', the title, the sort after Memory, and the command showing it with no open row. The commits, the divergence and the notes' new review section change nothing that this criterion rests on.
- Criterion 2: met. Audit #29640 checked this tip: extensions/settings/test/web/page.test.ts draws stub sections given out of order as models, agents, extensions and secrets, each with its title and summary. Nothing since that audit changes the file.
- Criterion 3: met. Audit #29640 checked this tip: page.test.ts renders one open section and one closed, replays the closed row's click, and renders again from the stored set. Nothing since changes that file.
- Criterion 4: met. Audit #29640 checked this tip: page.test.ts and order.test.ts add only the closed section to the open set, mark the named row with the scroll request, and scroll once per request.
- Criterion 5: met. Audit #29640 checked this tip: extensions/extensions/test/web/command.test.ts runs Extensions... with a stub context, showSurface receives 'settings' and the open set becomes ['extensions'].
- Criterion 6: met. Audit #29640 checked this tip: extensions/models/test/web/commands.test.ts and extensions/subagents/test/web/command.test.ts each show 'settings' and open ['agents'].
- Criterion 7: met. Audit #29640 checked this tip: extensions/models/test/web/picker.test.ts replays the family row, 'settings' shows, 'agents' opens, the picker closes.
- Criterion 8: met. Audit #29640 checked this tip: the onboarding, subagents and extensions web tests each assert an empty panel list.
- Criterion 9: met. Audit #29640 checked this tip: extensions/models/test/web/section.test.ts uses three stubbed providers, Anthropic with 'stored', OpenCode Go with 'env', OpenAI absent, and the row reads '2 logins' and '1 login'.
- Criterion 10: met. Audit #29640 checked this tip: the same test replays Manage, which opens the dialog on anthropic, then Log in to a provider, which opens it on none.
- Criterion 11: met. Audit #29640 checked this tip and found it met after cdfd57d5. I re-read extensions/subagents/test/web/section.test.ts at the tip: lines 177 to 182 slice the Default and Review groups and assert 'coordinator' in Default's slice only and 'reviewer' in Review's only, and lines 248 to 251 put the pinned definition in no family's slice. Commit cdfd57d5 records 11 tests passing.
- Criterion 12: met. Audit #29640 checked this tip: extensions/extensions/test/web/section.test.ts asserts the project decision with About this setup, the secrets line, the scope choice, the On and Available groups with source, layer and switch, and a core row's switch on and disabled.
- Criterion 13: met. Audit #29640 checked this tip: the moved tests sit in extensions/extensions/test/ and extensions/codemode/, they name extensions as the owner, and the behavior assertions are unchanged.
- Criterion 14: unmet. No fast test replays the definition form's own submit: the form lives in extensions/models/families.tsx and no test in extensions/models/test/web/ or extensions/subagents/test/web/ reaches it. The family editor's popover save has no replay of its own, and no source records a pass of these tests on the base revision. Commit cdfd57d5 covers only the move menus.
- Criterion 15: unmet. extensions/mcp/test/web/details.test.ts renders the ExtensionDetails point through Provided, not the Extensions section's open row. The notes and commit cdfd57d5 record the combined test as attempted and reverted, because the section renders an empty tree under the mcp suite's mocks.
- Criterion 16: met. Audit #29640 checked the six screenshots of commit 9cf2e8abc at this tip. I opened backlog/assets/ult-95.10/settings-page-all-closed.png: three closed rows with their summaries and Settings after memory in the switcher. The divergence records the user's acceptance on 13 December 2026 of the 390 px title wrap and the 6 px body gap.
- Criterion 17: met. Audit #29640 checked this tip. I re-read docs/extensions/core-tier.md: lines 17 to 25 list settings and extensions in the core tier with why each is core and the moved extensions.extension-details point, and the named pages send no configuration task to a removed tab.
- Criterion 18 (not in the task): unmet. The reviewed ranges now end at cdfd57d5, which is the tip, but two P2 findings have no result in the required wording. The first-edit test is recorded as 'Fixed in 149cae39b' while the notes' open findings and commit 149cae39b say no fast test covers the first edit. The mutation finding, raised in the rounds 182437f1f..652188102 and 652188102..149cae39b, has no result line in any Review section. The family editor's popover save has no result line of its own either.
- backlog/assets/ult-95.10/settings-page-all-closed.png: extra file. The Files list names no backlog/ path. It holds the all-closed screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-models-open.png: extra file. The Files list names no backlog/ path. It holds the Models & logins open screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-agents-open.png: extra file. The Files list names no backlog/ path. It holds the Agents & model families open screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-extensions-open.png: extra file. The Files list names no backlog/ path. It holds the Extensions open screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-phone-390.png: extra file. The Files list names no backlog/ path. It holds the 390 px screenshot that criterion 16 asks for.
- backlog/assets/ult-95.10/settings-page-phone-extensions-open.png: extra file. The Files list names no backlog/ path. It holds the second 390 px screenshot.
- docs/extensions/server.md: extra file. The Files list names only docs/extensions/core-tier.md and docs/settings.md under docs/.
- docs/subagents.md: extra file. The Files list names only docs/extensions/core-tier.md and docs/settings.md under docs/.
- extensions/info/README.md: extra file. The Files list does not name extensions/info/.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Settings page landed on local `main` at `83edf1c`. It brings model logins, agents and model families, and extension controls into one page. The model picker keeps its provider search. `pnpm check` and all 1,750 fast tests passed. The user accepted the two layout differences and chose to land without separate tests for the family editor, the agent definition form, and the MCP servers in the open Extensions row. Criteria 14 and 15 remain unchecked. The task required the screenshots and related documentation, but the Files list did not name every file.
<!-- SECTION:FINAL_SUMMARY:END -->

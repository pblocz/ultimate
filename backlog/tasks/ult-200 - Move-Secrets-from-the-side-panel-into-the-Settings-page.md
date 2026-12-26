---
id: ULT-200
title: Move Secrets from the side panel into the Settings page
status: Done
assignee: []
created_date: '2026-12-25T18:49:44Z'
updated_date: '2026-12-26T00:50:05Z'
labels:
  - ui
  - settings
  - secrets
dependencies: []
priority: medium
type: feature
ordinal: 243000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Secrets panel is hard to reach: it is a tabless right-panel panel that only shows on the Agent surface, so the Secrets… command, the setup status-line fix and the MCP Add button do nothing when another surface is shown. Upstream moved Secrets out of the right panel into the Settings page as a section, opened by openSettings('secrets'). Do the same here: Secrets becomes a Settings section with a one-line summary and the existing list and editors, and the Secrets… command and secrets:open events open Settings at that section.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The `secrets` facet supplies the Settings section `secrets` titled `Secrets` through the `settings.section` point and declares no right-panel panel. Check: one fast test in `extensions/secrets/` over the facet: its provider returns `{ id: 'secrets', title: 'Secrets', ... }`, and `facet.panels` is absent or empty.
- [x] #2 The closed Secrets row reads `N set · M missing`: an unset declared secret counts as missing, a stored secret counts as set, and a declared secret supplied through a provider login (`via`) counts as set; with all set it reads `2 set · 0 missing`, with no secret listed `none needed`, and before the list loads it shows no summary. Check: one fast test in `extensions/secrets/` that renders the section hook with stubbed list data for five cases: mixed, via, all set, empty, unloaded.
- [x] #3 The open Secrets section shows the existing list with no second `Secrets` heading: the top line holds the `~/.ultimate/secrets.json` note and an **Add a secret** button; one list row shows per listed secret; with no secrets it shows `No enabled extension needs a secret.` Check: one fast test in `extensions/secrets/` that renders the body with stubbed list data and asserts those texts.
- [x] #4 **Secrets…** shows the Settings surface with the `secrets` section in the open set and requests it, from any surface. Check: one fast test in `extensions/secrets/`: run the command with a stub context from another surface; the surface is `settings`, the open set holds `secrets`, and the section request names `secrets`.
- [x] #5 `secrets:open` with no name shows Settings at `secrets`; with `{ name }` for a listed secret it also opens that row's editor once the list is loaded; a name not in the list opens the section and no editor. Check: one fast test in `extensions/secrets/` that calls the registered event handler with and without a listed name, asserts the settings surface, the open set and the section request, and renders the body with the listed data: the input `New value for <name>` shows for the listed name, and no input shows for the unlisted name.
- [x] #6 The Extensions section's Secrets line and each secret row's `Add`/`Replace` emit `secrets:open` (with the row name for a row link) and call no surface switch or panel open. Check: one fast test in `extensions/extensions/` that clicks the line and a row link in the rendered section with a stub and asserts the two emissions and no surface change.
- [x] #7 The open section's secret controls reach the actions: **Add a secret** opens the new-secret form; a row's `Add`/`Replace` opens a value field for that secret; `Delete` opens the `Delete this secret?` confirmation; saving a new or replaced secret calls `secrets.set` and emits `secrets:changed`; confirming Delete calls `secrets.delete` and emits `secrets:changed`; a failed action shows its message inline. Check: one fast test in `extensions/secrets/` that renders the body with stubbed list data and replays those buttons.
- [x] #8 The agent prompt guidance contains `Secrets section of the Settings page (⌘K → Secrets…)` in the `secrets` prompt section and in the `prompt` environment section. Check: one fast test in `extensions/secrets/` renders the `secrets` section, and the updated test in `extensions/prompt/test/environment-section.test.ts` asserts the phrase in the environment section.
- [x] #9 The missing-secret messages and notice contain `Secrets section of the Settings page (⌘K → Secrets…)`: MCP's missing-secret error, cloud's missing-token and missing-snapshot-key errors, the cloud notice, and the restore script's missing snapshot-key error. Check: `rg -nF 'Secrets section of the Settings page (⌘K → Secrets…)' extensions/mcp/server.ts extensions/cloud/server.ts lib/cloud.ts scripts/restore.ts` lists all four files.
- [x] #10 The docs and READMEs describe the Secrets section: the Settings section lists in `extensions/settings/README.md`, `README.md` and `AGENTS.md` name Secrets; `docs/extensions/core-tier.md` puts `secrets` in the layer with `models` and says it imports `settings` for the section point and `openSettings`, removes "the panel it opens" from the `extensions` → `secrets` edge, and names `secrets` among the `settings.section` providers; no file under `docs/`, `extensions/`, `lib/`, `scripts/`, `shared/`, `server/`, `test/`, `web/`, `README.md` or `AGENTS.md` says "Secrets panel", "the panel it opens" or "panel" in `extensions/secrets/`. Check: read the named pages, and run `rg -ni 'secrets panel' README.md AGENTS.md docs extensions lib scripts shared server test web` and `rg -ni 'panel' extensions/secrets docs/extensions/core-tier.md`; each prints no match.
- [x] #11 The closed row and open section match the approved mock at desktop width and 390 px. Check: screenshots of the branch's Settings page with the Secrets row closed and open, next to `secrets-section-closed.png`, `secrets-section-open.png` and `secrets-section-open-phone.png`.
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

The Secrets UI is a right-panel panel with no tab, declared by `extensions/secrets` and shown only on the Agent surface. The **Secrets…** command and the `secrets:open` event open that panel. Three other controls also emit `secrets:open`: the setup status-line item's fix for a missing secret, the MCP server row's **Add** button, and the Extensions section's Secrets line and per-secret links. On any other surface (Settings, System, a custom surface), these actions show nothing: the shell records the panel as open, but only the Agent surface mounts a panel region.

**Why:** the request is to move Secrets out of the right panel into the Settings page as a section, as upstream does, opened with `openSettings('secrets')`. Success: one page holds the configuration of every area, and every control that asks for a secret shows it there, from any surface.

### Outcome

The Secrets list and its editors are the **Secrets** section of the Settings page, and every command, event and button that opens a secret opens the Settings page at that section, on any surface.

### Approach

`extensions/secrets` stops declaring a right-panel panel and supplies a section through the `settings.section` point of `extensions/settings`, as `models`, `subagents` and `extensions` do. The section has id `secrets`, title `Secrets`, a one-line summary, and the existing list and editors as its body.

The **Secrets…** command opens the page with `openSettings(context, 'secrets')`. The `secrets:open` event handler calls `openSettings(ui, 'secrets')`; a `{ name }` payload also opens that row for editing once the list holds it, as it does today. The listener stays mounted through the extension's `overlay` slot because the section body exists only while its row is open, and the events come from other surfaces.

The section body follows the sibling sections: no second "Secrets" heading, and one top line with the existing storage note on the left and an **Add a secret** button (plus icon) on the right, as **Models & logins** has its note and **Log in to a provider**. Below it, the rows, the add form and the delete confirmation keep today's markup and behavior. The Extensions section keeps its Secrets line and its per-extension secret rows with today's words and links; their clicks emit `secrets:open` (with the row's name for a row link) and no longer switch to the Agent surface. The settings page orders `secrets` by title after the three named sections.

Every place that names the UI for secrets uses the phrase `Secrets section of the Settings page (⌘K → Secrets…)`, and none says "Secrets panel": the prompt sections of `secrets` and `prompt`, the missing-secret messages and notice of `mcp`, `cloud`, `lib/cloud.ts` and `scripts/restore.ts`, comments, READMEs and docs. Because `secrets` now imports `settings`, `docs/extensions/core-tier.md` moves `secrets` into the layer with `models`, records that it depends on the layer below (`settings`), and drops "the panel it opens" from the `extensions` → `secrets` edge. The existing `extensions/secrets/test/e2e/secrets-add.test.ts` opens **Secrets…** from the palette; it should still reach the section and is run as an extra check (not a criterion).

The approved look is the mock shown during refinement: the closed row in the Settings list with `2 set · 1 missing` at the right, and the open section with its top note and **Add a secret** button, three rows (one set, one missing, one set), and the action buttons, on desktop and at 390 px. Mock images (attached): [closed](../assets/ULT-200/secrets-section-closed.png), [open](../assets/ULT-200/secrets-section-open.png), [phone](../assets/ULT-200/secrets-section-open-phone.png).

### Scope

**Size:** one branch. The work spans three or more modules (`secrets`, `extensions`, `prompt`, `mcp`, `cloud`, `lib`, `scripts`), but the extra modules are only the wording that names the location, a mechanical change that stays with the move. No valid cut: a separate wording task would leave docs and prompts naming a removed panel between two landings, and the wording has no behavior without the move.

**Follow-up tasks:** none.

**Non-goals:**
- Do not change the secrets actions (`list`, `set`, `delete`), the `SecretsApi` service, `~/.ultimate/secrets.json` or its permissions.
- Do not change how a value is typed, shown, saved or cleared: show/hide toggle, no `<form>`, one-time-code field, Enter saves, Escape closes, values never returned.
- Do not change the setup check's rules, MCP's connection rules or cloud backup; only the words that point to where a secret is edited.
- Do not change the other Settings sections or the page's scope order, except for the Extensions section's secret links that now open the Secrets section.
- Do not change the Extensions section's Secrets line wording or remove it or its per-extension secret rows.
- Do not keep a right-panel Secrets panel or any other path that opens one.
- Do not change the durable UI key of the Settings page (`ext.settings.open`) or the shape of `ext.settings.open`.

**Files:**
- `extensions/secrets/`: web facet (Settings section, summary, command, `secrets:open` handler, body), server prompt text, README, tests.
- `extensions/extensions/`: `panel.tsx` Secrets line and row links, README, tests.
- `extensions/settings/README.md`: the section list, the order and the commands that open a section.
- `extensions/prompt/server.ts`: the environment section's sentence that points to the secret location.
- `extensions/mcp/`: the missing-secret error text, comments, README.
- `extensions/cloud/`: the missing-secret error texts, comments, README.
- `lib/cloud.ts`: the missing-token notice.
- `lib/env.ts`: the comment that names the secret store.
- `extensions/setup/`: the fix comment and README rows that name the Secrets section.
- `extensions/telegram/README.md`, `extensions/push/README.md`: the sentences that point to the Secrets section.
- `scripts/restore.ts`: the missing snapshot-key error text.
- `docs/extensions/core-tier.md`: the core layers, the `extensions` → `secrets` edge, and the `settings.section` providers.
- `docs/settings.md`, `docs/running.md`, `docs/extensions/places.md`, `docs/architecture/core-and-extensions.md`: the sentences that call the store the Secrets panel store or name the Secrets panel.
- `README.md`: the Settings section list and the right-panel sentence that says Secrets open from ⌘K.
- `AGENTS.md`: the Settings section list.

**Related tasks:** ULT-95.10 (Done) added the Settings page and its first three sections; this task reuses its section point and `openSettings`.

### Decisions

1. Secrets moves from the Agent right panel to the Settings page as a section; the **Secrets…** command and `secrets:open` open Settings at it. [user]
2. The wording that names the Secrets panel changes everywhere: docs, READMEs, comments, prompt sections, notices and error messages. [user]
3. The Extensions section keeps its Secrets line and per-extension secret rows with today's words; the line opens the Secrets section and a row link opens that secret's row. [user]

### Choices I made

- The closed row's summary reads `N set · M missing`; a stored secret and a declared secret supplied through a provider login (`via`) count as set, and a declared unset secret counts as missing. With no secret listed it reads `none needed`; while the list is not loaded it shows no summary. Reason: it matches the counts in the sibling rows, and `none needed` is the Extensions line's existing phrase.
- The section body has no second "Secrets" heading. Its top line holds the existing storage note and an **Add a secret** button with a plus icon, like **Models & logins** holds its note and **Log in to a provider**. Reason: section bodies do not repeat the row title, and the old `+` icon lost the heading it sat beside.
- The Extensions section's secret clicks emit `secrets:open` without switching surfaces, and the `known` guard on the `secrets.panel` command is removed. Reason: `secrets` is core tier and always installed, and the handler now opens Settings from any surface.
- The command id changes from `secrets.panel` to `secrets.open`; the palette title stays `Secrets…`. Reason: it no longer opens a panel.
- `secrets` goes in the core layer with `models` in `docs/extensions/core-tier.md`, because it imports `settings` (layer 1) and no layer-2 extension imports it.
- The summary counts a stored secret no enabled extension declares as set, and lists it as a row like today.
- The size signal shows (more than three modules), but the spread beyond `secrets`, `extensions` and the docs is the mechanical wording change, so it stays one task.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #373527.

Decision (user): update all wording that names the Secrets panel. Docs, READMEs, code comments, prompt sections, notices and error messages say the Secrets section of the Settings page instead, with the route ⌘K → Secrets…. This adds `extensions/prompt`, `extensions/mcp`, `extensions/cloud`, `lib/cloud.ts`, `scripts/restore.ts` and `extensions/secrets/server.ts` to the change, with their docs and tests.

Refinement in progress, #373527.

Independent refinement review of Draft 1 returned findings.

Settled as minor draft fixes (agent fixes, not user decisions):
- Criteria 9 and 10 fix one exact phrase: `Secrets section of the Settings page (⌘K → Secrets…)`. Criterion 10 checks the four message files with one fixed-string search.
- Criterion 11 adds the section-list check (each list names Secrets) and checks case-insensitively for any `Secrets panel` wording, the removed `panel it opens` line and the `panel` comments in `extensions/secrets`.
- Criteria 7 and 8 merge into one check of the controls the move touches (Add a secret button, Add/Replace, Delete, save and delete actions, inline errors); the detailed value-editor replay stays in the existing e2e checks.
- Criterion 3 asserts only the changed body parts: no second Secrets heading, the top note and Add a secret button, one row per listed secret, and the empty message.
- Criterion 2 adds the all-set case: `N set · 0 missing`.
- The Files list corrects `README.md` (settings section list and the right-panel sentence that says Secrets open from ⌘K) and `AGENTS.md` (the settings section list only). The non-goal for other Settings sections excepts the Extensions section's secret links.
- The existing `extensions/secrets/test/e2e/secrets-add.test.ts` is kept passing and run as an extra check, not as a criterion.
- `docs/extensions/core-tier.md`: `secrets` goes in the layer with `models` (it depends on layer 1 `settings`; no layer-2 extension imports it), recorded in criterion 11.

Open user decision: the Extensions section's Secrets line (keep as today, align wording, or remove).

Refinement in progress, #373527.

Draft 1 (unapproved), #373527.

### Problem

The Secrets UI is a right-panel panel with no tab, declared by `extensions/secrets` and shown only on the Agent surface. The **Secrets…** command and the `secrets:open` event open that panel. Three other controls also emit `secrets:open`: the setup status-line item's fix for a missing secret, the MCP server row's **Add** button, and the Extensions section's Secrets line and per-secret links. On any other surface (Settings, System, a custom surface), these actions show nothing: the shell records the panel as open, but only the Agent surface mounts a panel region.

**Why:** the request is to move Secrets out of the right panel into the Settings page as a section, as upstream does, opened with `openSettings('secrets')`. Success: one page holds the configuration of every area, and every control that asks for a secret shows it there, from any surface.

### Outcome

The Secrets list and its editors are the **Secrets** section of the Settings page, and every command, event and button that opens a secret opens the Settings page at that section, on any surface.

### Approach

`extensions/secrets` stops declaring a right-panel panel and supplies a section through the `settings.section` point of `extensions/settings`, as `models`, `subagents` and `extensions` do. The section has id `secrets`, title `Secrets`, a one-line summary, and the existing list and editors as its body.

The **Secrets…** command opens the page with `openSettings(context, 'secrets')`. The `secrets:open` event handler calls `openSettings(ui, 'secrets')`; a `{ name }` payload also opens that row for editing once the list holds it, as it does today. The listener stays mounted through the extension's `overlay` slot because the section body exists only while its row is open, and the events come from other surfaces.

The section body follows the sibling sections: no second "Secrets" heading, and one top line with the existing storage note on the left and an **Add a secret** button (plus icon) on the right, as **Models & logins** has its note and **Log in to a provider**. Below it, the rows, the add form and the delete confirmation keep today's markup and behavior. The Extensions section keeps its Secrets line and its per-extension secret rows with today's words and links; their clicks emit `secrets:open` (with the row's name for a row link) and no longer switch to the Agent surface. The settings page orders `secrets` by title after the three named sections.

Every place that names the UI for secrets uses the phrase `Secrets section of the Settings page (⌘K → Secrets…)`, and none says "Secrets panel": the prompt sections of `secrets` and `prompt`, the missing-secret messages and notice of `mcp`, `cloud`, `lib/cloud.ts` and `scripts/restore.ts`, comments, READMEs and docs. Because `secrets` now imports `settings`, `docs/extensions/core-tier.md` moves `secrets` into the layer with `models`, records that it depends on the layer below (`settings`), and drops "the panel it opens" from the `extensions` → `secrets` edge. The existing `extensions/secrets/test/e2e/secrets-add.test.ts` opens **Secrets…** from the palette; it should still reach the section and is run as an extra check (not a criterion).

The approved look is the mock shown during refinement: the closed row in the Settings list with `2 set · 1 missing` at the right, and the open section with its top note and **Add a secret** button, three rows (one set, one missing, one set), and the action buttons, on desktop and at 390 px. Mock images, kept in `/home/node/refine/ULT-200/` until approval and attached to the task after approval: `secrets-section-closed.png`, `secrets-section-open.png`, `secrets-section-open-phone.png`.

### Scope

**Size:** one branch. The work spans three or more modules (`secrets`, `extensions`, `prompt`, `mcp`, `cloud`, `lib`, `scripts`), but the extra modules are only the wording that names the location, a mechanical change that stays with the move. No valid cut: a separate wording task would leave docs and prompts naming a removed panel between two landings, and the wording has no behavior without the move.

**Follow-up tasks:** none.

**Non-goals:**
- Do not change the secrets actions (`list`, `set`, `delete`), the `SecretsApi` service, `~/.ultimate/secrets.json` or its permissions.
- Do not change how a value is typed, shown, saved or cleared: show/hide toggle, no `<form>`, one-time-code field, Enter saves, Escape closes, values never returned.
- Do not change the setup check's rules, MCP's connection rules or cloud backup; only the words that point to where a secret is edited.
- Do not change the other Settings sections or the page's scope order, except for the Extensions section's secret links that now open the Secrets section.
- Do not change the Extensions section's Secrets line wording or remove it or its per-extension secret rows.
- Do not keep a right-panel Secrets panel or any other path that opens one.
- Do not change the durable UI key of the Settings page (`ext.settings.open`) or the shape of `ext.settings.open`.

**Files:**
- `extensions/secrets/`: web facet (Settings section, summary, command, `secrets:open` handler, body), server prompt text, README, tests.
- `extensions/extensions/`: `panel.tsx` Secrets line and row links, README, tests.
- `extensions/settings/README.md`: the section list, the order and the commands that open a section.
- `extensions/prompt/server.ts`: the environment section's sentence that points to the secret location.
- `extensions/mcp/`: the missing-secret error text, comments, README.
- `extensions/cloud/`: the missing-secret error texts, comments, README.
- `lib/cloud.ts`: the missing-token notice.
- `lib/env.ts`: the comment that names the secret store.
- `extensions/setup/`: the fix comment and README rows that name the Secrets section.
- `extensions/telegram/README.md`, `extensions/push/README.md`: the sentences that point to the Secrets section.
- `scripts/restore.ts`: the missing snapshot-key error text.
- `docs/extensions/core-tier.md`: the core layers, the `extensions` → `secrets` edge, and the `settings.section` providers.
- `docs/settings.md`, `docs/running.md`, `docs/extensions/places.md`, `docs/architecture/core-and-extensions.md`: the sentences that call the store the Secrets panel store or name the Secrets panel.
- `README.md`: the Settings section list and the right-panel sentence that says Secrets open from ⌘K.
- `AGENTS.md`: the Settings section list.

**Related tasks:** ULT-95.10 (Done) added the Settings page and its first three sections; this task reuses its section point and `openSettings`.

### Decisions

1. Secrets moves from the Agent right panel to the Settings page as a section; the **Secrets…** command and `secrets:open` open Settings at it. [user]
2. The wording that names the Secrets panel changes everywhere: docs, READMEs, comments, prompt sections, notices and error messages. [user]
3. The Extensions section keeps its Secrets line and per-extension secret rows with today's words; the line opens the Secrets section and a row link opens that secret's row. [user]

### Choices I made

- The closed row's summary reads `N set · M missing`; a stored secret and a declared secret supplied through a provider login (`via`) count as set, and a declared unset secret counts as missing. With no secret listed it reads `none needed`; while the list is not loaded it shows no summary. Reason: it matches the counts in the sibling rows, and `none needed` is the Extensions line's existing phrase.
- The section body has no second "Secrets" heading. Its top line holds the existing storage note and an **Add a secret** button with a plus icon, like **Models & logins** holds its note and **Log in to a provider**. Reason: section bodies do not repeat the row title, and the old `+` icon lost the heading it sat beside.
- The Extensions section's secret clicks emit `secrets:open` without switching surfaces, and the `known` guard on the `secrets.panel` command is removed. Reason: `secrets` is core tier and always installed, and the handler now opens Settings from any surface.
- The command id changes from `secrets.panel` to `secrets.open`; the palette title stays `Secrets…`. Reason: it no longer opens a panel.
- `secrets` goes in the core layer with `models` in `docs/extensions/core-tier.md`, because it imports `settings` (layer 1) and no layer-2 extension imports it.
- The summary counts a stored secret no enabled extension declares as set, and lists it as a row like today.
- The size signal shows (more than three modules), but the spread beyond `secrets`, `extensions` and the docs is the mechanical wording change, so it stays one task.

### Acceptance criteria

1. The `secrets` facet supplies the Settings section `secrets` titled `Secrets` through the `settings.section` point and declares no right-panel panel. Check: one fast test in `extensions/secrets/` over the facet: its provider returns `{ id: 'secrets', title: 'Secrets', ... }`, and `facet.panels` is absent or empty.
2. The closed Secrets row reads `N set · M missing`: an unset declared secret counts as missing, a stored secret counts as set, and a declared secret supplied through a provider login (`via`) counts as set; with all set it reads `2 set · 0 missing`, with no secret listed `none needed`, and before the list loads it shows no summary. Check: one fast test in `extensions/secrets/` that renders the section hook with stubbed list data for five cases: mixed, via, all set, empty, unloaded.
3. The open Secrets section shows the existing list with no second `Secrets` heading: the top line holds the `~/.ultimate/secrets.json` note and an **Add a secret** button; one list row shows per listed secret; with no secrets it shows `No enabled extension needs a secret.` Check: one fast test in `extensions/secrets/` that renders the body with stubbed list data and asserts those texts.
4. **Secrets…** shows the Settings surface with the `secrets` section in the open set and requests it, from any surface. Check: one fast test in `extensions/secrets/`: run the command with a stub context from another surface; the surface is `settings`, the open set holds `secrets`, and the section request names `secrets`.
5. `secrets:open` with no name shows Settings at `secrets`; with `{ name }` for a listed secret it also opens that row's editor once the list is loaded; a name not in the list opens the section and no editor. Check: one fast test in `extensions/secrets/` that calls the registered event handler with and without a listed name, asserts the settings surface, the open set and the section request, and renders the body with the listed data: the input `New value for <name>` shows for the listed name, and no input shows for the unlisted name.
6. The Extensions section's Secrets line and each secret row's `Add`/`Replace` emit `secrets:open` (with the row name for a row link) and call no surface switch or panel open. Check: one fast test in `extensions/extensions/` that clicks the line and a row link in the rendered section with a stub and asserts the two emissions and no surface change.
7. The open section's secret controls reach the actions: **Add a secret** opens the new-secret form; a row's `Add`/`Replace` opens a value field for that secret; `Delete` opens the `Delete this secret?` confirmation; saving a new or replaced secret calls `secrets.set` and emits `secrets:changed`; confirming Delete calls `secrets.delete` and emits `secrets:changed`; a failed action shows its message inline. Check: one fast test in `extensions/secrets/` that renders the body with stubbed list data and replays those buttons.
8. The agent prompt guidance contains `Secrets section of the Settings page (⌘K → Secrets…)` in the `secrets` prompt section and in the `prompt` environment section. Check: one fast test in `extensions/secrets/` renders the `secrets` section, and the updated test in `extensions/prompt/test/environment-section.test.ts` asserts the phrase in the environment section.
9. The missing-secret messages and notice contain `Secrets section of the Settings page (⌘K → Secrets…)`: MCP's missing-secret error, cloud's missing-token and missing-snapshot-key errors, the cloud notice, and the restore script's missing snapshot-key error. Check: `rg -nF 'Secrets section of the Settings page (⌘K → Secrets…)' extensions/mcp/server.ts extensions/cloud/server.ts lib/cloud.ts scripts/restore.ts` lists all four files.
10. The docs and READMEs describe the Secrets section: the Settings section lists in `extensions/settings/README.md`, `README.md` and `AGENTS.md` name Secrets; `docs/extensions/core-tier.md` puts `secrets` in the layer with `models` and says it imports `settings` for the section point and `openSettings`, removes "the panel it opens" from the `extensions` → `secrets` edge, and names `secrets` among the `settings.section` providers; no file under `docs/`, `extensions/`, `lib/`, `scripts/`, `shared/`, `server/`, `test/`, `web/`, `README.md` or `AGENTS.md` says "Secrets panel", "the panel it opens" or "panel" in `extensions/secrets/`. Check: read the named pages, and run `rg -ni 'secrets panel' README.md AGENTS.md docs extensions lib scripts shared server test web` and `rg -ni 'panel' extensions/secrets docs/extensions/core-tier.md`; each prints no match.
11. The closed row and open section match the approved mock at desktop width and 390 px. Check: screenshots of the branch's Settings page with the Secrets row closed and open, next to `secrets-section-closed.png`, `secrets-section-open.png` and `secrets-section-open-phone.png`.
12. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

**Refinement review** (independent `refinement-review` subagent on Draft 1):

1. Evidence gap: criterion 9 named no exact phrase for tests to assert. Fixed: the single phrase `Secrets section of the Settings page (⌘K → Secrets…)` is in the Approach and criteria 8 and 9.
2. Evidence gap: criterion 10 gave a read with no failing check. Fixed: criterion 9 now checks the four message files with one `rg -nF`.
3. Evidence gap: the case-sensitive `Secrets panel` check missed "the panel it opens", `panel` comments and the `SecretsPanel` component name. Fixed: criterion 10 uses two case-insensitive searches; the body component and comments drop `panel`.
4. Evidence gap: the mock paths were outside the ledger. Fixed: the images stay in `/home/node/refine/ULT-200/` until approval and are attached to the task after approval; criterion 11 names them.
5. Documentation gap: `docs/extensions/core-tier.md` layers. Fixed: `secrets` goes in the layer with `models`, and the page is in the Files list with criterion 10.
6. Gap: the Extensions section's own Secrets line. User decision in #373527: keep the line and its per-extension rows with today's words. Recorded in Decision 3, the Approach, the non-goals and criterion 6.
7. Gap: the all-set summary case. Fixed: criterion 2 includes `2 set · 0 missing`.
8. Gap: the `useCommands` guard for `secrets.panel`. Fixed: it is removed; recorded in Choices I made and criteria 4 and 6.
9. Gap: the Files list named a right-panel sentence that `AGENTS.md` does not have. Fixed: `README.md` and `AGENTS.md` entries now name what each holds.
10. Gap: a non-goal contradicted the Extensions section edit. Fixed: the non-goal excepts the Extensions section's secret links.
11. Gap: the existing e2e test. Fixed: the Approach keeps `extensions/secrets/test/e2e/secrets-add.test.ts` reaching the section and runs it as an extra check, not a criterion.
12. Too much: criteria 7 and 8 replayed unchanged editor details. Fixed: one criterion 7 covers the controls the move touches; detailed value-editor behavior stays with the existing e2e checks.
13. Too much: criterion 3 listed unchanged row texts. Fixed: criterion 3 asserts the top line, the absent second heading, one row per listed secret and the empty message.

Refinement in progress, #373527.

Decision (user): the Extensions section keeps its Secrets line and per-extension secret rows with today's words; the line opens the Secrets section and a row link opens that secret's row.

Approved by the user on 2026-12-25 in #373527. Approved plan: Draft 1 (unapproved), #373527. The plan and criteria are the task fields; the full draft and Refinement review report stay in the note above.

Rejected: update only docs and code comments, leaving prompt sections, notices and error messages as "Secrets panel (⌘K → Secrets)", because the user chose to update all wording that names the Secrets panel.
Rejected: update only `extensions/secrets/README.md` and the Secrets docs, because the user chose to update all wording that names the Secrets panel.
Rejected: keep the Extensions section's Secrets line but change its words to the new summary style, because the user chose to keep the line and its per-extension rows with today's words.
Rejected: remove the Extensions section's Secrets line and per-extension rows, because the user chose to keep them.

Refinement review outcome for Draft 1 (independent `refinement-review` subagent; full report in the draft note above):
- The tests named no exact phrase: fixed in the Approach and criteria 8 and 9 with `Secrets section of the Settings page (⌘K → Secrets…)`.
- The message check gave only a read: fixed in criterion 9 with `rg -nF` over the four files.
- The case-sensitive "Secrets panel" check missed "the panel it opens", the `panel` comments and `SecretsPanel`: fixed in criterion 10 with two case-insensitive searches; the body component and comments drop `panel`.
- The mock paths were outside the ledger: fixed; the three approved images are attached as `../assets/ULT-200/`, and criterion 11 names them.
- The core layer change in `docs/extensions/core-tier.md`: fixed in the Files list and criterion 10; `secrets` goes in the layer with `models`.
- The Extensions section's Secrets line: user decision in #373527; kept as today in Decision 3, the Approach, the non-goals and criterion 6.
- The all-set summary case: fixed in criterion 2 with `2 set · 0 missing`.
- The `useCommands` guard for `secrets.panel`: fixed; it is removed, recorded in Choices I made and criteria 4 and 6.
- The Files list named a right-panel sentence that `AGENTS.md` does not have: fixed; the `README.md` and `AGENTS.md` entries are split.
- A non-goal contradicted the Extensions section edit: fixed; the non-goal excepts the Extensions section's secret links.
- The existing e2e test: fixed; the Approach keeps `extensions/secrets/test/e2e/secrets-add.test.ts` reaching the section and runs it as an extra check.
- Criteria 7 and 8 replayed unchanged editor details: fixed; merged into criterion 7.
- Criterion 3 listed unchanged row texts: fixed; it asserts the top line, the absent second heading, one row per listed secret and the empty message.

Implementation evidence (base 06284fe9dff768e01d61b41a152499b984e66a81, tip 1995371a6; code commit dfc1a0cbd, README commit 1995371a6).

Drift from the approved plan: none. Every changed file is inside the Files list or a test serving the task. No user decisions came up during implementation.

Checks:
- Failing run before the change: `pnpm test --run extensions/secrets/test/web/section.test.ts extensions/secrets/test/prompt.test.ts extensions/extensions/test/web/section.test.ts extensions/prompt/test/environment-section.test.ts` failed 9 tests, passed 8 (missing exports/facet, old command id and openPanel call, old wording); output recorded in this conversation.
- Passing run after the change: `pnpm test --run extensions/secrets extensions/extensions extensions/prompt extensions/mcp extensions/cloud extensions/setup extensions/settings test/env.test.ts test/cloud-config.test.ts` passed 135 tests in 25 files.
- Extra e2e: `pnpm test:e2e extensions/secrets/` passed 4 tests in 2 files.
- Type and lint: `pnpm exec vp check --no-fmt extensions/secrets extensions/extensions extensions/prompt extensions/mcp extensions/cloud extensions/setup extensions/settings lib/cloud.ts lib/env.ts scripts/restore.ts test/env.test.ts test/cloud-config.test.ts` passed with no warnings or errors.
- Mutation: `pnpm test:mutation --force --mutate <the changed line ranges in dfc1a0cbd's commit message> --testFiles <the 11 test files listed there>`: 68 killed, 0 survived, 0 no coverage, 0 errors (100%). That covers extensions/secrets/web.tsx, extensions/secrets/server.ts, extensions/extensions/panel.tsx, extensions/prompt/server.ts, extensions/mcp/server.ts, extensions/cloud/server.ts, lib/cloud.ts, scripts/restore.ts and the remaining changed source lines.
- Docs greps: `rg -nF 'Secrets section of the Settings page (⌘K → Secrets…)' extensions/mcp/server.ts extensions/cloud/server.ts lib/cloud.ts scripts/restore.ts` lists all four files; `rg -ni 'secrets panel' README.md AGENTS.md docs extensions lib scripts shared server test web` prints nothing; `rg -ni 'panel' extensions/secrets docs/extensions/core-tier.md` prints nothing.

Evidence by criterion:
1. `extensions/secrets/test/web/section.test.ts` > "supplies the Secrets section through the settings.section point and declares no other contribution": asserts the facet keys are exactly commands, provides and slots (no panels declaration), and the `settings.section` provider returns `{ id: 'secrets', title: 'Secrets', body: SecretsBody }`; passed.
2. `extensions/secrets/test/web/section.test.ts` > "reads the set and missing counts in the closed row, and no summary before the list loads": mixed -> `2 set · 1 missing`, via -> `1 set · 1 missing`, all set -> `2 set · 0 missing`, empty -> `none needed`, unloaded -> no summary property; passed.
3. `extensions/secrets/test/web/section.test.ts` > "shows the storage note, Add a secret and one row per listed secret, without a second heading": asserts the `~/.ultimate/secrets.json` note, the unpressed `Add a secret` button, no section-label heading or `>Secrets<` title, two rows matching the two listed secrets, and `No enabled extension needs a secret.` for an empty list; passed.
4. `extensions/secrets/test/web/section.test.ts` > "opens Settings at the secrets section from the Secrets… command on any surface": asserts command id `secrets.open`, title `Secrets…`, the stub surface switch to `settings`, `ext.secrets.open` holding `secrets`, and the section request naming `secrets`; passed.
5. `extensions/secrets/test/web/section.test.ts` > "opens Settings at the section on secrets:open and edits a listed row once the list loads": renders the facet's overlay Opener, calls the registered `secrets:open` handler with a name, asserts Settings/surface/open set/request, no editor while unloaded or loading, the editor input `New value for ANTHROPIC_API_KEY` for the listed name only (not the other row), no editor for an empty list or an unlisted name, and no-name opens the section; passed.
6. `extensions/extensions/test/web/section.test.ts` > "emits secrets:open from the Secrets line and a row link, without switching surfaces": clicks the rendered Secrets line and an Add row link, asserts `['secrets:open', {}]` and `['secrets:open', { name: 'API_KEY' }]`, and no surface switch; passed.
7. `extensions/secrets/test/web/section.test.ts` > "reaches the set and delete actions from the section controls and shows a failure inline": replays Add a secret (open/close/pressed state), Save new -> `secrets.set { name: 'MY_KEY', value: 'secret-value' }` + `secrets:changed { name: 'MY_KEY' }`; Replace row -> `New value for ANTHROPIC_API_KEY` + `secrets.set` + `secrets:changed`; Add missing row -> `Value for MCP_TOKEN`; Delete -> `Delete this secret?` confirmation -> `secrets.delete` + `secrets:changed`; failed set -> inline `disk full` with no `secrets:changed`; passed.
8. `extensions/secrets/test/prompt.test.ts` renders the secrets prompt section and asserts `Secrets section of the Settings page (⌘K → Secrets…)`; `extensions/prompt/test/environment-section.test.ts` asserts the phrase in the environment section (plus the UI-address and no-UI cases); passed.
9. `rg -nF` over the four message files lists extensions/mcp/server.ts:95, extensions/cloud/server.ts:100, lib/cloud.ts:35 and scripts/restore.ts:211; `extensions/mcp/test/mcp.test.ts`, `extensions/cloud/test/cloud-api.test.ts`, `test/cloud-config.test.ts` and `extensions/cloud/test/cloud-backup.test.ts` assert the messages with the phrase; all passed.
10. Read README.md, AGENTS.md, extensions/settings/README.md, extensions/secrets/README.md, extensions/extensions/README.md, extensions/push/README.md (tip 1995371a6), docs/extensions/core-tier.md, docs/settings.md, docs/running.md, docs/extensions/places.md and docs/architecture/core-and-extensions.md; the section lists name Secrets, core-tier.md puts secrets in the layer with models and says it imports settings for the section point and openSettings, drops the removed panel wording from the extensions -> secrets edge, and names secrets among the settings.section providers. Both criterion 10 greps print no match.
11. Screenshots of the branch's Settings page (seeded list: 2 set · 1 missing; 1280x720 desktop and 390x844 phone, dark theme) beside the approved mock: closed row and open section match the mock's spacing, typography, top line (note + Add a secret), rows and action controls. The real branch data uses its own three secret names instead of the mock's example names.
![branch closed](../assets/ULT-200/branch-secrets-section-closed.png)
![branch open](../assets/ULT-200/branch-secrets-section-open.png)
![branch open phone](../assets/ULT-200/branch-secrets-section-open-phone.png)
12. Code review below; every P0 to P2 finding is resolved.

Review, #376882, range 06284fe9dff768e01d61b41a152499b984e66a81..dfc1a0cbd: NEEDS CHANGES
- [P2] Task notes have no Review section (criterion 12), extensions/secrets/web.tsx: fixed in this ledger note recording the review for the tip.
- [P2] Branch screenshots are not attached or referenced (criterion 11): fixed in ledger commits a1683d189, c0a275c5d and 8f8df4438, referenced with criterion 11 above.
- [P3] extensions/push/README.md:24 wording: fixed in 1995371a6 ("Name the Secrets section in the push README").
- [P3] extensions/secrets/web.tsx:29 orphan doc comment: no change; pre-existing comment above the requested-row comment, left as it was.
Decisions: none.

Review follow-up, #376882, range dfc1a0cbd..1995371a6: APPROVED. The range changes only extensions/push/README.md:24 (the P3 wording fix). Earlier findings: P2 criterion 12 Review section recorded; P2 criterion 11 branch screenshots attached and linked; P3 push README wording fixed in 1995371a6; P3 orphan comment unchanged with reason. Reviewer confirmed the open screenshot matches the approved plan; the code range from the first review still applies unchanged. No P0 to P2 finding remains.

Correction to criterion 4 above: the durable open-set key is `ext.settings.open`.

Review follow-up, #376882, range 1995371a6..fbd323c96: APPROVED. Formatting only (vp check --fix) in extensions/secrets/web.tsx and the two Secrets/Extensions section tests; no behavior change. Earlier findings stay resolved. Final tip fbd323c96; earlier follow-up dfc1a0cbd..1995371a6 APPROVED.

Final tip checks: pnpm test --run extensions/secrets/test/web/section.test.ts extensions/extensions/test/web/section.test.ts (13 passed); pnpm exec vp check on the 3 formatted files passes formatting, lint and types; mutation rerun on the final changed ranges for fbd323c96: 68 killed, 0 survived, 0 no coverage, 0 errors (100%).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-26T00:42:44Z

---

Landing audit #377012 checked 1995371: passed.
- Criterion 1: met. extensions/secrets/test/web/section.test.ts checks the facet keys are exactly commands, provides and slots, and the settings.section provider returns id secrets, title Secrets and body SecretsBody; the recorded run passed.
- Criterion 2: met. The summary test checks mixed 2 set · 1 missing, via 1 set · 1 missing, all set 2 set · 0 missing, empty none needed and unloaded without a summary property; the recorded run passed.
- Criterion 3: met. The body test checks the ~/.ultimate/secrets.json note, the Add a secret button, no second Secrets heading, one row per listed secret, and No enabled extension needs a secret. for an empty list; the recorded run passed.
- Criterion 4: met. The command test runs Secrets… with a stub context and asserts surface settings, ext.settings.open holding secrets and the section request naming secrets; the recorded run passed.
- Criterion 5: met. The handler test calls the registered secrets:open handler with a listed name, an unlisted name and no name, and renders the body to assert the New value for ANTHROPIC_API_KEY input shows only for the listed name; the recorded run passed.
- Criterion 6: met. extensions/extensions/test/web/section.test.ts clicks the Secrets line and a row link and asserts secrets:open with {} and { name: 'API_KEY' }, with no surface switch; the recorded run passed.
- Criterion 7: met. The control test replays Add a secret, Replace, Add, Delete, Save and a failed save, and asserts set and delete actions, secrets:changed emissions and the inline disk full message; the recorded run passed.
- Criterion 8: met. extensions/secrets/test/prompt.test.ts and extensions/prompt/test/environment-section.test.ts assert Secrets section of the Settings page (⌘K → Secrets…) in the secrets prompt section and the environment section; the recorded run passed.
- Criterion 9: met. rg -nF over the four files lists extensions/mcp/server.ts:95, extensions/cloud/server.ts:100, lib/cloud.ts:35 and scripts/restore.ts:211, and the message tests assert the phrase; the recorded run passed.
- Criterion 10: met. README.md, AGENTS.md and extensions/settings/README.md name Secrets in the section lists; docs/extensions/core-tier.md puts secrets in layer 2 with models, records the settings import and removes the panel wording; both case-insensitive greps print no match.
- Criterion 11: met. The task notes reference the three branch screenshots at desktop and 390 px next to the approved mocks, the images are in assets/ULT-200/, and the reviewer confirmed the open screenshot matches the approved plan.
- Criterion 12: met. Review #376882 covers 06284fe9d..dfc1a0cbd and the follow-up covers dfc1a0cbd..1995371a6, ending at the tip; both P2 findings have a result and the follow-up is approved with no P0 to P2 finding open.

---

author: landing-audit
created: 2026-12-26T00:44:33Z

---

Landing audit #377012 checked fbd323c: passed.
- Criterion 1: met. Audit #377012 checked 1995371. The commits since it only reformat extensions/secrets/web.tsx and the two section tests, with the same assertions. The facet key check and the settings.section provider check still hold.
- Criterion 2: met. Audit #377012 checked 1995371. The formatting commit changes no assertion or test data in the summary test. The five summary cases still hold.
- Criterion 3: met. Audit #377012 checked 1995371. The formatting commit changes no assertion in the body test; it only wraps lines. The note, Add a secret, absent second heading, rows and empty message still hold.
- Criterion 4: met. Audit #377012 checked 1995371. The formatting commit leaves the command test assertions and extensions/secrets/web.tsx behavior unchanged.
- Criterion 5: met. Audit #377012 checked 1995371. The formatting commit only joins and wraps lines in web.tsx and the handler test; the logged behavior and assertions stay the same.
- Criterion 6: met. Audit #377012 checked 1995371. The formatting commit only rewraps two expressions in extensions/extensions/test/web/section.test.ts; the Secrets line and row link assertions stay the same.
- Criterion 7: met. Audit #377012 checked 1995371. The formatting commit only wraps the Value for MCP_TOKEN assertion and the web.tsx lines; the control assertions stay the same.
- Criterion 8: met. Audit #377012 checked 1995371. The formatting commit changes no prompt source and no prompt test assertion.
- Criterion 9: met. Audit #377012 checked 1995371. The formatting commit changes none of the four message files; the phrase is still in all four.
- Criterion 10: met. Audit #377012 checked 1995371. The formatting commit changes no docs, README or AGENTS.md; both case-insensitive greps still print no match.
- Criterion 11: met. Audit #377012 checked 1995371. The formatting commit changes only whitespace in JSX and tests, which does not change the rendered page; the three branch screenshots in the notes still match the approved mocks.
- Criterion 12: met. Audit #377012 checked 1995371. The task notes now add a review follow-up, #376882, for 1995371a6..fbd323c96, approved, with the earlier follow-up and findings still recorded. The reviewed ranges end at the tip fbd323c96, and no P0 to P2 finding is open.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 690b83989327541c50e244a8500e2830d8b1bdaf on ulti-agent-main (#24069), 4 commits.

Secrets moved from the Agent right panel to a section of the Settings page. The secrets facet supplies the settings.section provider and declares no panel; the closed row shows the set and missing counts; the body keeps the list and actions behind the storage note and Add a secret; Secrets…, secrets:open and the Extensions section links open Settings at the section from any surface. Prompt text, notices, errors, READMEs and docs name the Secrets section of the Settings page. The final commit fbd323c96 only reformats extensions/secrets/web.tsx and the two section tests; the recorded review follow-up approves that range, and the fast tests, type check and mutation rerun are recorded for the final tip. The lander still runs the full checks after this audit.
<!-- SECTION:FINAL_SUMMARY:END -->

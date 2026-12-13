---
id: ULT-95.10
title: Consolidate configuration into one Settings page
status: To refine
assignee: []
created_date: '2026-12-12T02:30:34Z'
updated_date: '2026-12-13T13:41:03Z'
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
<!-- SECTION:NOTES:END -->

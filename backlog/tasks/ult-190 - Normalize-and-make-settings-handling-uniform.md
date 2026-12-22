---
id: ULT-190
title: Normalize and make settings handling uniform
status: To refine
assignee: []
created_date: '2026-12-22T11:52:54Z'
labels: []
dependencies: []
ordinal: 227000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User: "normalize and make uniform settings handling."

Findings from the settings review of 2026-12-22:

Default strategy (`docs/settings.md` "Settings layers", `docs/architecture/patterns.md` "Layered setting"):
- Two layers of one JSON file: user `~/.ultimate/settings.json` and trusted project `<project>/.ultimate/settings.json`; the project value wins.
- Default read: `readLayeredSetting` in `lib/settings.ts`. Each key has its own parse; a rejected value in a layer counts as unset with one notice; options `stopAtRejected` (`defaultDestination`, `instance.model`) and `quiet` (`instance.model`). No central schema or registry of keys; an unknown key is ignored.

Follow the default (9 keys): `commitTrailers` (`lib/commit-trailers.ts`), `traceRetention` (`server/trace.ts`), `summaryModel` (`extensions/conversations/summary-model.ts`), `defaultDestination` (`extensions/subagents/destinations.ts`), `instance.model` (`extensions/instance/server.ts`), `webSearch.providers` and `webSearch.searxng.url` (`extensions/web-search/settings.ts`), `sidebar.recentConversations` (`extensions/sidebar/server.ts`), `diagrams.mermaid` (`extensions/diagrams/server.ts`).

Do not follow the default:
- Both layers merged by a rule: `extensions.enable` and `extensions.disable` (later layer wins per name), `packages` (user entries first), `mcpServers` (merge by name), `modelFamilies` (user settings below the recent or own families file, below project settings).
- User layer only: `onboarding`, `watchdog`, `cloud`, `telegram.allow`, `remoteProjects`.
- Project layer only: `app`, `backlog`, `isolates`, `lander`, `folders`, `trackedRepos`, `defaultSurface`.
- Another file: `~/.ultimate/model-families.json` (saved and recent families), `~/.ultimate/projects-rail.json` (rail `pinned` flag), `~/.ultimate/onboarding.json` (`firstRunDone` marker), `~/.ultimate/trust.json` (project trust decisions), Pi's `~/.pi/agent/settings.json` and `<project>/.pi/settings.json` (default provider, model and thinking, `compaction` and `modelOverrides`, retries, `httpProxy`, steering).
- In a document: `pause.state.autoPlay` (`extensions/pause/server.ts`). After ULT-189 its unset value means 30 minutes and off is `autoPlay: false`, but it stays in the document and not in settings.json.
- UI state: the `ultimate.ui` document (`shell.surface`, `shell.panel`, `shell.panelOpen`, panel width, `ext.conversations.pinned`, `seen`, `expanded`, `hidden`, `concluded`, `ext.settings.open`), and localStorage (`ultimate.theme`, fold states, composer drafts).
- User extensions read their own keys from settings.json without `readLayeredSetting`: `remoteAccess.origins` (project then user), `ddgsSearch.python` (user then project).

Irregularities:
- `docs/settings.md` does not list `sidebar.recentConversations` or `diagrams.mermaid` (only their extension READMEs and `patterns.md`), and its one-layer list omits `defaultSurface`. It does not describe `projects-rail.json` or `onboarding.json`.
- `sidebar.recentConversations` accepts three names: `sidebar.recentConversations`, `sidebar.recent`, and top-level `recentConversations`.
- No central schema: a key that no reader reads fails silently, and only keys read through `readLayeredSetting` give the standard notice.
- Most keys have no UI control. Keys with a UI write path: Extensions (`SetExtensionAction` → `writeExtensionChoices`), Summary model (`SetSummaryModelAction` → `updateSettings`), Model families (`writeFamilies` and `updateSettings` for unpinning), Cloud join (`updateSettings`).
- Existing sync pattern: UI → server action → `updateSettings` or `writeExtensionChoices` → JSON file. Extensions with `reloadOnSettings = true` reload when the settings file watcher fires; readers that read at use (`commitTrailers`) get the new value directly; `traceRetention` applies at the next start.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

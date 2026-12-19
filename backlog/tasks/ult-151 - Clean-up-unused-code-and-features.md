---
id: ULT-151
title: Clean up unused code and features
status: Done
assignee: []
created_date: '2026-12-17T17:39:17Z'
updated_date: '2026-12-19T17:20:07Z'
labels:
  - cleanup
dependencies: []
type: epic
ordinal: 184000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Clean up unused code and features. Start a list of the findings from the dead-code audit in `/workspace/dead-code` and add items as we go.

Items to review so far:
- The `compact` tool. It is a deferred tool of the `conversations` extension and has zero calls in the trace and the conversation history. Only the `ultimate` agent definition lists it in `deferredTools`.
- The leftover `review` extension folder. Commit `2caf304f8` deleted the extension, but its folder still holds only `node_modules/ultimate-project-git-support` and loads as an enabled extension with no facets.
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
Decision for finding 1 (`compact`): remove the agent-facing `compact` tool. Remove the tool registration in `extensions/conversations/compaction.ts`, its tool tests, the `compact` entry in `deferredTools` of `extensions/supercoordinator/agents/ultimate.md`, and the tool text in `extensions/conversations/README.md`. Keep the manual-compaction wake-up task (`lineage.woken`) and the summary hook, because the user menu and automatic compaction still use them.

Decision for finding 2 (`review` leftover): remove the untracked `extensions/review` directory and its stale `node_modules/ultimate-project-git-support` symlink. This is workspace cleanup only; no source commit is needed.

Decision for finding 3 (`mcp`): keep the `mcp` extension for now. It stays idle until `mcpServers` is configured.

Decision for finding 4 (`projects`): keep the `projects` extension for now. It stays hidden while only one project runs.

Decision for finding 5 (`status`): keep the `status` extension for now. It is idle and serves the `projects` extension and dashboards.

Decision for finding 6 (`attachments`): keep the `attachments` extension for now. It stays the non-image upload path for the composer.

Decision for finding 7 (`activity`): keep the `activity` extension and the `page` action for its Load older button.

Correction for finding 8 (`browser`): the earlier note named commits `d7726ac48`, `dfeeb748` and `b190f7ab` as implemented. That was a mistake. The user reversed those changes. This task is for recording decisions only; do not implement them now.

Decision for finding 8 (`browser`): simplify the `browser` extension to contain only the `drive-browser` skill. Remove the extension code (`server.ts`, `web.tsx`, `test/`). Move the `drive-browser` skill from `/repo/data/shared/skills/drive-browser` into the extension at `src/extensions/browser/skills/drive-browser/`, with `SKILL.md` and its `assets/` (`cli.config.json`, `driven.js`). Keep the extension folder `browser` with a `README.md` and the skill.

Implementation notes for later:
- Update the config paths in `SKILL.md`, `cli.config.json` and `/repo/data/shared/startup/70-install-playwright-cli.sh` from `/shared/skills/drive-browser/...` to `/opt/ultimate/extensions/browser/skills/drive-browser/...`.
- Remove the old shared copy in `/repo/data/shared/skills/drive-browser`; otherwise the user skill overrides the extension skill.
- The e2e tests and `.ultimate/skills/measure-switch/switch.ts` import `browserBinary` from `extensions/browser/server.ts`. Move `browserBinary` and `playwrightChromiums` to a shared lib (for example `lib/chromium.ts`) and update about 17 imports; move `browser-binary.test.ts` to `test/chromium.test.ts`.
- Update documentation references to the removed screenshot and browser tools, including `README.md`, `extensions/README.md` and `docs/settings.md`.
- Remove `browser` from `extensions.disable` in the user settings so the extension skill loads.
- Verify with `vp check`, `node scripts/deps.ts`, `node scripts/pi-upstream.ts` and the affected tests.
- The `browser` extension has no server or web facet; it is enabled by default and supplies only the skill.

Decision for finding 9 (`claude-code`): record the removal of the `claude-code` extension for later implementation. Remove `extensions/claude-code` (api.ts, refs.ts, server.ts, web.tsx, README.md, package.json and tests), its pnpm workspace package and lock entries, the patches for `@earendil-works/pi-claude-code`, the `ClaudeCodeExchanges` import in `extensions/wire/server.ts`, the model, onboarding and limits references, and its entries in `docs/pi-upstream.md`.

Decision for finding 10 (`fast`): record the removal of the `fast` extension for later implementation. Remove `extensions/fast` (server.ts, web.tsx, refs.ts, README.md and tests), update `test/preview-model.test.ts` which imports `fastModels`, remove `fast: true` from `extensions/coding-workflow/agents/worker.md`, and update the docs references to `fastModels` and the fast tier. Keep the separate `fast` model family in `lib/families.ts`.

Decision for finding 11 (`instance`): keep the `instance` extension disabled for now. Upstream `HazAT/ultimate` main (`bac21fa0d`, 17 Dec 2026) still keeps and updates `extensions/instance`.

Decision for finding 12 (`update`): record the removal of the `update` extension for later implementation. Remove `extensions/update` with its server, web, clone, fast-forward, API, refs, README and tests. Repair references in `status` (it imports `UpdateApi` optionally for `head`), docs and tests. Note the lost behaviors: automatic `pnpm install` and the `onBeforeLoad` wait, the behind/update status item and summaries, merge assistance, and auto-restart on an extension load error after a core change. Core restart detection (`coreStale` plus `self`) and landing `Needs restart.` are not part of `update`.

Decision for finding 13 (`pi-claude-bridge`): keep the user extension disabled for now.

Decision for finding 14 (`classify`): record the removal of the `classify` extension for later implementation. Remove `extensions/classify`; update `extensions/memory` (`server.ts`, `recall.ts` and its test fixture) which imports `ClassifyApi`; update the `defaultOff` entry and the docs that describe the `classify` and memory recall dependency. Memory recall then has no provider and stays idle.

Decision for finding 15 (`cloud`): keep the `cloud` extension off by default for now.

Decision for finding 16 (`parallel`): record the removal of the `parallel` extension for later implementation. Remove `extensions/parallel` (client, output, server, web, LICENSE, README and tests), its `defaultOff` entry and docs references, and adjust the string references to `web_search` and `web_fetch` in codemode, telegram and sounds where they name the removed tools.

Decision for finding 17 (`sounds`): trim the extension down to notification sounds only. Keep the short notification beeps for needs input, finished answer, failed run and landing, with their controls. Remove the narrator, speech/transcription and the OpenAI realtime voice path, and remove the sound of agents music, variants and demo. Recheck the `tone` dependency and the docs/tests that use `sounds` as an example. The extension can stay off by default.

Decision for finding 18 (`tailscale`): record the removal of the `tailscale` extension for later implementation. Remove `extensions/tailscale` with its tests, update the optional `TailscaleApi` references in `cloud`, `instance` and `setup`, remove the `defaultOff` entry and docs/settings references. Keep Tailscale in the Compose sidecar and enforce access with the tailnet policy ACLs, tags and grants, since the web listener has no authentication and `remoteAccess.origins` is not authentication.

Decision for finding 19 (`web/src/lib/utils.ts`): record the removal of `web/src/lib/utils.ts` for later implementation. Delete the file; no imports need an update.

Decision for finding 20 (`@pierre/diffs`): record the removal of `@pierre/diffs` from the root `package.json` and lockfile for later implementation.

Decision for finding 21 (`ogl`): record the removal of `ogl` from the root `package.json` and lockfile for later implementation.

Decision for finding 22 (`undici` in `claude-code`): covered by the `claude-code` extension removal. The extension's `package.json` and lockfile entry are deleted with the extension; the root `undici` dependency stays.

Decision for finding 23 (`ultimate-project-git-support` in `coding-workflow`): record the removal of the stale dependency line from `extensions/coding-workflow/package.json` and its lockfile entry for later implementation. The `ultimate-project-git-support` package stays because `workspaces` still uses it.

Finding 25 (`unused exports and exported types`) result from the two read-only subagent audits:
- Delete entirely (unused anywhere): `extensions/automations/schedule.ts: describeNext`; `extensions/sidebar/section.tsx: More`; `extensions/subagents/parts.tsx: Heading`; `test/helpers.ts: coordinatorStub`; `web/src/sdk/registry.ts: Registry`; `web/src/sdk/ui-state.ts: UiState`.
- Keep as a false positive: `test/fake-channel.ts: fakeChannel` (tests import generated facet source through a string knip cannot see).
- Drop the `export` keyword only for every other listed symbol: each is used inside its own file and never imported elsewhere. `web/src/components/ui/button.tsx: buttonVariants` may keep its export as a shadcn convention.
No public extension contract or dynamic entry was in the batch. The classification used word-match greps over `/repo/src`, not a type-aware lookup; verify any re-export or namespace use during implementation.

Decision for finding 26 (`pi-codex-bridge`): keep the user extension disabled for now.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed by the user's decision on 19 December 2026. The dead-code audit list is complete and all three child tasks landed: ULT-151.1 "Remove the dead extensions and features" (landed as f5bbdbe7 on main, #30170), ULT-151.2 "Simplify the browser extension to the drive-browser skill" (landed as ea673929 on main, #30170), and ULT-151.3 "Remove unused code, exports and dependencies" (landed as 7ee90bad on ulti-agent-main, #24069). The task notes record the decisions for findings 1 to 26 and no finding remains open. No child is open. ULT-164, "Close an epic when its last child closes", is not implemented, so the epic closed by hand.
<!-- SECTION:FINAL_SUMMARY:END -->

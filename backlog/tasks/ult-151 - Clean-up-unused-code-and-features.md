---
id: ULT-151
title: Clean up unused code and features
status: To refine
assignee: []
created_date: '2026-12-17T17:39:17Z'
updated_date: '2026-12-17T18:16:14Z'
labels:
  - cleanup
dependencies: []
type: task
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

Decision and implementation for finding 8 (`browser`): remove the browser extension code and keep only the `drive-browser` skill inside it. Moved `SKILL.md`, `assets/cli.config.json` and `assets/driven.js` from `/repo/data/shared/skills/drive-browser` to `src/extensions/browser/skills/drive-browser/`. Moved `browserBinary` and `playwrightChromiums` to `src/lib/chromium.ts`. Deleted `server.ts`, `web.tsx`, `test/`, and updated the e2e imports, the measure-switch skill, docs and README. Updated `/repo/data/shared/startup/70-install-playwright-cli.sh` to link the config from the installed extension and removed `browser` from `extensions.disable` in the user settings. Source commit: `d7726ac48`; outer commits: `dfeeb748`, `b190f7ab`. Verified: `vp check`, `pnpm deps`, `pi-upstream.ts`, targeted vitest suites, and the live host lists `browser` with no facets and `drive-browser` as an extension skill.
<!-- SECTION:NOTES:END -->

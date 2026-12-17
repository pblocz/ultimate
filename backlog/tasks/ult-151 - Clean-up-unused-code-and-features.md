---
id: ULT-151
title: Clean up unused code and features
status: To refine
assignee: []
created_date: '2026-12-17T17:39:17Z'
updated_date: '2026-12-17T18:03:26Z'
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
<!-- SECTION:NOTES:END -->

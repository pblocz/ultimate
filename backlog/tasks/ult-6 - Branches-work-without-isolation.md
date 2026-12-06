---
id: ULT-6
title: Branches work without isolation
status: To Do
assignee: []
created_date: '2026-12-05T19:04:32Z'
updated_date: '2026-12-06T01:16:24Z'
labels:
  - coding-workflow
  - lineage
  - workspaces
milestone: m-1
dependencies: []
priority: high
type: feature
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Branching and isolation are two features.

- **Branching** is an agent strategy. A branch is a delegated conversation, forked in a lineage tree, with a coordinator, a memory brief and a tally. It concludes with a result. It does not need Git.
- **Isolation** is a development strategy. A Git worktree, the submit step and the lander give a conversation its own checkout and land its commits.

Isolation already has more than one entry point. A persona with `isolate: worktree` and an isolated subagent both go through the neutral `ultimate.persona-application` point, which `workspaces` provides. A branch is the only entry point that calls `workspaces` directly. This task removes the need for isolation from branching.

What the source shows today (`src` at `fd7ab8f0`):

- `extensions/lineage/server.ts:1307` declares `host.need(WorkspacesApi)`, and `forkBranch` calls `WorkspacesApi.create(tx, fork.id, host.projectRoot)` when `isolated` is set. `catchup.ts` and `rewind.ts` also need `WorkspacesApi`.
- `extensions/coding-workflow/server.ts:40` declares `host.need(WorkspacesApi)`. The `branch` tool sends `isolated: input.isolated ?? true`, and the composer action sends `isolated: true`.
- So with `workspaces` disabled, lineage and coding-workflow do not load. In a folder that is not a Git repository with a first commit, a branch starts only with `isolated: false`.

Intended result:

- A branch starts, runs, delegates and concludes with `workspaces` disabled, and in a folder that is not a Git repository.
- Lineage forks the branch and knows nothing about isolation. The workflow that starts the branch applies isolation through the persona point, in the forking transaction, with a new `branch-start` kind.
- The requirement comes from the `isolated` argument, then the coordinator definition's `isolate`, then the provider default. The `workspaces` default is a worktree when the folder can be isolated, else the shared folder with a note that gives the reason.
- An explicit `isolated: true` never falls back to the shared folder. It fails before the fork is written.

Out of scope: a target path for a branch (ULT-7), physical removal of the `workspaces` folder (Phase 7B), and the `instance`, `review`, `self` and `update` dependencies on `workspaces`.

Plan: `plans/branches-without-isolation.md` in the wrapper repository.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented in #13300 (src fd7ab8f00..d5788a7ef, wrapper b61175a..00a9156). Lineage only forks and wants workspaces. coding-workflow applies isolation through persona-application branch-start inside lineage's setup, in one transaction. isolated true requires a worktree and never falls back; false gives the shared folder; omitted uses the definition's setting, else the workspaces default (shared folder with the reason when the folder cannot be isolated). The tool result, card and side-chat note name the mode. Divergence: watchdog/idle.ts wants workspaces instead of needing it (2 lines). The review approved it with P3 findings only, which are fixed or recorded.
<!-- SECTION:NOTES:END -->

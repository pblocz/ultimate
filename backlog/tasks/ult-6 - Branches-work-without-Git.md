---
id: ULT-6
title: Branches work without Git
status: To Do
assignee: []
created_date: '2026-12-05T19:04:32Z'
labels:
  - coding-workflow
  - lineage
milestone: m-1
dependencies: []
priority: high
type: feature
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "the next task for it should be to have branches work without git". A branch is a delegated conversation. Starting one must not depend on the coding and Git workflows.

What the source shows today:

- `extensions/lineage/server.ts:1307` calls `host.need(WorkspacesApi)`, so lineage (branches and memory) does not load when `workspaces` is disabled.
- The `branch` tool (`extensions/coding-workflow/branch.ts`) sends `isolated: true` unless the caller passes `isolated: false`.
- `workspaces.create` (`extensions/workspaces/workspaces.ts:1166`) throws the isolation reason for a folder that is not a Git repository with a first commit, and throws `Enable workspaces to create an isolated conversation` when the extension is off.
- Lineage asks `workspaces.git` for the fork baseline (`head()`), and catches a missing HEAD, so only the commit baseline survives without Git.

So a branch in a non-Git folder starts only when the caller turns isolation off, and with `workspaces` disabled it does not start at all.

What "without Git" must mean: a branch starts, runs, and its subagents work in a folder with no repository; it reports, it concludes, and what a landing does for it is only what its target offers. The isolation such a branch gets, if any, comes from an isolation provider and not from a hard requirement on Git.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

---
id: ULT-114
title: Start the Git merge-conflict agent as a branch with no starter
status: In progress
assignee: []
created_date: '2026-12-13T17:37:24Z'
updated_date: '2026-12-13T17:41:19Z'
labels:
  - git
  - coding-workflow
milestone: m-1
dependencies: []
priority: medium
type: feature
ordinal: 140000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task for me to have the git extension merge conflict agents starting as proper branches. I think when they were created, they were created as side chats, as as just conversations with their own work tree, but now we have the capability of creating unparented branches. So we should use that."

What the code does now: `mergeRepo` in `extensions/project-git/sync.ts` starts the agent on a conflict with `subagents.createChild`, `owner: { kind: 'ownerless' }`, `label: 'chat'`, then `workspaces.create` for its worktree. That conversation is not a lineage branch: it has no `lineage.branch` document, no row in the project tree, no lander, and no landing mark. ULT-29 criterion 7 records this shape.

The capability the user names is ULT-64.2: `startBranch` in `extensions/coding-workflow/start.ts` starts a branch with no `starter`, written as a branch of the project's root, and it needs no standing coordinator.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

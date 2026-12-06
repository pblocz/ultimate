---
id: ULT-34.4
title: Let extensions add optional parameters to a branch start
status: To refine
assignee: []
created_date: '2026-12-06T14:04:20Z'
updated_date: '2026-12-06T16:29:35Z'
labels:
  - workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: medium
type: feature
ordinal: 38000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decision 11).

The user's words: "can the branch be extended with optional parameters that other modules can implement? This would allow for the backlog extension to extend branches with an optional task, that get recorded properly."

Outcome: an extension can add optional parameters to the `branch` tool. The extension gets a call in the start transaction and records the value on the branch.

Known facts:
- Today the `branch` tool has a fixed schema: `prompt`, `title`, `family`, `path`, `isolated` (`extensions/coding-workflow/branch.ts`).
- A pattern for this already exists: isolation is the `PersonaApplication` point (`shared/persona-application.ts`). `workspaces` provides it, and `branch` calls it inside the start transaction (`applyIsolation`).

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

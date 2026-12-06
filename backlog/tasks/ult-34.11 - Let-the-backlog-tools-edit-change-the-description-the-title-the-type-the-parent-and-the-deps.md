---
id: ULT-34.11
title: >-
  Let the backlog tool's edit change the description, the title, the type, the
  parent and the deps
status: To refine
assignee: []
created_date: '2026-12-06T14:42:11Z'
updated_date: '2026-12-06T16:29:37Z'
labels:
  - backlog
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: medium
ordinal: 49000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The `backlog` tool's `edit` action writes only `status`, `assignee`, `notes` (appended), `plan` (replaced) and `acceptanceCriteria` (added). The extension's `create` action can set a title, a description, labels, a priority, a milestone, a parent and deps, but no later edit can change them.

Two consequences, seen while building the refinement skill (ULT-34.3):
- A refined task cannot put its spec in the description, because the tool cannot change it. The skill writes the spec into the plan field instead.
- A split cannot make its parent an epic, because the tool cannot set the type. The skill leaves the parent's type as it is.

The CLI already supports the fields: `backlog task edit` takes `-t/--title`, `-d/--description`, `--type`, `-p`-style parent and `--dep`. This task gives the tool the same fields, so the refined spec can live in the description and a split can name its parent an epic.

Decided by the user in #19026: create this task, parent ULT-34, label `backlog`.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

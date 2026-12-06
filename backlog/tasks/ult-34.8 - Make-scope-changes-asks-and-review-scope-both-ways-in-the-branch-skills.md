---
id: ULT-34.8
title: Make scope changes asks and review scope both ways in the branch skills
status: To refine
assignee: []
created_date: '2026-12-06T14:04:21Z'
updated_date: '2026-12-06T20:24:36Z'
labels:
  - workflow
milestone: m-0
dependencies:
  - ULT-34.2
  - ULT-50
parent_task_id: ULT-34
priority: high
type: docs
ordinal: 42000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decision 7).

The user's words: "any scope creep should go to the user directly in the form of asks, as that blocks the progress and force the user to be involved and avoids the parent going rogue and acting on its own."

Outcome: the built-in branch skills make scope changes into asks, and the review checks scope in both directions.

Known scope:
- `branch-work` and `coding-execution`: a scope change stops the work and goes to the user as an ask. Neither the branch nor its parent decides it.
- `coding-review`: today it checks only "unmet criteria". It must also list each change that no criterion asks for.
- The divergence string on `workspace submit` lists the approved scope changes, or "None".

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

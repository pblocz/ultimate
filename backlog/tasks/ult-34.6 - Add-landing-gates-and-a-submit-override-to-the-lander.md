---
id: ULT-34.6
title: Add landing gates and a submit override to the lander
status: To refine
assignee: []
created_date: '2026-12-06T14:04:21Z'
updated_date: '2026-12-06T16:29:35Z'
labels:
  - workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: medium
type: feature
ordinal: 40000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decisions 8, 10 and 11).

The user's words: "The agent would need the ability to override it on submit, for example if a submit gets blocked, the next submit could add an override with a reason, for example if I allowed it."

Outcome: extensions can add landing gates that run before the merge, and `workspace submit` takes an `override` reason for a blocked gate.

Known facts:
- Today the lander is code only: "no model runs in it" (`extensions/workspaces/README.md`). Its extension points are `lander.checks` (shell commands that get no submission context) and the `workspaces.landed` event (after the landing).
- `workspace submit` has only `divergence` (`extensions/workspaces/server.ts`).
- A gate needs the submission context: the submitter, the divergence, the task link and the override.
- Only an override that cites an ask the user answered is accepted. The landing card and the task show it.
- A project without gates keeps today's behaviour.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

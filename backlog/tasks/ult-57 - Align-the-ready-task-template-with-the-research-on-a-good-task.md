---
id: ULT-57
title: Align the ready task template with the research on a good task
status: To refine
assignee: []
created_date: '2026-12-07T02:08:51Z'
labels:
  - ledger
  - skills
milestone: m-0
dependencies: []
priority: medium
type: enhancement
ordinal: 68000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I think we might be missing some points here for like the problem, for example. Or even going from high level to low level?" Then: "Let's create a new task for improving the quality of the task template. Add all these investigations with the sources, it is important, add the sources to that task as an investigation document. Then during refinement the whatever is doing the refinement will explore the sources and all this investigation to come to the decision of what the actual scope is going to be."

## Problem

The template of a ready task holds eight parts. It does not hold the problem, the context, the unknowns, the alternatives, the evidence that a run must return, the permitted means, or the stop and ask conditions. Two research passes found those parts in the software development sources and in the agent sources. The template also has no level above the task, and no approach between the outcome and the files.

## Investigation

`backlog/docs/investigations/doc-1 - Task-template-quality-investigation.md` (doc-1) holds both research passes with the source URLs, the comparison against the current template, a candidate combined structure, and ten questions for the refinement to settle. Refinement reads it. It holds no decision and no scope.

## What exists today

- `extensions/backlog/skills/refine-task/assets/ready-task.md`: the template.
- `extensions/backlog/skills/refine-task/SKILL.md`, Step 5: the rule for each part, and the two minute check.
- ULT-34 decision 5: the Definition of Ready.

Source conversation: #40229.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

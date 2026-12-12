---
id: ULT-95.3
title: Remove chapter storage
status: To refine
assignee: []
created_date: '2026-12-12T01:14:34Z'
labels: []
milestone: m-1
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 113000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove chapter support from our Ultimate fork. Each project already has one chapter, so keep its existing `state.sqlite` and `trace.sqlite` and remove chapter-specific paths, settings, and runtime behavior. Preserve existing history, conversation IDs, and pending work. Do not build a multi-chapter migration or archive interface. Changes to automation behavior are separate work.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

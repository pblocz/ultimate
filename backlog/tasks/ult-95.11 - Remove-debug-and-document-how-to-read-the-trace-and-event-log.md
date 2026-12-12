---
id: ULT-95.11
title: Remove debug and document how to read the trace and event log
status: To refine
assignee: []
created_date: '2026-12-12T03:00:18Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 123000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove the `debug` extension and its tool, which five calls used only for the `events` query. Document the alternatives in the self maintenance skill: durable events through the System extension's `stream` action, recorded calls through `ultimate.trace()`, the task graph through `ultimate.taskGraph()`, and extension contracts through `ultimate.catalogue()`, `ultimate.apis()` and `ultimate.api(name)`. Remove `debug` from @ultimate's tool list.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

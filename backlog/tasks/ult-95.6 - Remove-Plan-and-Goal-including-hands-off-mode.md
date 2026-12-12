---
id: ULT-95.6
title: Remove Plan and Goal, including hands-off mode
status: To refine
assignee: []
created_date: '2026-12-12T01:56:30Z'
updated_date: '2026-12-12T01:56:40Z'
labels: []
milestone: m-1
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 117000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove the separate `plan` and `goal` extensions and their tools. Remove Go hands-off, its reminders and reports for new work, and the associated controls. Keep Backlog and the active task as the record of work. Do not merge Plan into Goal, introduce a replacement ledger, or delete existing conversation history.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Research for refinement

- Conversation #124345: the user chose to remove Plan and Goal, including hands-off mode, and keep Backlog and the active task. The history check found Plan work in an older landing-gates effort (#50356) and related reads, but no Goal run in the sample. Do not treat this as proof that no old records exist.
- Our [`plan`](../../extensions/plan/README.md) has its own epic and task ledger. Our [`goal`](../../extensions/goal/README.md) adds a separate hands-off mode, reminders, and final reports. Check prompt sections, commands, tools, task links, and reminder automations. Preserve old conversation records and the Backlog approval and landing workflow.
- Upstream [merged Plan and Goal](https://github.com/HazAT/ultimate/commit/c6b885b53) in [step 10 of its v2 plan](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md) and [kept hands-off mode](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/goal/README.md). Our change deliberately does not copy that replacement or its migration from open plans to goals.
- Related: ULT-20, Integrate Plannotator plan review with the plan extension, assumes `plan` remains. Review its relevance separately; no task was closed by this decision. Apply [Core and extensions](../../docs/architecture/core-and-extensions.md): remove feature-owned behavior, not the common agent runtime.
<!-- SECTION:NOTES:END -->

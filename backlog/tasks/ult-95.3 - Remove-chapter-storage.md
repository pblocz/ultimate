---
id: ULT-95.3
title: Remove chapter storage
status: To refine
assignee: []
created_date: '2026-12-12T01:14:34Z'
updated_date: '2026-12-12T12:03:09Z'
labels: []
milestone: m-7
dependencies:
  - ULT-95.1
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Research for refinement

- Conversation #124345: the live host reported one chapter, `the-beginning`. The user confirmed that no project in this fork has more than one chapter and explicitly excluded a multi-chapter migration. ULT-95.1 removes the Dream controls without changing chapter storage.
- Our [`lib/chapters.ts`](../../lib/chapters.ts) keeps the first chapter's databases at the project home and says a home that never switched has no chapter index. [`server/harness.ts`](../../server/harness.ts) opens the active chapter's state. Search for other chapter inputs before removal, including chapter reads in Codemode, agent definition fields, cloud paths, and script paths. Do not remove unrelated features that use those paths.
- Upstream first [removed chapter support on 8 December](https://github.com/HazAT/ultimate/commit/e0ff0b7fd), then [added its automatic startup upgrade on 11 December](https://github.com/HazAT/ultimate/commit/82dd1dfba). See the [upgrade guide](https://github.com/HazAT/ultimate/blob/5e8abb3d2/migrations/2026.12.0-v2.md) and [migration skill](https://github.com/HazAT/ultimate/blob/5e8abb3d2/skills/migrate-to-v2/SKILL.md). Upstream's support for older chapters, removed plans, and dropped script automations is not our requested scope.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md). Keep the Pi Durable store and preserve history, IDs, and pending work. The intended removal is our chapter layer, not SQLite or Pi Durable's own migrations.
<!-- SECTION:NOTES:END -->

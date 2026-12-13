---
id: ULT-95.7
title: Shorten onboarding to Get ready
status: To refine
assignee: []
created_date: '2026-12-12T01:58:53Z'
updated_date: '2026-12-13T03:17:36Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 118000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Keep Get ready for provider login and model selection. Keep project trust and extension controls. Remove the automatic coding tour, Start here, the manual walkthrough, and the coding setup cards. Do not require Git or an automatic agent turn to finish first run. Keep normal agent help and worktree behavior outside onboarding.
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

- Conversation #124345: the user chose to remove the walkthrough and setup cards, not keep the walkthrough as a manual command. Keep Get ready, project trust, and extension controls. Splash removal is in ULT-95.1, Remove unused extensions.
- Upstream: [Get ready only commit](https://github.com/HazAT/ultimate/commit/7ae0be64b), [step 9 of the v2 plan](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md), and [final onboarding README](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/onboarding/README.md). Upstream keeps provider login and model selection. It removes Start here, the survey, coding walkthrough, and setup cards.
- Our [Onboarding](../../extensions/onboarding/README.md) owns generic setup and project trust. [Coding workflow](../../extensions/coding-workflow/README.md#coding-onboarding) already supplies the walkthrough and cards through an extension point. Remove unused coding onboarding paths without moving them into core or changing ordinary Git and worktree features. Apply [Core and extensions](../../docs/architecture/core-and-extensions.md).

Refinement in progress, #174980.

Decision 1 (user): after the removal, @ultimate reads the project on the user's first input in a project, as upstream step 9 does. One paragraph in `extensions/supercoordinator/agents/ultimate.md`: read `README.md`, `AGENTS.md` and the repository, write one `project-overview` memory, and offer `.ultimate/settings.json` only when the user wants it. Reason: the tour wrote the project's first memories, and the project bar shows that memory count; the reading must not need a turn the user did not ask for. Rejected: pure removal with nothing reading the project, because a new project then starts with an empty memory and nothing learns the project.

Refinement in progress, #174980.

Decision 2 (user): remove `integrate-ultimate` and `adopt-ultimate-setup` with `how-ultimate-works`, as upstream step 9 does. Also remove the @ultimate sentence that names `integrate-ultimate`. Reason: after the tour goes, no automatic path reaches these skills, and the generic documents hold the advice a direct request needs. Rejected: keeping them with rewritten trigger text, because that leaves three onboarding skills in a fork that shortens onboarding.
<!-- SECTION:NOTES:END -->

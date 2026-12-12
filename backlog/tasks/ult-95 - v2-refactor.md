---
id: ULT-95
title: v2 refactor
status: To refine
assignee: []
created_date: '2026-12-12T00:12:08Z'
updated_date: '2026-12-12T01:19:31Z'
labels: []
milestone: m-1
dependencies: []
type: epic
ordinal: 110000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Reduce the scope and complexity of our Ultimate fork. Start by removing extensions we do not use. Use [upstream’s v2 plan](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md) as a guide. Review the other upstream changes as separate deliverables.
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
## Research and design references

- [Original upstream v2 plan, `Ultimate distilled`](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md). Upstream removed it from `main`; this revision preserves the numbered plan and removal counts.
- [Upstream changes from the pre-v2 base to the reviewed revision](https://github.com/HazAT/ultimate/compare/c6c568f87...5e8abb3d2) and [v2 upgrade guide](https://github.com/HazAT/ultimate/blob/5e8abb3d2/migrations/2026.12.0-v2.md). The upstream base already used Solid. Our fork keeps React and adapts selected features rather than rebasing onto v2.
- Our design rules: [Core and extensions](../../docs/architecture/core-and-extensions.md), [Conversations and branches](../../docs/architecture/conversations-and-branches.md), and the parent repository's `plans/agent-core-decoupling.md` and `docs/agent-core.md`. Keep Pi Durable and the existing extension host. Do not make ordinary conversations depend on Git, worktrees, the browser, or a coding coordinator.
- Investigation and scope decisions: conversation #124345. The children are independent deliverables. Their notes distinguish upstream behavior from our requested scope.
<!-- SECTION:NOTES:END -->

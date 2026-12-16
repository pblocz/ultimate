---
id: ULT-95
title: v2 refactor
status: Done
assignee: []
created_date: '2026-12-12T00:12:08Z'
updated_date: '2026-12-16T09:20:52Z'
labels: []
milestone: m-7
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
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## Order

The principle: remove first, change storage second, change behavior third, change views fourth, build new features last.

| # | Task | Why here |
|---|---|---|
| 1 | ULT-95.1: Remove unused extensions | Ten unused extensions plus the unused reviewer setup. Changes no storage, and unblocks ULT-95.3, ULT-95.6, ULT-95.9 and ULT-95.10. |
| 2 | ULT-95.11: Remove debug and document how to read the trace and event log | Small and safe. Runs right after ULT-95.1 so the maintenance skill is rewritten once, against the reduced extension set. |
| 3 | ULT-95.6: Remove Plan and Goal, including hands-off mode | Must come before the automations work, because the goal reminder is a built-in automation it would otherwise have to handle. |
| 4 | ULT-95.3: Remove chapter storage | Chapters only make sense to remove once Dream is gone in ULT-95.1. It is a storage change, so it precedes the behavior work. |
| 5 | ULT-95.4: Generic automations | With Dream and Goal gone, it handles fewer built-ins. It changes how work starts, so it precedes the view work. |
| 6 | ULT-95.8: Remove rewind and catch-up notes | Catch-up owns the tally text that ULT-95.9 removes. Removing it first makes that task smaller. |
| 7 | ULT-95.9: Remove the History page and the tally | Needs Dream gone for its memory header, and the catch-up text gone first. |
| 8 | ULT-95.5: Keep server notices and failed runs in Inbox | Independent of the others. Precedes the Settings page, because notices are an attention surface that page touches. |
| 9 | ULT-95.10: Settings page, three sections | After the removals, so each section is written once. The Extensions panel it absorbs exists today. |
| 10 | ULT-95.7: Shorten onboarding to Get ready | After ULT-95.10, because both edit the Extensions panel and its onboarding code. |
| 11 | ULT-95.2: Replace Side chat with Threads | The largest new work. Build it on the reduced base rather than beside features that are about to go. |

## Notes

- **Missing task:** after every removal, agent definitions, skills and docs still name Dream, Plan, chapters and the review team. That cleanup must run last, when the final extension set is known. It is not filed yet.
- **Proposed dependencies, not recorded:** ULT-95.3 after ULT-95.1, ULT-95.4 after ULT-95.6, and ULT-95.9 after ULT-95.8.
- Upstream reference for the whole epic: [Ultimate distilled](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md) and [the v2 upgrade guide](https://github.com/HazAT/ultimate/blob/5e8abb3d2/migrations/2026.12.0-v2.md). Our design rules: [Core and extensions](../../src/docs/architecture/core-and-extensions.md) and [Conversations and branches](../../src/docs/architecture/conversations-and-branches.md) in the fork, and `docs/agent-core.md` in the parent repository.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Research and design references

- [Original upstream v2 plan, `Ultimate distilled`](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md). Upstream removed it from `main`; this revision preserves the numbered plan and removal counts.
- [Upstream changes from the pre-v2 base to the reviewed revision](https://github.com/HazAT/ultimate/compare/c6c568f87...5e8abb3d2) and [v2 upgrade guide](https://github.com/HazAT/ultimate/blob/5e8abb3d2/migrations/2026.12.0-v2.md). The upstream base already used Solid. Our fork keeps React and adapts selected features rather than rebasing onto v2.
- Our design rules: [Core and extensions](../../docs/architecture/core-and-extensions.md), [Conversations and branches](../../docs/architecture/conversations-and-branches.md), and the parent repository's `plans/agent-core-decoupling.md` and `docs/agent-core.md`. Keep Pi Durable and the existing extension host. Do not make ordinary conversations depend on Git, worktrees, the browser, or a coding coordinator.
- Investigation and scope decisions: conversation #124345. The children are independent deliverables. Their notes distinguish upstream behavior from our requested scope.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Epic closed after its subtasks. All 12 subtasks have status Done: ULT-95.1 to ULT-95.11 and ULT-107. The other tasks in milestone m-7 are also Done: ULT-120, ULT-127, ULT-128, ULT-131 and ULT-133. All 18 tasks of milestone m-7 are Done.
<!-- SECTION:FINAL_SUMMARY:END -->

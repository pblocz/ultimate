---
id: ULT-5
title: Explore how to visualize the backlog
status: Done
assignee:
  - '@ultimate'
created_date: '2026-12-05T18:54:46Z'
updated_date: '2026-12-05T19:35:53Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: high
type: spike
ordinal: 5000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: explore what is the best way of visualizing the backlog, if it is a side panel or a new complete section similar to System, that is for managing the backlog itself. The ledger is markdown in /repo/src/backlog today, read through the CLI only. The browser board is unauthenticated, so it is not exposed. The recommendation must name the tradeoffs between a panel over the conversation and a full surface, and how each reads the files.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [x] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decision (the user's words): let's implement ours then; as a start I would create it read only. The build is ULT-9.
Set aside: framing the CLI's own board inside the surface. Reasons: it needs a second origin exposed and a Compose and Serve change, the surface cannot read which task is open (cross-origin), the board's endpoint has no access check of its own, and it is a second design inside Ultimate.
Facts for the build: reads are 'backlog task list --json' and 'backlog task view <id> --json'; the statuses and the DoD come from backlog/config.yml; 'backlog milestone list' has no --json; the ledger root here is /repo/src/backlog, not the project root. Writes, when they come, run the CLI and never write markdown.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Our own surface for the ledger, read only first (ULT-9). A right-panel tab was rejected: it is fixed at 22rem and cannot resize (web/src/app/primitives.tsx:576). Framing the CLI's board was set aside for the reasons in the notes. The data path is the backlog CLI's JSON output, not a markdown parser. No code in this task.
<!-- SECTION:FINAL_SUMMARY:END -->

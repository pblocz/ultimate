---
id: ULT-9
title: Show the backlog in a read-only surface
status: Done
assignee:
  - '@ultimate'
created_date: '2026-12-05T19:35:45Z'
updated_date: '2026-12-05T19:56:16Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: high
type: feature
ordinal: 9000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: let's implement ours then; as a start I would create it read only. Our own surface for the ledger, the outcome of ULT-5, with no editing and no writes to the ledger.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Open Backlog shows the configured status columns, each task's details, and milestone progress.
- [x] #2 The surface polls only while it is visible, does not call the CLI again for an unchanged ledger, and never writes to the ledger.
- [x] #3 Missing ledger, missing CLI, empty ledger and CLI failure each show a distinct message.
- [x] #4 The board and the task detail work at desktop and phone widths in both themes.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed in extensions/backlog (commit 716e1c8a in /repo/src): a read-only surface with status columns, task cards, a task detail with description, acceptance criteria, DoD, notes and comments, milestone progress with a shortcut, and a docked conversation.

Reads only: 'backlog task list --json', 'backlog config get statuses', 'backlog milestone list --show-completed --plain', 'backlog task view <id> --json'. No action writes the ledger. The ledger root comes from the project setting backlog.root, default <project>/backlog.

Verified: pnpm check, the four tests in extensions/backlog/test/server.test.ts, and Playwright on the running host at 1440 px and 390 px in dark and light, board and detail, with no console errors. The four error states are covered by the server tests and the branch's isolated fixtures, not by disrupting the live ledger. Not verified: a physical phone, and the full test suite was not run. Nothing pushed.
<!-- SECTION:FINAL_SUMMARY:END -->

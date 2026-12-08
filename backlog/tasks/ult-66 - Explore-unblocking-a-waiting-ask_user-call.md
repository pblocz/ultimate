---
id: ULT-66
title: Explore unblocking a waiting ask_user call
status: To refine
assignee: []
created_date: '2026-12-07T23:36:14Z'
labels:
  - questions
  - automations
  - tools
milestone: m-4
dependencies: []
ordinal: 77000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, from the ULT-64 refinement (#48318): "A automation being blocked is a different issue. We probably should create a follow-up task to explore against unblocking ask users."

Context: after ULT-64, an automation run can call `ask_user`. The call waits up to 24 hours (`PARKED_DEADLINE_MS`, `extensions/messages/parked.ts:16`). While a run is in progress, each next fire of its automation is recorded as `skipped` (`extensions/automations/scheduler.ts:168-170, 218-220`), so an unanswered card stops a schedule. `extensions/messages/README.md:87-89` says: "A parked call assumes the user is present. [...] Nothing ends a park but the answer, the dismissal, the timeout and Stop. An automated unblock is not built yet."
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

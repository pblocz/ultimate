---
id: ULT-101
title: Reduce slow tests and full server starts in the fast suite
status: To refine
assignee: []
created_date: '2026-12-12T15:51:44Z'
labels: []
dependencies: []
type: task
ordinal: 127000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Cover all known slow tests in `pnpm test`, not just onboarding. Use the lander runs and full-suite logs from conversation #139463 to identify slow files and repeated timeouts. Find full Ultimate server starts, including starts through shared fixtures. Replace full starts with direct tests or mocks wherever possible. Keep at most one full server start for the critical path across the whole onboarding suite. Share a source copy where remaining server tests can use the same source safely. Keep real startup, restart, reload, and transport checks only where they prove behavior a smaller test cannot prove. Use end-to-end tests where the behavior needs a browser or a separate process. Check slow files that do not boot a server too, so the task addresses the full set of slow tests.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

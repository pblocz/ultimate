---
id: ULT-157
title: Add settings for call trace retention rows and days
status: To refine
assignee: []
created_date: '2026-12-17T23:41:10Z'
labels:
  - settings
  - trace
dependencies: []
type: feature
ordinal: 191000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Add settings for the two call trace retention limits so an operator can override them in configuration: `rows` (currently 200,000) and `days` (currently 7). The defaults are hardcoded in `server/trace.ts` (`callTrace`) and used from `server/harness.ts` for `trace.sqlite`. `docs/extensions/introspection.md` states the current limits.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

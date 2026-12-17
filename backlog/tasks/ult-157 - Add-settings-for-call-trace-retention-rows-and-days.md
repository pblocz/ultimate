---
id: ULT-157
title: Add settings for call trace retention rows and days
status: To refine
assignee: []
created_date: '2026-12-17T23:41:10Z'
updated_date: '2026-12-17T23:47:28Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #290105. The user accepted the proposal (answer 2856, "Seen it fine"): one layered setting `traceRetention` with optional positive integer fields `rows` and `days`; `server/harness.ts` reads it with `readLayeredSetting` (project over user); a value the parse function rejects reports one notice and falls through to the other layer; omitted fields keep their defaults (200,000 rows, 7 days); the values are read when the harness opens, so a change needs a restart; `docs/settings.md` and `docs/extensions/introspection.md` document the key and defaults; there is no Settings page control.
<!-- SECTION:NOTES:END -->

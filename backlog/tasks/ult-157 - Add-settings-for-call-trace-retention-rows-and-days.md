---
id: ULT-157
title: Add settings for call trace retention rows and days
status: To refine
assignee: []
created_date: '2026-12-17T23:41:10Z'
updated_date: '2026-12-17T23:51:57Z'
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

Refinement in progress, #290105. Refinement review findings resolved (draft fixes, not user decisions):
- Gap: no host object exists in `server/harness.ts` before the trace is created. Draft fix: Approach names the four host members built there (user home, gated project settings, notice through `options.report`, resource map); AC5 now checks the notice through `prepareHarness` with `report`.
- Evidence gap: AC1 could pass a retention object directly to `callTrace`. Draft fix: AC1 creates the harness from a written user settings file; AC2 and AC3 cover start timing and project precedence.
- Evidence gap: AC6 passes on the base revision. Draft fix: AC6 is labeled a regression guard; Approach keeps the `callTrace` default argument; no other criterion relies on it.
- Gap: rejected shapes open and large values fail SQLite. Draft fix: Choices set positive safe integers and reject unknown fields, so `rows` above `Number.MAX_SAFE_INTEGER` cannot stop pruning and a typo reports a notice; AC5 names the rejected shapes.
- Gap: a project trusted after start waits for the next restart. Draft fix: Approach and AC7 state that the setting and a newly trusted project apply at the next start.
- Too much: AC4 and AC5 fixed the reader's internal return shape. Draft fix: criteria state the limits that apply.
No documentation gap and no post-landing check were found. No open user decision.
<!-- SECTION:NOTES:END -->

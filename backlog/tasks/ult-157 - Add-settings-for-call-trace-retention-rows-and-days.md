---
id: ULT-157
title: Add settings for call trace retention rows and days
status: To implement
assignee: []
created_date: '2026-12-17T23:41:10Z'
updated_date: '2026-12-18T00:00:09Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A `traceRetention` value in the user settings file sets the trace's row and day limits. Check: one fast test in `test/trace.test.ts`: write the user settings file with `traceRetention: { days: 2 }`, create a harness, record a row dated 3 days ago and a recent row, and reopen the trace; the old row is gone and the recent row stays. Then, with `traceRetention: { rows: 2 }`, record four recent rows and reopen; the two newest rows remain.
- [ ] #2 The harness reads `traceRetention` when it prepares the harness, so a later change to the file waits for the next start. Check: one fast test: write `traceRetention: { rows: 2 }`, create the harness, rewrite the file to `{ rows: 100 }`, record four recent rows, open the trace and reopen it; the two newest rows remain.
- [ ] #3 A valid `traceRetention` in the trusted project settings file applies over the user settings value. Check: one fast test: user `{ rows: 5 }` and trusted project `{ rows: 2 }`; four recent rows become the two newest.
- [ ] #4 A missing `traceRetention`, or a field omitted from it, keeps the default for that value: 200,000 rows and 7 days. Check: one fast test of the setting read: no value keeps 200,000 rows and 7 days, `{ rows: 2 }` keeps 2 rows and 7 days, and `{ days: 2 }` keeps 200,000 rows and 2 days.
- [ ] #5 A `traceRetention` value that is not an object with positive safe integer fields and no other field is rejected in its layer with one notice, and the other layer or the defaults apply. Check: one fast test through `prepareHarness` with a `report` callback: trusted project `{ rows: 0 }` and user `{ rows: 3 }` reports one notice naming `traceRetention` and the project layer, and keeps at most three rows; a non-object user value reports one notice and keeps the default limits.
- [ ] #6 Without `traceRetention`, the trace keeps the default 7-day limit. Check: fast regression test in `test/trace.test.ts`: `callTrace(file)` with no retention argument drops a row older than 7 days and keeps a recent row on open; it also passes on the base revision and guards the default, not the new setting.
- [ ] #7 `docs/settings.md` documents `traceRetention` with its fields, defaults, layers, validation and that a change is read at the next start, and `docs/extensions/introspection.md` names the setting and the default limits. Check: read both files; each holds that text.
- [ ] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

The call trace keeps at most 200,000 rows and deletes rows older than 7 days. Both limits are hardcoded in `server/trace.ts`, and `server/harness.ts` opens `<home>/trace.sqlite` with them. An operator cannot keep more trace data without a code change.

**Why:** the user wants to override the two retention limits in configuration. Success: an operator sets the limits in a settings file, and the next server start keeps the chosen trace data.

### Outcome

The `traceRetention` setting overrides the call trace row and day limits on the next server start.

### Approach

The setting is one layered key, `traceRetention`, with optional positive integer fields `rows` and `days`:

```json
{ "traceRetention": { "rows": 1500000, "days": 30 } }
```

The trace module exports the default values and a reader that uses `readLayeredSetting` (the layered setting pattern), like `commitTrailers`. A valid value in the trusted project's `.ultimate/settings.json` applies over the value in `~/.ultimate/settings.json`. The winning object is the whole value: a field that it omits keeps its default, 200,000 rows or 7 days, not the other layer's value. A value that is not an object with only positive safe integer `rows` and `days` fields is rejected in its layer with one notice, and the other layer or the defaults apply. `callTrace` keeps its default argument with the same values, so its direct callers are unchanged. `server/harness.ts` reads the setting with the gated project settings before it creates the trace and passes the result to `callTrace`; the read builds the four host members that `readLayeredSetting` needs (user home, gated project settings, notice through `options.report`, and a resource map). Because the read happens at start, a change to the setting, or trusting a project, takes effect on the next start.

### Scope

**Size:** small change.

**Non-goals:**
- Do not add a control for `traceRetention` to the Settings page.
- Do not re-read the setting while the harness runs.
- Do not change the schema, columns or pruning schedule of `trace.sqlite`.

**Files:**
- `server/trace.ts`: the default retention values, the parse function and the reader of `traceRetention`.
- `server/harness.ts`: read the setting when the harness is prepared and pass it to `callTrace`.
- `docs/settings.md`: document `traceRetention`, its fields, defaults, layers, validation and start-time read.
- `docs/extensions/introspection.md`: state that the limits are defaults and name `traceRetention`.

### Decisions

1. The configuration is one layered key `traceRetention` with optional positive integer fields `rows` and `days`. [user]
2. A valid project value applies over a user value; a rejected value reports one notice in its layer and falls through to the other layer or the defaults. [user]
3. A field omitted from the winning value keeps its default: 200,000 rows or 7 days. [user]
4. The harness reads the setting when it opens, so a change needs a restart. [user]
5. There is no Settings page control. [user]

### Choices I made

- The valid range is a positive integer that is a safe JavaScript integer: zero rows or days would delete the whole trace, and a value above `Number.MAX_SAFE_INTEGER` makes the SQLite delete fail and stops all pruning.
- A `traceRetention` object with a field other than `rows` or `days` is rejected in its layer, so a typo such as `row` reports a notice instead of silently doing nothing.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-17 in #290105.

Rejected: two top-level keys (`traceRows` and `traceDays`): the proposal grouped both limits in one `traceRetention` object, and the user accepted it.
Rejected: re-reading the setting while the harness runs: the user accepted reading at harness start, so a change needs a restart.

Refinement review (shown with the approved draft):
- Finding: the harness has no host object for `readLayeredSetting` before the trace is created. Fixed: Approach names the four host members built in `server/harness.ts`; criterion 5 checks the notice through `prepareHarness` with `report`.
- Finding: criterion 1 could pass a retention object directly to `callTrace` and prove nothing about the setting. Fixed: criterion 1 writes the user settings file and creates the harness.
- Finding: criterion 6 passes on the base revision. Fixed: it is labeled a regression guard, and Approach states that `callTrace` keeps its default argument.
- Finding: rejected shapes were open, and a value above `Number.MAX_SAFE_INTEGER` makes the SQLite delete fail and stops pruning. Fixed: Choices require positive safe integers and reject unknown fields; criterion 5 names the rejected shapes.
- Finding: a project trusted after start waits for the next restart. Fixed: Approach and criterion 7 state the start-time read.
- Finding: criteria 4 and 5 fixed the reader's internal return shape. Fixed: criteria state the limits that apply.
No documentation gap, no post-landing check, and no open user decision.
<!-- SECTION:NOTES:END -->

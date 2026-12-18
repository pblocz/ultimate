---
id: ULT-157
title: Add settings for call trace retention rows and days
status: Done
assignee: []
created_date: '2026-12-17T23:41:10Z'
updated_date: '2026-12-18T00:44:45Z'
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
- [x] #1 A `traceRetention` value in the user settings file sets the trace's row and day limits. Check: one fast test in `test/trace.test.ts`: write the user settings file with `traceRetention: { days: 2 }`, create a harness, record a row dated 3 days ago and a recent row, and reopen the trace; the old row is gone and the recent row stays. Then, with `traceRetention: { rows: 2 }`, record four recent rows and reopen; the two newest rows remain.
- [x] #2 The harness reads `traceRetention` when it prepares the harness, so a later change to the file waits for the next start. Check: one fast test: write `traceRetention: { rows: 2 }`, create the harness, rewrite the file to `{ rows: 100 }`, record four recent rows, open the trace and reopen it; the two newest rows remain.
- [x] #3 A valid `traceRetention` in the trusted project settings file applies over the user settings value. Check: one fast test: user `{ rows: 5 }` and trusted project `{ rows: 2 }`; four recent rows become the two newest.
- [x] #4 A missing `traceRetention`, or a field omitted from it, keeps the default for that value: 200,000 rows and 7 days. Check: one fast test of the setting read: no value keeps 200,000 rows and 7 days, `{ rows: 2 }` keeps 2 rows and 7 days, and `{ days: 2 }` keeps 200,000 rows and 2 days.
- [x] #5 A `traceRetention` value that is not an object with positive safe integer fields and no other field is rejected in its layer with one notice, and the other layer or the defaults apply. Check: one fast test through `prepareHarness` with a `report` callback: trusted project `{ rows: 0 }` and user `{ rows: 3 }` reports one notice naming `traceRetention` and the project layer, and keeps at most three rows; a non-object user value reports one notice and keeps the default limits.
- [x] #6 Without `traceRetention`, the trace keeps the default 7-day limit. Check: fast regression test in `test/trace.test.ts`: `callTrace(file)` with no retention argument drops a row older than 7 days and keeps a recent row on open; it also passes on the base revision and guards the default, not the new setting.
- [x] #7 `docs/settings.md` documents `traceRetention` with its fields, defaults, layers, validation and that a change is read at the next start, and `docs/extensions/introspection.md` names the setting and the default limits. Check: read both files; each holds that text.
- [x] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Implementation, commits 6f3d3c248bac659a21e3f688f32e5f9547602018 and 8b9d920e3bbfdd4b269452e4ed98e4ad458d52be.

Changes:
- server/trace.ts: exports TraceRetention and traceRetentionDefaults (200,000 rows, 7 days); parseTraceRetention accepts an object with optional positive safe integer rows and days and no other field; readTraceRetention uses readLayeredSetting; callTrace keeps the default argument using the same defaults.
- server/harness.ts: prepareHarness reads traceRetention through readTraceRetention before it creates callTrace, builds the host members (userHome, gated projectSettings with silent report so extension discovery owns malformed-settings notices, notice through options.report at warning level, resource map), and passes the resolved limits to callTrace.
- docs/settings.md: documents traceRetention fields, defaults, layers, whole-object precedence, validation and next-start read.
- docs/extensions/introspection.md: names traceRetention and states the default limits.
- test/trace.test.ts: adds the retention tests and helpers.

Acceptance evidence (test file test/trace.test.ts, passing run after commit 6f3d3c248: `pnpm test --run test/trace.test.ts` passed all 24 tests; after commit 8b9d920e3 passed all 26 tests):
1. Met: `applies traceRetention days and rows from the user settings to the harness trace` writes user settings { days: 2 }, opens the harness trace, records a 3-day-old row and a recent row, reopens and asserts ['recent']; then user { rows: 2 }, four recent rows, reopen asserts ['three', 'four']. Failed on base f5be27079 at the reopened-trace assertion because the old row stayed.
2. Met: `reads traceRetention when the harness is prepared, so a later change waits for the next start` writes { rows: 2 }, prepares the harness, rewrites the file to { rows: 100 }, records four recent rows and reopens; asserts ['three', 'four']. Failed on base with ['one', 'two', 'three', 'four'].
3. Met: `applies a valid traceRetention in the trusted project settings over the user settings` uses user { rows: 5 } and trusted project { rows: 2 }; four rows reopen as ['three', 'four']. Failed on base with all four rows.
4. Met: `keeps the default traceRetention value for a missing setting or field` checks the setting read: no value -> { rows: 200_000, days: 7 }; { traceRetention: {} } -> defaults; { rows: 2 } -> { rows: 2, days: 7 }; { days: 2 } -> { rows: 200_000, days: 2 }. Added after the base failing run; base does not export readTraceRetention.
5. Met: `rejects an invalid traceRetention in the project layer with one notice and applies the user value` through prepareHarness with report: project { rows: 0 } and user { rows: 3 } report one warning notice naming traceRetention and project settings, and four rows keep ['two', 'three', 'four']; `rejects an invalid traceRetention in the user layer with one notice and keeps the default limits` reports one warning notice naming traceRetention and user settings for 'many' and keeps the 7-day default; `applies the traceRetention defaults without failing when no report callback is set` covers the no-callback path. `rejects a traceRetention that is not an object of positive safe integer rows and days fields` checks 11 invalid shapes (null, array, string, number, zero, negative, fraction, string field, 2**53, one unknown field, two unknown fields) with exact notice messages. The project-layer and user-layer tests failed on base (no notice reported); the reader tests were added later and need only the post-change run.
6. Met: `keeps the default 7-day limit when callTrace gets no retention argument` calls callTrace(file) with no retention, records an 8-day-old row and a recent row, reopens and asserts ['recent']. Passed on base f5be27079 via `pnpm test --run test/trace.test.ts -t "default 7-day"` (1 test) and in the full passing runs.
7. Met: read docs/settings.md (traceRetention paragraph and JSON example: fields rows and days, defaults 200,000 and 7 days, user/trusted project layers, whole-object replacement and omitted fields, validation with one notice, next-start read) and docs/extensions/introspection.md (names traceRetention and the default 7 days / 200,000 rows, links settings).
8. Met: see Review section below; the latest review approves the submitted tip 8b9d920e3bbfdd4b269452e4ed98e4ad458d52be.

Checks:
- `pnpm test --run test/trace.test.ts` passed 26 tests after commit 8b9d920e3.
- `pnpm exec vp lint server/trace.ts server/harness.ts test/trace.test.ts` passed (0 warnings, 0 errors).
- `pnpm exec vp check --no-fmt server/trace.ts server/harness.ts test/trace.test.ts` passed (no lint, type or format issues reported by check).
- Mutation on final changed ranges `server/harness.ts:18-19,server/harness.ts:156-169,server/harness.ts:172-172,server/trace.ts:19-21,server/trace.ts:128-177,server/trace.ts:179-179` with `--testFiles test/trace.test.ts`: 76 of 77 mutants killed (trace.ts 65/65, harness.ts 11/12). One equivalent survivor at server/harness.ts:166:11, `if (!settingsResources.has(key))` replaced with `if (true)`; readLayeredSetting calls host.resource once per harness preparation, so the cache is never read twice. Applied the exact mutant by hand and ran `pnpm test --run test/trace.test.ts`: 26 passed.

Drift: none. The project settings report callback is omitted in prepareHarness so extension discovery reports a malformed settings file once instead of twice; this is a review fix, not a scope change.

Review, #292245, range f5be270792f9f95728c7814fb5416cdd91c3f093..6f3d3c248bac659a21e3f688f32e5f9547602018: NEEDS CHANGES
- [P2] Failing run did not match the tests and did not show the expected assertions, commit message: fixed in 8b9d920e3bbfdd4b269452e4ed98e4ad458d52be (per-test failing assertions recorded; the two readTraceRetention tests noted as added after the failing run and not runnable on base)
- [P3] One test held four behaviors, test/trace.test.ts:687: fixed in 8b9d920e3bbfdd4b269452e4ed98e4ad458d52be (split into project-layer, user-layer and no-callback tests)
- [P3] Malformed project settings notice may repeat, server/harness.ts:158: fixed in 8b9d920e3bbfdd4b269452e4ed98e4ad458d52be (projectSettings report omitted; extension discovery reports a malformed settings file)
Decisions: none

Review follow-up, #292245, range 6f3d3c248bac659a21e3f688f32e5f9547602018..8b9d920e3bbfdd4b269452e4ed98e4ad458d52be: APPROVED
- Earlier P2 fixed; P3 split test fixed; P3 duplicate notice fixed. No new findings. Whole covered range f5be270792f9f95728c7814fb5416cdd91c3f093..8b9d920e3bbfdd4b269452e4ed98e4ad458d52be.
Decisions: none

Landing check follow-up: `pnpm check` failed on formatting in server/trace.ts after submit of 8b9d920e3. Wrapped the TraceRetentionHost type alias (formatting only) in commit e2e5e90d8. `pnpm exec vp fmt --check server/trace.ts` passed; `vp check --no-fmt` passed; `pnpm test --run test/trace.test.ts` passed 26 tests; mutation on updated ranges `server/harness.ts:18-19,server/harness.ts:156-169,server/harness.ts:172-172,server/trace.ts:19-21,server/trace.ts:128-180,server/trace.ts:182-182` killed 76 of 77 mutants (same equivalent survivor at server/harness.ts:166:11; harness.ts unchanged from the hand-run proof in 8b9d920e3).

Review follow-up, #292245, range 8b9d920e3bbfdd4b269452e4ed98e4ad458d52be..e2e5e90d82f334a572df4e00e0438111e711bbe0: APPROVED
- Formatting only; earlier P2 and P3 fixes stay fixed. No new findings. Whole covered range f5be270792f9f95728c7814fb5416cdd91c3f093..e2e5e90d82f334a572df4e00e0438111e711bbe0.
Decisions: none

Landing test failure on e2e5e90d8: extensions/cloud/test/cloud-backup.test.ts received `.ultimate` in the home after prepareHarness. Cause: the gated projectSettings call runs the trust store lock, which creates ~/.ultimate. Fixed in 5acc07928 by returning {} when projectRoot/.ultimate/settings.json does not exist, and added a fast test in test/trace.test.ts that prepareHarness creates no user settings folder with no settings file (failing run with guard removed: expected false, received true at test/trace.test.ts:820). Verification: trace tests 27 passed; cloud-backup 18 passed; the four files that failed in the landing check (cloud-backup, lineage-server, no-web, self-compaction) together with --maxWorkers 2 --hookTimeout 15000 passed 26 tests. Mutation on final ranges server/harness.ts:18-19,server/harness.ts:156-173,server/harness.ts:176-176,server/trace.ts:19-21,server/trace.ts:128-180,server/trace.ts:182-182 killed 80 of 81 mutants (trace.ts 65/65, harness.ts 15/16); one equivalent survivor at server/harness.ts:170:11, applied by hand and 27 tests passed. Format, lint and check passed.

Review follow-up, #292245, range e2e5e90d82f334a572df4e00e0438111e711bbe0..5acc07928760d383975e78eb3035a5a1fc39d581: APPROVED
- The guard fix and its test are approved; earlier P2 and both P3 findings stay fixed; no new findings. Whole covered range f5be270792f9f95728c7814fb5416cdd91c3f093..5acc07928760d383975e78eb3035a5a1fc39d581.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-18T00:12:07Z

---

Landing audit #292542 checked 8b9d920: passed.
- Criterion 1: met. `applies traceRetention days and rows from the user settings to the harness trace` writes the user settings file, creates the harness, records a 3-day-old row and a recent row, reopens and gets ['recent']; then with { rows: 2 } and four rows it gets ['three', 'four']. Commit 8b9d920e3 records the failing run on base f5be27079 and the passing run of 26 tests.
- Criterion 2: met. `reads traceRetention when the harness is prepared, so a later change waits for the next start` writes { rows: 2 }, prepares the harness, rewrites the file to { rows: 100 }, records four rows and gets ['three', 'four'] after reopen. The commit message records the base failing run and the passing run.
- Criterion 3: met. `applies a valid traceRetention in the trusted project settings over the user settings` uses user { rows: 5 } and a trusted project { rows: 2 }; four rows become ['three', 'four']. The commit message records the base failing run and the passing run.
- Criterion 4: met. `keeps the default traceRetention value for a missing setting or field` reads {} and { traceRetention: {} } as { rows: 200_000, days: 7 }, { rows: 2 } as { rows: 2, days: 7 }, and { days: 2 } as { rows: 200_000, days: 2 }. Commit 8b9d920e3 records the passing run of 26 tests.
- Criterion 5: met. `rejects an invalid traceRetention in the project layer with one notice and applies the user value` reports one notice 'Invalid traceRetention {"rows":0} in project settings: rows must be a positive safe integer; ignoring it' and keeps three rows from four; `rejects an invalid traceRetention in the user layer with one notice and keeps the default limits` reports one notice for 'many' and keeps the 7-day default. Commit 8b9d920e3 records the passing run.
- Criterion 6: met. `keeps the default 7-day limit when callTrace gets no retention argument` calls `callTrace(file)` with no retention argument, drops the 8-day-old row and keeps the recent row. Commit 8b9d920e3 records that it passed on base f5be27079 with `-t "default 7-day"` (1 test) and in the passing run.
- Criterion 7: met. The diff of `docs/settings.md` holds the `traceRetention` paragraph and JSON example with fields, defaults 200,000 rows and 7 days, user and trusted project layers, whole-object replacement, the one-notice validation and the next-start read. The diff of `docs/extensions/introspection.md` states the default limits and names `traceRetention`.
- Criterion 8: met. Review, #292245, range f5be27079..6f3d3c248 raises one P2 and two P3 findings; Review follow-up, #292245, range 6f3d3c248..8b9d920e3 is APPROVED. The ranges end at the submitted tip 8b9d920e3, and the P2 finding has the result 'fixed in 8b9d920e3'.

---

author: landing-audit
created: 2026-12-18T00:13:47Z

---

Landing audit #292542 checked e2e5e90: passed.
- Criterion 1: met. Audit #292542 checked commit 8b9d920. The commits since it (e2e5e90, formatting of a type alias only) and the docs and test files that criterion 1 rests on did not change, and the commit message of e2e5e90 records the passing run of 26 tests in `test/trace.test.ts`.
- Criterion 2: met. Audit #292542 checked commit 8b9d920. The commits since it, the divergence, the override reason and the task text did not change what criterion 2 rests on; e2e5e90 records the passing run of 26 tests.
- Criterion 3: met. Audit #292542 checked commit 8b9d920. The commits since it, the divergence, the override reason and the task text did not change what criterion 3 rests on; e2e5e90 records the passing run of 26 tests.
- Criterion 4: met. Audit #292542 checked commit 8b9d920. The commits since it, the divergence, the override reason and the task text did not change what criterion 4 rests on; e2e5e90 records the passing run of 26 tests.
- Criterion 5: met. Audit #292542 checked commit 8b9d920. The commits since it, the divergence, the override reason and the task text did not change what criterion 5 rests on; e2e5e90 records the passing run of 26 tests.
- Criterion 6: met. Audit #292542 checked commit 8b9d920. The commits since it, the divergence, the override reason and the task text did not change what criterion 6 rests on; e2e5e90 records the passing run of 26 tests.
- Criterion 7: met. Audit #292542 checked commit 8b9d920. The commits since it change only the wrapping of one type alias in `server/trace.ts`; `docs/settings.md` and `docs/extensions/introspection.md` are the same as in that audit.
- Criterion 8: met. Checked again because a new review section was added. Review, #292245, range f5be27079..6f3d3c248 raises one P2 and two P3 findings, all with the result 'fixed in 8b9d920e3'. Two follow-ups, #292245, cover 6f3d3c248..8b9d920e3 and 8b9d920e3..e2e5e90d8 and are APPROVED; the ranges end at the submitted tip e2e5e90d8.

---

author: landing-audit
created: 2026-12-18T00:36:16Z

---

Landing audit #292542 checked 5acc079: passed.
- Criterion 1: met. Checked again because `server/harness.ts` changed since audit #292542 checked e2e5e90. The test writes the user settings file and no project settings, so the new guard leaves the project layer empty and the user value applies; the commit message of 5acc079 records that `pnpm test --run test/trace.test.ts` passed 27 tests, which include this test.
- Criterion 2: met. Checked again because `server/harness.ts` changed since audit #292542 checked e2e5e90. The read still runs while the harness prepares, and the commit message of 5acc079 records the passing run of 27 tests that includes this test.
- Criterion 3: met. Checked again because `server/harness.ts` changed since audit #292542 checked e2e5e90. The test writes `<project>/.ultimate/settings.json`, so the new guard takes the gated read path and the trusted project value still wins; the commit message of 5acc079 records the passing run of 27 tests.
- Criterion 4: met. Checked again because `server/harness.ts` changed since audit #292542 checked e2e5e90. `readTraceRetention` is unchanged and the commit message of 5acc079 records the passing run of 27 tests that includes the default-value test.
- Criterion 5: met. Checked again because `server/harness.ts` changed since audit #292542 checked e2e5e90. The project-layer test writes a project settings file, so the new guard takes the gated read path and one notice is still reported; the commit message of 5acc079 records the passing run of 27 tests that includes the three notice tests.
- Criterion 6: met. Checked again because `server/harness.ts` and `test/trace.test.ts` changed since audit #292542 checked e2e5e90. The `callTrace` default argument is unchanged, and the commit message of 5acc079 records the passing run of 27 tests that includes the 7-day regression test.
- Criterion 7: met. Audit #292542 checked commit 8b9d920. The commits since it (e2e5e90 and 5acc079) change no doc file, so `docs/settings.md` and `docs/extensions/introspection.md` still hold the text that criterion 7 asks for.
- Criterion 8: met. Checked again because a new review section was added. Review, #292245, range f5be27079..6f3d3c248 raises one P2 and two P3 findings, all with the result 'fixed in 8b9d920e3'. Follow-ups, #292245, cover 6f3d3c248..8b9d920e3, 8b9d920e3..e2e5e90d8 and e2e5e90d8..5acc07928, all APPROVED; the ranges end at the submitted tip 5acc07928.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as eeda35fa2a794d3ab9ee3c91d5ac09f5698545dd on ulti-agent-main (#24069), 5 commits.

The branch adds the layered `traceRetention` setting with defaults, validation and a start-time read, fast tests for the user layer, the trusted project layer, the defaults and the rejection notices, and documentation in `docs/settings.md` and `docs/extensions/introspection.md`. The new commit 5acc079 skips the project settings read when the project has no settings file, so harness preparation creates no `~/.ultimate` folder, and adds a test for that. All eight criteria hold and review #292245 approved the submitted tip. The branch has not landed or pushed yet.
<!-- SECTION:FINAL_SUMMARY:END -->

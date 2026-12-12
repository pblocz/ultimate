---
id: ULT-101
title: Reduce slow tests and full server starts in the fast suite
status: In progress
assignee: []
created_date: '2026-12-12T15:51:44Z'
updated_date: '2026-12-12T16:31:21Z'
labels: []
dependencies: []
type: task
ordinal: 127000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Cover all known slow tests in `pnpm test`, not just onboarding. Use the lander runs and full-suite logs from conversation #139463 to identify slow files and repeated timeouts. Find full Ultimate server starts, including starts through shared fixtures. Replace full starts with direct tests or mocks wherever possible. Keep at most one full server start for the critical path across the whole onboarding suite. Share a source copy where remaining server tests can use the same source safely. Keep real startup, restart, reload, and transport checks only where they prove behavior a smaller test cannot prove. Use end-to-end tests where the behavior needs a browser or a separate process. Check slow files that do not boot a server too, so the task addresses the full set of slow tests.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Account for every current case from #139463, all new full server starts, and repeated timeouts. Include files and extension suites that take 10 seconds or more in the baseline. Check the inventory against the full-run report and trace starts through shared fixtures.
- [ ] #2 Each extension starts at most one full server in its fast suite. Onboarding retains one for its critical path. Check actual starts, including repeated calls through a fixture.
- [ ] #3 Each changed scenario has an equivalent check for its behavior. Run the affected fast tests with `pnpm test --run` and any moved checks with `pnpm test:e2e`, using the affected paths.
- [ ] #4 Check the named extension styles and onboarding failures and any other timeout that recurs on the current baseline. Reproduce the old failure where possible and verify the fix without a longer timeout or a skip.
- [ ] #5 Show less elapsed time in comparable full `pnpm test --run` results before and after on the same machine, with the same worker count and no competing suite. Record elapsed time, slow files, and failures. Use the 10-second target from `docs/testing.md` to flag extensions for investigation, not to block landing.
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

`pnpm test` starts full Ultimate servers through direct calls and shared fixtures. In two lander attempts, the only test failure was a timeout: first extension styles, then onboarding. Other files take longer even when they pass. Some slow tests do not start a full server, so removing server starts alone will not fix the suite.

### Outcome

The fast suite takes less time under comparable conditions. It still checks the same behavior, and each extension starts a full server at most once in its fast tests.

### Approach

Use the files and failures identified in #139463 as the initial list. Check the current suite for indirect server starts, repeated timeouts, and other slow files or extensions. Fix the recurring timeouts first.

Replace broad fixtures with direct calls, temporary files, or a small test harness. Follow [the fast test policy](../../docs/testing.md): share a source copy only if tests do not modify it, and keep settings and storage separate. Keep the single onboarding server start for the critical path. If a check must prove a real restart or isolation between servers, keep that check under `test/e2e/` and run it there.

### Scope

- **Files:** `test/`, `extensions/*/test/`, and `backlog/docs/ult-101-test-performance.md` for the inventory and results. Include fast tests for browser code and shared test fixtures.
- **Non-goals:** Do not change application behavior, increase timeouts, add skips, or move whole suites to end-to-end tests to improve the reported time.
- **Placement:** Keep the task independent, with no milestone or dependency changes. ULT-95.7, Shorten onboarding to Get ready, and ULT-95.2, Replace Side chat with Threads, change features, not the test policy. Do not remove coverage for features that still exist.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-12 in #139463, approval card 1844.
Rejected: onboarding-only refactor: the task covers the full fast suite.
Rejected: higher timeouts, new skips, or whole-suite moves: they do not remove the work that makes the tests slow.
Rejected: hard 10-second gate: `docs/testing.md` sets the time as a signal to investigate.

The user directed #141087 to stop the new baseline run and use existing lander logs for earlier timings. Do the fixture changes first: at most one full server start per extension in the fast suite, and one shared source copy across files where the source is read-only. Keep separate copies for tests that must change their sources. For criterion 5, use the existing lander runs as the before set and identify which elapsed-time comparisons are valid. Do not run a new baseline.
<!-- SECTION:NOTES:END -->

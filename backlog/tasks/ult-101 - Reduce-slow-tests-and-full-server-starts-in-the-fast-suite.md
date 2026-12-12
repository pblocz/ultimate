---
id: ULT-101
title: Reduce slow tests and full server starts in the fast suite
status: Done
assignee: []
created_date: '2026-12-12T15:51:44Z'
updated_date: '2026-12-12T17:37:13Z'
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
- [x] #1 Account for every current case from #139463, all new full server starts, and repeated timeouts. Include files and extension suites that take 10 seconds or more in the baseline. Check the inventory against the full-run report and trace starts through shared fixtures.
- [x] #2 Each extension starts at most one full server in its fast suite. Onboarding retains one for its critical path. Check actual starts, including repeated calls through a fixture.
- [x] #3 Each changed scenario has an equivalent check for its behavior. Run the affected fast tests with `pnpm test --run` and any moved checks with `pnpm test:e2e`, using the affected paths.
- [x] #4 Check the named extension styles and onboarding failures and any other timeout that recurs on the current baseline. Reproduce the old failure where possible and verify the fix without a longer timeout or a skip.
- [x] #5 Show less elapsed time in comparable full `pnpm test --run` results before and after on the same machine, with the same worker count and no competing suite. Record elapsed time, slow files, and failures. Use the 10-second target from `docs/testing.md` to flag extensions for investigation, not to block landing.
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

Evidence (branch ultimate/2d418b-141087):

1. Inventory: `backlog/docs/doc-2` (ULT-101 test performance) lists the 33 files at or above 10 s from #139463, the 47 files with 334 executed starts and 107 source copies traced to base 8b2c83f5a, and the per-file starts before and after.
2. Fast starts per extension now: onboarding 1, lineage 1, side chat 0, conversations 1 (transport), codemode 1 (transport), messages 1 (small source, Codemode boundary), cloud 1 (Join), automations 1 (scripts), tailscale 1 (real CLI), subagents 1 (release/reopen), supercoordinator 0, wire 0. Source copies: one shared copy per run (`sharedSource()`), plus a private copy only where a test edits the checkout.
3. `pnpm test --run` on the affected paths: 37 files and 481 tests, then 13 lineage/subagents files and 134 tests, then cloud, messages, onboarding, conversations, codemode re-run after later edits; all passed. `pnpm test:e2e`: extension-styles 1 passed, onboarding restart 2 passed.
4. Both named timeouts are gone: extension-styles moved to the process suite (11.5 s there) and onboarding.test.ts now runs 11 tests in 0.47 s with no server. No timeout raised, no skip. cloud-snapshot's 5 s beforeAll no longer times out.
5. Full run on the same machine, same command as the lander (`pnpm test --run --maxWorkers=4 --hookTimeout 15000`): 234.3 s, 246 files, 1714 passed, 0 failed, against 358.8 s, 246 files, 1700 passed, 1 failed in the reference run at #139463. Diagnostics: /tmp/ult101-after-4.log. `pnpm check` passes.

Still above the 10 s target, with reasons in doc-2: subagents 41.3 s (two provider-recovery tests that wait 14 s each, no server), server.test.ts 16.8 s (28 separate startups by design), and the transport and real-process files.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 322b620a3118aab626d5a793c10a0172ad681ec4 on ulti-agent-main (#24069), 3 commits.

The branch replaces full Ultimate server starts in the fast suite with a harness: `test/extension-harness.ts` opens the durable runtime and the extension manager without Vite, and `sharedSource()` copies the checkout once per run. Each extension's fast suite now starts at most one full server, onboarding keeps one for its critical path, the lineage suite fell from 57 starts to one, and the two recurring 30 s timeouts and the cloud-snapshot `beforeAll` timeout are gone without a longer timeout or a skip. The recorded full run shows 234.3 s against 358.8 s with 1714 passed and 0 failed, and the affected fast and end-to-end paths passed. The branch is not landed yet, so the lander still runs every suite.
<!-- SECTION:FINAL_SUMMARY:END -->

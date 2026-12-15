---
id: ULT-130
title: >-
  Keep the core tier and the event names readable when Stryker mutates an api.ts
  or refs.ts
status: Done
assignee: []
created_date: '2026-12-14T19:23:34Z'
updated_date: '2026-12-14T21:06:01Z'
labels: []
milestone: m-4
dependencies: []
type: bug
ordinal: 162000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user approved this task on 2026-12-14 (conversation #216429, card 2317).

Ultimate reads parts of each extension's `api.ts` and `refs.ts` as text: the line `export const tier = 'core'` (the `coreTier` pattern in `shared/extension-api.ts`, used by `server/discovery.ts` and `lint/ultimate.ts`), the summary doc comment (`lib/api-files.ts`), and the event names. When Stryker mutates such a file, its copy holds the rewritten line `export const tier = stryMutAct_9fa48("8155") ? "" : (stryCov_9fa48("8155"), 'core');`, so a core extension looks optional and the summary is lost.

Seen in the nightly mutation run: with `extensions/**/*.ts` in scope, these fast tests failed in the dry run: two in `test/extension-enablement.test.ts`, two in `test/lint-api.test.ts`, one in `extensions/onboarding/test/onboarding-flow.test.ts`. With `extensions/*/api.ts` and `extensions/*/refs.ts` left out of the scope, they pass. The nightly script leaves these files out; a branch that changes one of them cannot.

Possible fixes, for refinement: a `// Stryker disable` comment on the read lines, or readers that accept Stryker's rewritten text.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The core tier pattern reads the reprinted line with a trailing semicolon, and it still accepts the source line and rejects another tier. Check: one fast test in `test/contract-text.test.ts`: `coreTier` matches `export const tier = 'core';` and `export const tier = 'core'`, and does not match `export const tier = 'optional'`.
- [x] #2 The summary and event-name readers read Stryker's instrumented text: the opening doc comment followed by Stryker's helper functions, and an event call reprinted with its name kept. Check: one fast test in `test/contract-text.test.ts`: `apiSummary` returns the first sentence and `contractOutline` returns the summary and the event names; the test passes before and after the change.
- [x] #3 The ignorer returns the contract-text reason for the exported top-level `tier = 'core'` declarator and for the first string argument of an exported top-level `defineEvent` call in a file that imports `defineEvent`. It returns nothing for another tier value, an unexported `defineEvent` call, a `defineEvent` call in a file that declares `defineEvent` itself, and another ref call such as `actionRef`. Check: one fast test in `test/contract-text.test.ts` that calls `shouldIgnore` with paths of those shapes.
- [x] #4 A Stryker run over `extensions/messages/api.ts`, `extensions/messages/refs.ts` and `shared/events.ts` reports the tier and `board.sent` mutants as `Ignored` with the reasons `Ultimate reads the core tier line as text` and `Ultimate reads the contract event names as text`. No other mutant has those reasons. Check: one Stryker run in the branch with `--testFiles test/api-files.test.ts`; read its JSON report.
- [x] #5 With `extensions/**/*.ts` in scope, Stryker's initial test run passes for the five tests that failed: two in `test/extension-enablement.test.ts`, two in `test/lint-api.test.ts`, and one in `extensions/onboarding/test/onboarding-flow.test.ts`. Check: one Stryker dry run in the branch with `--mutate 'extensions/**/*.ts,!**/test/**,!**/e2e/**,!**/*.d.ts'` and those three test files; the output reports that the initial test run succeeded. Use a temporary config that sets `vitest.pool: 'forks'` until ULT-109 lands.
- [x] #6 The nightly mutation script's default mutation scope includes `extensions/*/api.ts` and `extensions/*/refs.ts`, and `docs/nightly-mutation.md` describes the contract-text ignorer instead of the exclusion. Check: read the `MUTATE` default in `data/agents/server/workspace/mutation/nightly.sh` and the "Settings that differ from a branch run" section of `docs/nightly-mutation.md`; the two exclusions and the exclusion row are gone, and the doc names the ignorer.
- [x] #7 `docs/extensions/core-tier.md` states that the core tier line may end with a semicolon. Check: read the core-tier page; it gives the accepted trailing semicolon.
- [x] #8 `docs/testing.md` explains that the contract-text ignorer marks the tier lines of `extensions/*/api.ts` and the event names of `extensions/*/refs.ts` as `Ignored`, leaves the core event names in `shared/events.ts` mutable, keeps Stryker's generated code out of the readers, and names the ignorer plugin in the `Ignored` row. Check: read the `Ignored` row and the mutation check section of `docs/testing.md`; both statements are present.
- [x] #9 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Ultimate reads parts of every extension's `api.ts` and `refs.ts` as text: the core tier line (`coreTier` in `shared/extension-api.ts`, used by `server/discovery.ts`, `lint/ultimate.ts` and `scripts/deps.ts`) and the event names (`contractOutline` in `lib/api-files.ts`). When Stryker mutates one of these files, it reprints the whole file and wraps the mutated expressions. A core extension then looks optional, and its event names disappear. Five fast tests fail in the dry run, so the nightly mutation script and every branch leave `extensions/*/api.ts` and `extensions/*/refs.ts` out of the mutation scope.

**Why:** the mutation check must cover the extension contract files. Today the nightly script leaves them out, and a branch that changes one of them cannot run the mutation check on it.

### Outcome

A Stryker run can include `extensions/*/api.ts` and `extensions/*/refs.ts` in its scope. The core tier, the contract summary and the event names stay readable, and the five fast tests pass in the dry run.

### Approach

Add a Stryker ignore plugin in `stryker-contract-ignorer.mjs`, next to `stryker.config.mjs`. `stryker.config.mjs` loads it with `appendPlugins` and `ignorers`. The plugin marks two kinds of mutant as `Ignored`, with the reason that Ultimate reads that text:
- the core tier declarator `export const tier = 'core'` (reason `Ultimate reads the core tier line as text`);
- the first string argument of an exported top-level `defineEvent(...)` call in a file that imports `defineEvent` (reason `Ultimate reads the contract event names as text`).

The ignorer gets no file name, so it matches the code shape. The check that the file imports `defineEvent` keeps the core event names in `shared/events.ts` mutable. Stryker places no mutant where the plugin returns a reason, so the text stays literal.

Stryker still reprints a mutated file and adds a semicolon after the tier line (`export const tier = 'core';`). `coreTier` in `shared/extension-api.ts` will accept the optional semicolon; a comment names the origin.

The event-name reader and `apiSummary` stay unchanged. Stryker keeps the opening doc comment at the top of the instrumented file, so the summary still reads.

Remove the two contract-file exclusions from the nightly script `data/agents/server/workspace/mutation/nightly.sh` in the parent repository `/repo` and remove the exclusion row from `docs/nightly-mutation.md`; the doc describes the contract-text ignorer. `docs/testing.md` adds the ignorer plugin to the `Ignored` row and explains the protected lines and the limit of the ignorer. `docs/extensions/core-tier.md` states that the tier line may end with a semicolon.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change the extension contract files (`extensions/*/api.ts`, `extensions/*/refs.ts`).
- Do not make `coreTier`, `apiSummary` or `contractOutline` accept Stryker's generated `stryMutAct`/`stryCov` text.
- Do not add the `vitest.pool: 'forks'` and `disableTypeChecks: false` settings from ULT-109 to `stryker.config.mjs`.
- Do not change the nightly script's arguments, schedule, time limits, log lines or other Stryker settings; only remove the contract-file exclusion and update the comment next to `MUTATE`.
- Do not change the 2026-12-14 measurements in `docs/nightly-mutation.md`.

**Files:**
- `stryker-contract-ignorer.mjs`: the new Ignore plugin.
- `stryker.config.mjs`: `appendPlugins` and `ignorers`.
- `shared/extension-api.ts`: the `coreTier` pattern and its comment.
- `test/contract-text.test.ts`: fast tests for the readers and the plugin.
- `docs/testing.md`: the `Ignored` rule and the contract-text ignorer.
- `docs/extensions/core-tier.md`: the accepted trailing semicolon.
- In `/repo`: `data/agents/server/workspace/mutation/nightly.sh` and `docs/nightly-mutation.md`: remove the contract-file exclusion and describe the ignorer.

**Related tasks:**
- ULT-109 "Add the mutation flow to the public coding workflow": it also changes `stryker.config.mjs` (`vitest.pool`, `disableTypeChecks`) and `docs/testing.md`. The tasks change different keys and can land in either order.

**Post-landing check:** Run the nightly mutation script once after both repositories have this change. Its log shows that the scope includes `extensions/*/api.ts` and `extensions/*/refs.ts` and that the dry run succeeded. Record the parent diff with the source change and include it in the code review.

### Decisions

1. Approach: a Stryker ignore plugin marks the read lines as `Ignored`; the contract files and the readers stay unchanged except `coreTier`. [user]
   Rejected: readers accept Stryker's generated text, because production readers would carry the shape and the 15 tier mutants would survive in every run.
   Rejected: `// Stryker disable` comments in the contract files, because agents and the Extensions details panel read those files as contract text.
2. Event names: the plugin marks the 30 `defineEvent` name literals too; the core event names in `shared/events.ts` stay mutable. [user]
   Rejected: the event-name reader accepts Stryker's wrapped text, because `lib/api-files.ts` would carry Stryker's shape and the tests use the token object.
3. The nightly script and its doc change in ULT-130, not in a follow-up task. [user]

### Choices I made

- The plugin matches code shape: an exported top-level `tier` declarator whose value is `'core'`, and the first string argument of an exported top-level `defineEvent` call in a file that imports `defineEvent`. The ignorer gets no file name.
- The ignore reasons read `Ultimate reads the core tier line as text` and `Ultimate reads the contract event names as text`.
- `coreTier` accepts an optional trailing semicolon; the lint rule and discovery share the pattern.
- The readers for the summary and the event names stay unchanged, and a regression test proves they read the instrumented text.
- The fast test for the plugin calls `shouldIgnore` with path shapes. `@stryker-mutator/instrumenter` is not a direct dependency, so a fast test cannot run the instrumenter itself.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #222778. Findings verified with Stryker 10.1.1 in the worktree:
- The summary is not lost. Stryker keeps the leading doc comment at the top of its instrumented copy, so `apiSummary` in `lib/api-files.ts` still returns the first sentence. The `onboarding-flow` failure is the missing event names (`board.sent`), not the summary.
- `coreTier` fails in the 15 core `api.ts` files because the instrumented line is `export const tier = stryMutAct_9fa48("8155") ? "" : (stryCov_9fa48("8155"), 'core');`.
- The event names fail in the 11 `refs.ts` files that define events (30 `defineEvent` names) because the name literal gets the same wrapper.
- Stryker reprints every mutated file and adds a semicolon: the tier line becomes `export const tier = 'core';` even when its mutant is not placed. The `coreTier` pattern needs to accept the trailing semicolon in every option.
- The 70 contract files (`extensions/*/api.ts` and `extensions/*/refs.ts`) hold 437 mutants. Only the 15 tier lines and the 30 event names are read as text.
- A Stryker dry run in the worktree over `extensions/messages/api.ts` and `extensions/messages/refs.ts` fails the onboarding-flow test, as the description says.

Refinement in progress, #222778.

Decision (approach): the user chose approach C, a Stryker ignorer plugin. [user]
Rejected: A (readers accept Stryker's generated text, because production readers would carry the shape and the 15 tier mutants survive in every run), and B (`// Stryker disable` comments in 26 contract files, because agents and the Extensions details panel read those files as contract text).
The plugin is one new file next to `stryker.config.mjs`, loaded with `appendPlugins` and `ignorers` (verified in Stryker 10.1.1: the config schema has both keys, and the instrumenter drops ignored mutants before placement). It marks read lines as Ignored with a reason. `coreTier` in `shared/extension-api.ts` must accept the trailing semicolon that Stryker's printer adds (`export const tier = 'core';`).

Refinement in progress, #222778.

Decision (event names): the user chose to ignore the event names in the plugin too. [user]
The plugin marks the first string argument of an exported top-level `defineEvent(...)` call in a file that imports `defineEvent` (the `refs.ts` files). `shared/events.ts` declares `defineEvent` itself, so its core event names stay mutable. `lib/api-files.ts` stays unchanged.
Rejected: the event-name reader accepting Stryker's wrapped text, because `lib/api-files.ts` would carry Stryker's generated shape and the tests use the token object, so a changed name rarely fails a test.

Refinement in progress, #222778. Refinement review findings resolved:
- Ignorer behavior needed a fast test at the plugin boundary. Fixed: criterion 3 calls `shouldIgnore` with path shapes, and criterion 4 keeps the Stryker run as the integration check. `@stryker-mutator/instrumenter` is not a direct dependency, so a fast test cannot run the instrumenter in process.
- Parent diff and completion boundary. Fixed by the user's decision to keep the parent files in ULT-130: the plan records the parent diff with the source change, includes it in the code review, and lists the live nightly run as a post-landing check.
- Doc gap: the core tier guide. Fixed: `docs/extensions/core-tier.md` joins Files and criterion 7.
- Doc gap: the limit of the ignorer. Fixed: criterion 8 requires `docs/testing.md` to state the protected lines, the mutable core events, and that the readers stay free of Stryker's generated code.

Approved by the user on 2026-12-14 in #222778.
Rejected: readers accept Stryker's generated text: production readers would carry the shape and the 15 tier mutants would survive in every run.
Rejected: `// Stryker disable` comments in the contract files: agents and the Extensions details panel read those files as contract text.
Rejected: the event-name reader accepts Stryker's wrapped text: `lib/api-files.ts` would carry Stryker's shape and the tests use the token object.

Refinement review (shown with the approved draft):
- Ignorer behavior needed a fast test at the plugin boundary. Result: fixed in criterion 3, which calls `shouldIgnore` with path shapes; criterion 4 keeps the Stryker run as the integration check. `@stryker-mutator/instrumenter` is not a direct dependency, so a fast test cannot run the instrumenter in process.
- Parent diff and completion boundary. Result: the user decided to keep the parent files in ULT-130. The plan records the parent diff with the source change, includes it in the code review, and lists the live nightly run as a post-landing check.
- Documentation gap: the core tier guide. Result: fixed; `docs/extensions/core-tier.md` is in Files and criterion 7.
- Documentation gap: the limit of the ignorer. Result: fixed; criterion 8 requires `docs/testing.md` to state the protected lines, the mutable core events, and that the readers stay free of Stryker's generated code.

Implementation evidence, branch ultimate/2d418b-226243 (source base 08ca08aaf, root base 6644b6f2).

Drift: added `src/stryker-contract-ignorer.d.mts`, a type declaration for the `.mjs` plugin, so `test/contract-text.test.ts` and `vp check` resolve its import. No other drift from the approved plan.

Criterion 1: `test/contract-text.test.ts` "matches the core tier line with or without the semicolon Stryker adds when it reprints the file". On base 08ca08aaf before the `coreTier` edit: failed at `expect(coreTier.test("export const tier = 'core';\n")).toBe(true)` (got false). After the edit: passed (`pnpm test -- test/contract-text.test.ts`).

Criterion 2: `test/contract-text.test.ts` "reads the summary and event names from a Stryker-instrumented contract copy". Passed on base 08ca08aaf before the change (same base run: 1 passed) and passed after the change. It feeds `apiSummary` and `contractOutline` instrumented text with the opening doc comment above Stryker helper functions and a reprinted `defineEvent` call.

Criterion 3: `test/contract-text.test.ts` "ignores only the exported core tier line and the defineEvent name of an importing file". Calls `shouldIgnore` with path shapes: exported `tier = 'core'` declarator gives the tier reason; `export const tier = 'optional'` gives undefined; exported top-level `defineEvent` first string argument in a file importing `defineEvent` gives the event reason; an unexported `defineEvent` call, a call in a file declaring `defineEvent` itself, and an `actionRef` call give undefined. New interface (plugin file absent on base); passes after the change.

Criterion 4: `pnpm test:mutation --mutate extensions/messages/api.ts,extensions/messages/refs.ts,shared/events.ts --testFiles test/api-files.test.ts --ignoreStatic`. `reports/mutation.json` showed `extensions/messages/api.ts:173` StringLiteral `Ignored` with reason `Ultimate reads the core tier line as text`; `extensions/messages/refs.ts:109` StringLiteral (board.sent) `Ignored` with reason `Ultimate reads the contract event names as text`; `shared/events.ts` had 17 mutants and 0 Ignored; no other mutant in the report had either reason.

Criterion 5: temporary `stryker.dryrun.config.mjs` with `{ ...base, vitest: { ...base.vitest, pool: 'forks' } }`; `./node_modules/.bin/stryker run stryker.dryrun.config.mjs --mutate 'extensions/**/*.ts,!**/test/**,!**/e2e/**,!**/*.d.ts' --testFiles test/extension-enablement.test.ts,test/lint-api.test.ts,extensions/onboarding/test/onboarding-flow.test.ts --dryRunOnly --dryRunTimeoutMinutes 30`. Output: `Instrumented 262 source file(s) with 37741 mutant(s)`, `Initial test run succeeded. Ran 24 tests in 28 seconds`, `The dry-run has been completed successfully.` Included the two extension-enablement, two lint-api and one onboarding-flow tests that failed before. Temporary config removed.

Criterion 6: read `data/agents/server/workspace/mutation/nightly.sh` line 31: `MUTATE` has no `!extensions/*/api.ts` and no `!extensions/*/refs.ts`; `bash -n` passes. Read `docs/nightly-mutation.md` "Settings that differ from a branch run": it says "The script changes three things", the exclusion row is gone, and the paragraph names the contract-text ignore plugin (`stryker-contract-ignorer.mjs`) and the included contract files.

Criterion 7: read `src/docs/extensions/core-tier.md`: states the `export const tier = 'core'` line may end with a semicolon (`export const tier = 'core';`), which Stryker's printer adds when it reprints a mutated `api.ts`.

Criterion 8: read `src/docs/testing.md`: the mutation check section (lines 131-135) states the contract-text ignore plugin marks the tier lines of `extensions/*/api.ts` and event names of `extensions/*/refs.ts` as Ignored, leaves core event names in `shared/events.ts` mutable, and keeps the readers free of Stryker's `stryMutAct`/`stryCov` code. The `Ignored` row names `stryker-contract-ignorer.mjs`.

Criterion 9: pending code review.

Checks:
- `pnpm test -- test/contract-text.test.ts test/api-files.test.ts test/lint-api.test.ts test/extension-enablement.test.ts`: 4 files, 26 tests passed.
- `pnpm exec vp lint shared/extension-api.ts stryker-contract-ignorer.mjs stryker.config.mjs test/contract-text.test.ts`: 0 warnings, 0 errors.
- `pnpm exec vp check --no-fmt shared/extension-api.ts test/contract-text.test.ts stryker-contract-ignorer.d.mts`: no warnings, lint or type errors.
- `node scripts/deps.ts`: 59 extensions, 125 edges, no cycles, core tier depends only on itself.
- Branch mutation run: `pnpm test:mutation --mutate shared/extension-api.ts:52-56 --testFiles test/contract-text.test.ts --ignoreStatic`: all 3 Regex mutants on line 56 `Ignored` (static); the covering test is `test/contract-text.test.ts` "matches the core tier line with or without the semicolon Stryker adds when it reprints the file". The new `.mjs` plugin is tooling outside the repository mutation scope (the mutation command and nightly `MUTATE` select `.ts` files only).

Review, #227150, range 6644b6f2..ffc182fe (src 08ca08aaf..013138bca): NEEDS CHANGES
- [P2] Plugin mutation results omitted, src/stryker-contract-ignorer.mjs:62: fixed in a783565e2. The plugin now matches only named `export const` declarations, and the test covers the boundary shapes. Final mutation run `pnpm test:mutation --mutate stryker-contract-ignorer.mjs:1-64,shared/extension-api.ts:52-56 --testFiles test/contract-text.test.ts --ignoreStatic --force`: `stryker-contract-ignorer.mjs` 84 Killed, 8 Ignored static, 0 Survived, 0 NoCoverage. Ignored static cover: reason strings on lines 6-7 asserted by the criterion 3 test; line 38 arrow function by its event-import cases; plugin registration lines 58-62 by "registers the contract-text ignore plugin with Stryker". `shared/extension-api.ts`: 3 Regex mutants on line 56 Ignored static, covered by "matches the core tier line with or without the semicolon Stryker adds when it reprints the file".
- [P2] Criterion 3 had no recorded assertion failure, src/test/contract-text.test.ts:37: fixed in a783565e2 evidence. With a callable `shouldIgnore` stub that returned `undefined` (temporary tree state), `pnpm test -- test/contract-text.test.ts -t "ignores only the exported"` failed at line 44: expected `Ultimate reads the core tier line as text`, got `undefined`. The restored plugin passes the test.
- [P2] coreTier test missed two line-anchor static mutants, src/test/contract-text.test.ts:9-12: fixed in a783565e2. Added `// export const tier = 'core'` and `export const tier = 'core' // trailing` negatives. On the base pattern `/^export const tier = 'core'$/m` the same test failed only at the semicolon assertion (line 15); the two negatives passed before it. Final pattern passes all five assertions.
- [P2] Unapproved declaration file, src/stryker-contract-ignorer.d.mts:1: fixed in a783565e2 by deleting it. The test imports the plain ESM plugin with `// @ts-expect-error`; `vp check --no-fmt` passes.
Decisions: none

Review follow-up evidence on src tip a783565e2 (parent 87db92de):
- Criterion 1: test "matches the core tier line with or without the semicolon Stryker adds when it reprints the file" passes both positive lines and rejects optional, commented and trailing-text lines. Base pattern run recorded above.
- Criterion 2: unchanged regression test passed on base 08ca08aaf and on a783565e2.
- Criterion 3: test "ignores only the exported core tier line and the defineEvent name of an importing file" has the recorded callable-stub failure and the pass on a783565e2.
- Criterion 4: `pnpm test:mutation --mutate extensions/messages/api.ts,extensions/messages/refs.ts,shared/events.ts --testFiles test/api-files.test.ts --ignoreStatic --force`: messages/api.ts:173 StringLiteral Ignored `Ultimate reads the core tier line as text`; messages/refs.ts:109 StringLiteral Ignored `Ultimate reads the contract event names as text`; shared/events.ts 17 mutants, 0 Ignored; only those two mutants in the report have either reason.
- Criterion 5: temporary forks-pool config dry run over `extensions/**/*.ts,!**/test/**,!**/e2e/**,!**/*.d.ts` with the three tests: `Initial test run succeeded. Ran 24 tests in 1 minute and 27 seconds`; `The dry-run has been completed successfully.` Temporary config removed.
- Checks on a783565e2: `pnpm test -- test/contract-text.test.ts test/api-files.test.ts test/lint-api.test.ts test/extension-enablement.test.ts`: 4 files, 27 tests passed. `pnpm exec vp lint shared/extension-api.ts stryker-contract-ignorer.mjs stryker.config.mjs test/contract-text.test.ts`: 0 warnings, 0 errors. `pnpm exec vp check --no-fmt shared/extension-api.ts test/contract-text.test.ts`: no warnings, lint or type errors.
- Criterion 9: follow-up review of a783565e2 pending.

Review follow-up, #227150, range 013138bca..a783565e2 (parent ffc182fe..87db92de): APPROVED. Whole approved ranges: src 08ca08aaf..a783565e2, parent 6644b6f2..87db92de.
- [P2] Plugin mutation results omitted, src/stryker-contract-ignorer.mjs:62: fixed in a783565e2; the final report has 84 Killed, 8 Ignored static, 0 Survived, 0 NoCoverage and the commit names the covering test for each ignored static mutant.
- [P2] Criterion 3 had no recorded assertion failure, src/test/contract-text.test.ts:37: fixed; the callable shouldIgnore stub run failed at line 44 and the restored plugin passes.
- [P2] coreTier test missed the two line-anchor static mutants, src/test/contract-text.test.ts:9-12: fixed; commented-line and trailing-text negatives added, passed on base and final pattern; final pattern passes all five assertions.
- [P2] Unapproved declaration file, src/stryker-contract-ignorer.d.mts:1: fixed by deletion; ts-expect-error import type-checks.
Decisions: none
Criterion 9: met by this recorded review. The live nightly run remains a post-landing check as the task says.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-14T21:05:59Z

---

Landing audit #227977 checked 87db92d: passed.
- Criterion 1: met. test/contract-text.test.ts at tip a783565e2 asserts coreTier matches `export const tier = 'core';` and `export const tier = 'core'` and rejects `export const tier = 'optional'`; commit 013138bca records the failure of the semicolon assertion on base 08ca08aaf and the pass after the change, and a783565e2 records the expanded negative cases.
- Criterion 2: met. The test "reads the summary and event names from a Stryker-instrumented contract copy" in test/contract-text.test.ts feeds a doc comment above Stryker helper functions and a reprinted defineEvent call, and asserts `apiSummary` returns the first sentence and `contractOutline` returns the summary and `board.sent`. Commit 013138bca records it passing on base 08ca08aaf and after the change.
- Criterion 3: met. The test "ignores only the exported core tier line and the defineEvent name of an importing file" calls `shouldIgnore` with the tier declarator, another tier value, the unexported call, the file that declares `defineEvent` itself and an `actionRef` call, and with `let`, unexported, non-top-level, member-callee and default-import shapes. Commits 013138bca and a783565e2 record the pass, and a783565e2 records the failing run with a stub that returned undefined.
- Criterion 4: met. Commits 013138bca and a783565e2 record `pnpm test:mutation --mutate extensions/messages/api.ts,extensions/messages/refs.ts,shared/events.ts --testFiles test/api-files.test.ts --ignoreStatic`: messages/api.ts:173 StringLiteral Ignored with `Ultimate reads the core tier line as text`, messages/refs.ts:109 StringLiteral (board.sent) Ignored with `Ultimate reads the contract event names as text`, no other mutant with either reason, and shared/events.ts with 0 Ignored.
- Criterion 5: met. Commits 013138bca and a783565e2 record the dry run with a temporary forks-pool config over `extensions/**/*.ts,!**/test/**,!**/e2e/**,!**/*.d.ts` and the three test files: "Initial test run succeeded. Ran 24 tests", then "The dry-run has been completed successfully." The temporary config was removed.
- Criterion 6: met. The diff from 6644b6f2 to tip 87db92de removes `!extensions/*/api.ts` and `!extensions/*/refs.ts` from the MUTATE default in data/agents/server/workspace/mutation/nightly.sh and removes the exclusion row from docs/nightly-mutation.md; the new paragraph names `stryker-contract-ignorer.mjs`.
- Criterion 7: met. The diff of docs/extensions/core-tier.md at the tip states `export const tier = 'core'` may end with a semicolon (`export const tier = 'core';`), which Stryker's printer adds when it reprints a mutated api.ts.
- Criterion 8: met. The diff of docs/testing.md at the tip adds the paragraph on `stryker-contract-ignorer.mjs` that names the tier lines of `extensions/*/api.ts`, the event names of `extensions/*/refs.ts`, the mutable core event names in `shared/events.ts`, and the readers free of `stryMutAct`/`stryCov`; the `Ignored` row names the plugin.
- Criterion 9: met. Review #227150 covers 6644b6f2..87db92de (src 08ca08aaf..a783565e2), which ends at the submitted tip, and its follow-up covers 013138bca..a783565e2. All four P2 findings say `fixed in a783565e2`, the commit the tip records as the src pointer.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 2e74763037ae829e6993d2e767ecf46f0b3b5d79 on main (#30170), 4 commits.

ULT-130 adds the Stryker ignore plugin `stryker-contract-ignorer.mjs` and loads it from `stryker.config.mjs`. The plugin marks the exported core tier declarator and the first string argument of an exported top-level `defineEvent` call in an importing file as `Ignored` with the two contract-text reasons, so the readers in `shared/extension-api.ts` and `lib/api-files.ts` need no Stryker shape except `coreTier` accepting a trailing semicolon. The fast tests in `test/contract-text.test.ts` prove the readers, the two semicolon forms and the plugin boundary shapes, and the Stryker runs in the branch show the two ignore reasons on exactly the tier and `board.sent` mutants, with the core events in `shared/events.ts` still mutable and the dry run over `extensions/**/*.ts` succeeding for 24 tests. The nightly script and both documents now include the contract files and name the ignorer, and the recorded review covers the submitted tip with all P2 findings fixed in `a783565e2`. The live nightly mutation run stays a post-landing check; nothing is landed or pushed yet.
<!-- SECTION:FINAL_SUMMARY:END -->

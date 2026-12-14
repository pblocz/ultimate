---
id: ULT-130
title: >-
  Keep the core tier and the contract summary readable when Stryker mutates an
  api.ts or refs.ts
status: To refine
assignee: []
created_date: '2026-12-14T19:23:34Z'
updated_date: '2026-12-14T20:13:09Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->

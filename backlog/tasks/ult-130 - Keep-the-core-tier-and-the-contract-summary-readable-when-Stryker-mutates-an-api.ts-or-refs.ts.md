---
id: ULT-130
title: >-
  Keep the core tier and the contract summary readable when Stryker mutates an
  api.ts or refs.ts
status: To refine
assignee: []
created_date: '2026-12-14T19:23:34Z'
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

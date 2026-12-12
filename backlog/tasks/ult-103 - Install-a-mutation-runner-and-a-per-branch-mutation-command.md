---
id: ULT-103
title: Install a mutation runner and a per-branch mutation command
status: To refine
assignee: []
created_date: '2026-12-12T19:38:33Z'
labels: []
milestone: m-4
dependencies: []
type: task
ordinal: 129000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The workflow skills now require a mutation check on the source files a branch changes, and the repository has no such command. `src/docs/testing.md` says to record the failing and passing runs until the repository provides one, so every branch today records `Mutation: not run, no repository command`.

Install StrykerJS and give it a per-branch entry point:
- `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` at 10.1.1 in `devDependencies`, with the lock file updated in the same commit. The user approved this lock-file exception on 2026-12-12 (card 1887, answer 2).
- `stryker.config.mjs` with the vitest runner, `related: false`, incremental results, and clear-text and json reporters.
- A `test:mutation` script that takes `--mutate` sources and `--testFiles` tests, because the Vitest config includes the whole fast suite and would otherwise run every fast test per mutant.
- `.gitignore` entries for the sandbox, the reports and the log.
- The sentence in `src/docs/testing.md` that waits for the command becomes the command.

The run must be proved before a branch relies on it: one module whose tests import it directly, and one test that reaches its code through the extension harness, to show the sandbox loads the mutant rather than the real file.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

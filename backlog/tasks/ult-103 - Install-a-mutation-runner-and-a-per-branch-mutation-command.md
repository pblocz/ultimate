---
id: ULT-103
title: Install a mutation runner and a per-branch mutation command
status: Done
assignee: []
created_date: '2026-12-12T19:38:33Z'
updated_date: '2026-12-12T19:45:47Z'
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
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-12. Work started without a refinement pass, on the user's direct instruction in conversation #147986 ("let's do the install of the tools"). The user approved the lock-file exception in the same turn (card 1887, answer 2) and asked for the branch worktree, the changes and the landing to be done in that conversation.

Branch mutation-runner-147986 from 05a570cd4, worktree at projects/workspace-c52ddf65/worktrees/147986, landed into ulti-agent_main as 81a2c193c. The /repo pointer records it as dc5c601.

Two config entries are forced by this environment and are explained in the file: `plugins` names the runner because pnpm keeps packages apart; `ignorePatterns` excludes `tsconfig*.json` because TypeScript 7 no longer exposes `ts.parseConfigFileTextToJson`, which Stryker's tsconfig preprocessor calls.

The main checkout's node_modules predates the change: pnpm refused to purge it without a TTY, so `pnpm test:mutation` works in a fresh worktree, not in /repo/src until someone runs a full `pnpm install` there.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
StrykerJS 10.1.1 is installed with a per-branch command: `pnpm test:mutation --mutate <changed sources> --testFiles <their tests>`. `stryker.config.mjs` sets the vitest runner, `related: false` (many tests reach the code through fixtures and the extension harness), an explicit test list (the Vitest config otherwise includes the whole fast suite), incremental results, and clear-text and json reports. `docs/testing.md` names the command in place of the sentence that waited for one.

Everything is proved by runs in the branch worktree. `lib/source-frames.ts` with its own test: 60 mutants, 45 killed, 15 survived, 0 no coverage, 0 errors, 5 seconds. `extensions/supercoordinator/server.ts` with its extension-harness test: 39 mutants, 17 killed, 21 survived, 1 no coverage, 2 minutes; the kills show the sandbox loads the mutant through a harness test. `pnpm check` passes, and the harness test passes on its own.

Two config entries are forced by this environment: `plugins` names the runner because pnpm keeps packages apart, and `ignorePatterns` excludes `tsconfig*.json` because TypeScript 7 no longer exposes `ts.parseConfigFileTextToJson`, which Stryker's tsconfig preprocessor calls.

Scope: the five changed files all serve the task, and the lock file changed with the manifest under the user's exception of 2026-12-12. The full fast suite was not run in the branch; the user landed the change directly, so no lander ran it. The main checkout's node_modules predates the change and needs a full `pnpm install` before the command works there.
<!-- SECTION:FINAL_SUMMARY:END -->

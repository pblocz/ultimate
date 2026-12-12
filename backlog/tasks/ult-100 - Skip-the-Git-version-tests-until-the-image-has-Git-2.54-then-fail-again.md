---
id: ULT-100
title: Skip the Git-version tests until the image has Git 2.54, then fail again
status: Done
assignee: []
created_date: '2026-12-12T13:59:53Z'
updated_date: '2026-12-12T14:16:16Z'
labels:
  - project-git
  - tests
milestone: m-1
dependencies: []
type: chore
ordinal: 126000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The tests that fail only because the image's Git is older than 2.54 must stop failing now, and must not stay optional once the image carries the newer Git.

Measured on 12 December, Git 2.39.5, files that fail only for the version:

- `extensions/project-git/test/e2e/commit-events.test.ts`: 12 failed of 15, in 2.9 s.
- `extensions/project-git/test/e2e/commit-trailer.test.ts`: 3 failed of 3, in the same run.

Together, 15 failed of 18. They fail because the hooks never run, not because the code is wrong.

The guard must read the Git version that is installed: below 2.54 the tests skip and say why, and at 2.54 or newer they run and fail like any other test. A guard that keeps skipping after the image is fixed hides a regression, which is the failure the user named.

So this task and ULT-99 ("Install Git 2.54 or newer in the base Docker image") are two ends of one change: this one makes the failures leave the suite now, and ULT-99 makes the guard turn back into a normal test.

The user's words: "let's look at making the tests that fail right now due to the version optional right now" and "once we do that check that doesn't change, the test should be re-enabled as failing rather than optional".
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A helper in `test/helpers.ts` reports whether the installed Git supports config-based hooks, by reading `git --version` and comparing it with 2.54.
- [x] #2 `extensions/project-git/test/e2e/commit-events.test.ts` and `extensions/project-git/test/e2e/commit-trailer.test.ts` skip when the helper reports an older Git, and the reason names the requirement: commit attribution needs Git 2.54 or newer.
- [x] #3 On Git 2.54 or newer the same two files run every test, with no unconditional skip left in either file, so the guard turns back into a normal failing test.
- [x] #4 `pnpm check` passes, and running the two files on this image (Git 2.39.5) reports 18 skipped and 0 failed.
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
1. Add `gitSupportsConfigHooks()` to `test/helpers.ts`: run `git --version`, parse `major.minor`, and return whether it is 2.54 or newer. Port the parsing from upstream's `cli/ultimate.mjs` `parseGitVersion`, which already parses `git version 2.39.5 (Apple Git-154)`.
2. In each of the two e2e files, read the helper once at file scope with top-level `await` and add `it.skipIf(!supports)` (and `describe.skipIf` where a whole block depends on it), with a comment naming ULT-99 and the Git 2.54 requirement.
3. Verify on this image: the two files report skipped, not failed.
4. Verify the strict path: run the same two files against Git 2.56.1 from a temporary prefix (`PATH=/tmp/gits/bin:$PATH`) and confirm they run and pass.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Moved to "To implement" on 12 December on the user's instruction: "the git version test skip is very self-contained, so move it to ready to implement".

Current evidence, Git 2.39.5, `CI=true pnpm test:e2e extensions/project-git/test/e2e/commit-events.test.ts extensions/project-git/test/e2e/commit-trailer.test.ts`:
- `commit-events.test.ts`: 12 failed of 15.
- `commit-trailer.test.ts`: 3 failed of 3.
- 15 failed of 18, duration 2.9 s.

There is no `skipIf` or `.skip(` in the suite today, so this is the first conditional skip. `AGENTS.md` says to fix or delete a flaky test rather than skip it, so the skip must name the missing capability and must not be able to hide a failure once the version is new enough. The `CI=true` is needed in this checkout only because its `node_modules` is stale against the lockfile.

Placed in m-1 "Decoupling coding and Git workflows". The version test turns strict again after ULT-99 lands.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as b97f647b43786d72e6020616f3aff0fce68a403e on ulti-agent-main (#24069), 2 commits.

The commit adds `gitSupportsConfigHooks()` to `test/helpers.ts`: it reads `git --version` and reports whether Git is 2.54 or newer. Both project-git hook e2e files read it once at file scope and guard every test with `it.skipIf`, so on this image's Git 2.39.5 all 18 tests skip and none fail. No unconditional skip is left, so on Git 2.54 or newer the same 18 tests run as normal tests. The commit message reports 18 skipped and 0 failed on Git 2.39.5, 18 of 18 passing with Git 2.56.1 on `PATH`, and `pnpm check` passing; the audit did not rerun these checks. The project-git README now states that the two files skip on an older Git. The limit that remains: the strict path stays true only because ULT-99 installs Git 2.54 or newer in the image, and the skip lives in a code comment, not in the skip output.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-100
title: Skip the Git-version tests until the image has Git 2.54, then fail again
status: To refine
assignee: []
created_date: '2026-12-12T13:59:53Z'
labels:
  - project-git
  - tests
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

---
id: ULT-99
title: Install Git 2.54 or newer in the base Docker image
status: To refine
assignee: []
created_date: '2026-12-12T13:59:47Z'
updated_date: '2026-12-12T14:16:49Z'
labels:
  - container
  - project-git
milestone: m-1
dependencies: []
type: chore
ordinal: 125000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user wants the newer Git in the base Docker image, built once, so a restart or a container recreate does not lose it.

The image is Debian 12 and ships `git 1:2.39.5` with glibc 2.36. Git 2.54 added config-based hooks (`hook.<name>.event` and `hook.<name>.command`), and this fork's `extensions/project-git/bash.ts` builds commit attribution on them, so the image cannot attribute a commit to a conversation today.

No distribution package works on this image, measured on 12 December:

| Source | Version | Why it does not work |
|---|---|---|
| bookworm-backports | none | no git package |
| trixie | 2.47.3 | too old |
| trixie-backports, Ubuntu 26.04 | 2.53.0 | too old, and built for a newer glibc |
| sid | 2.55.0 | the binary needs `GLIBC_2.38`; the image has 2.36 |
| Homebrew `x86_64_linux` bottle | 2.56.1 | needs `GLIBC_2.38` |

So the image must either build Git inside a build stage from the signed source tarball (`https://mirrors.edge.kernel.org/pub/software/scm/git/git-2.56.1.tar.gz` and its `.tar.sign`), or copy a static build in. The build belongs in a builder stage, not in the runtime image, so the compiler and the headers stay out.

Related: the same requirement makes 15 of 18 tests in `extensions/project-git/test/e2e/commit-events.test.ts` and `commit-trailer.test.ts` fail on the current image.

The user's words: "add that version of Git to the base Docker image so that way it is built only once and then even on restart we won't lose anything".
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
Placed in m-1 "Decoupling coding and Git workflows" on 12 December, by the user's instruction.

The startup-script route for the same work was removed: `/shared/startup/80-install-git.sh` never ran to completion and is deleted, so the image is the only place that installs Git.

Measured on 12 December after ULT-100 landed: with Git 2.56.1 first on PATH (`PATH=/tmp/gits/bin:$PATH`, the static build tested earlier), `commit-events.test.ts` and `commit-trailer.test.ts` pass 18 of 18 in 2.86 s. On the image's 2.39.5 the same files skip 18 of 18. So the newer Git fixes the feature itself, not only the tests: the trailer and the `coding-tools.committed` event start working once the image carries it.
<!-- SECTION:NOTES:END -->

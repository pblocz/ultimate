---
id: ULT-98
title: Add a flag that disables the git commit trailers
status: To refine
assignee: []
created_date: '2026-12-12T13:53:01Z'
labels:
  - project-git
dependencies: []
type: feature
ordinal: 124000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asked for a flag that turns off the `Ultimate-Conversation` commit trailer.

Today there is no such setting. The trailer is added by config-based Git hooks that the project-git extension installs for every bash call (`extensions/project-git/bash.ts`). The only way to stop it is `extensions.disable: ["project-git"]`, which also removes the Git state chip and the Git panel, because one extension provides all three. Upstream keeps the same mechanism inside `coding-tools`, which is a core-tier extension, so it cannot be disabled at all.

The user's words: "add a task to create a flag that disabled the trailers, the git commit trailers".
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

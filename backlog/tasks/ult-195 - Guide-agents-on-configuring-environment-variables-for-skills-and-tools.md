---
id: ULT-195
title: Guide agents on configuring environment variables for skills and tools
status: To refine
assignee: []
created_date: '2026-12-23T17:50:12Z'
labels:
  - docs
  - tools
milestone: m-4
dependencies: []
type: feature
ordinal: 235000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I mean we already have guidance about other features of Ultimate, so I would think that we would need some kind of guidance, even if it's in one of the skills, about how to manage environment variables. So for example, I have one agent that wants to add a variable to work with a skill, it needs to know that this feature exists and where to add it."

Ultimate now loads env files into the server process environment at startup and reloads them live (ULT-191.1 and ULT-191.2). The behavior is documented in `docs/settings.md`, `docs/running.md` and `docs/architecture/core-and-extensions.md`, but no prompt section, `AGENTS.md` file or skill tells an agent that the feature exists or where to put a variable.

A direct attempt earlier added a skill and README edit without a task; both that commit and its revert were removed from the history. This task is the place to decide the guidance and its placement in refinement.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

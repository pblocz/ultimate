---
id: ULT-195
title: Guide agents on configuring environment variables for skills and tools
status: To refine
assignee: []
created_date: '2026-12-23T17:50:12Z'
updated_date: '2026-12-23T18:27:14Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #361012: The user chose the placement: a short always-on paragraph in the core `prompt` extension's `environment` section (`extensions/prompt/server.ts`), with the installed `docs/settings.md#environment-files` as the full reference. The user asked for an Opus 5.5 review first; it recommended this placement over a skill in `self` (optional, so disabling `self` would remove the guidance while env files still load; an agent that does not know the feature exists will not open a skill), a pointer plus a skill, an existing skill, a new guidance-only extension, the `secrets` section, docs only, or the repository `AGENTS.md`. The paragraph has fixed text and computed paths so the prompt stays cached.

Refinement in progress, #361012: Correction from the user on the prompt text. The draft paragraph had too much detail because the text loads in every prompt: drop live reload and restart behavior, the skill/extension reading rule, and other details that the installed `docs/settings.md#environment-files` already holds. The paragraph should stay minimal: say that the environment files exist, give the path caveats (trusted project file, project root `.env` not read, PATH keys), add a short note about Secrets, and point to the documentation for the rest.

Refinement in progress, #361012: The user corrected the prompt text again: remove the "A project root `.env` is not read." sentence completely; the paragraph already names the files to use. Final prompt text has five sentences: the two env files with the trust condition, the Secrets panel `${SECRET_NAME}` reference, the blocked direct `PATH` with `PATH_PREPEND` and `PATH_APPEND`, and the installed `docs/settings.md#environment-files` link.
<!-- SECTION:NOTES:END -->

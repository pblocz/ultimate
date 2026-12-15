---
id: ULT-137
title: >-
  State the rule that skills and agent text is generic and the project holds the
  specifics
status: To refine
assignee: []
created_date: '2026-12-15T21:40:44Z'
updated_date: '2026-12-15T21:47:22Z'
labels:
  - docs
  - skills
  - agents
dependencies: []
priority: medium
type: docs
ordinal: 170000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#248184): "when we are defining tasks, extensions, etc., the idea is that let's say that you create a skill or an agent. The idea is that the agent or the skill should use language like 'follow the project guidance' ... so they are generic and then you create a specific guidance either in your own overlay or in the agents.md of the project that you are using."

This is not documented anywhere today. It exists only as an approved decision for five workflow files in ULT-109 ("Add the mutation flow to the public coding workflow", decision 2).

The user's words (message 2476): "what we should do is create a task right now in the backlog and refine it here. For adding this guidance that we are just discussing and as part of the refinement we should probably add it to the right extension skill, the src agents.md and also as part of the docs on the SRC repo that names the design as it's a design principle. I think those three places are where it should go."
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
Refinement in progress, #248184. The user decided to record one rule for the text that built-in skills, agents and prompts use: the text states the rule in generic terms and points to the project guidance, and the specifics live in the project's `AGENTS.md` or in a user overlay. The user named three places for the guidance: the skill of the extension that owns the authoring work, `AGENTS.md` of the source repository, and the source repository's design documentation as a design principle (#2476). This task exists because the rule is written today only as decision 2 of ULT-109, for five workflow files.

Refinement in progress, #248184. The user answered card 2482: the rule covers model-facing text only, that is skills, agent definitions and the prompt sections of extensions. `README.md` files and `docs/` describe an extension to a person, so the rule does not apply to them.

Refinement in progress, #248184. Draft fix: the design principle goes in `docs/architecture/core-and-extensions.md` as the section "Text that works in any project", after "Where helpers belong". `AGENTS.md` gets one bullet in "Conventions". The `write-extension` skill of the `self` extension gets one bullet in "Rules that bite". Text that describes Ultimate's own files keeps those names, because they are the same in every installation. Related task: ULT-109 owns the five workflow files that name this repository's commands today, and criterion 12 of ULT-109 adds `docs/workflow.md` for users.
<!-- SECTION:NOTES:END -->

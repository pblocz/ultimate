---
id: decision-2
title: Skills stay static, and another workflow copies the skill
date: '2026-12-08T22:37:00Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
The decision "Workflow values are settings with defaults" makes workflow values configurable. Skills such as `refine-task` and `ledger` still name the default statuses. A skill is a static `SKILL.md` file, and no mechanism puts setting values into a skill.

In the ULT-34.7 refinement the user said: "Unless there is a way to have dynamic skills that get injected into the session using dynamic values, I do not want to have the skill overcomplicating the process. If there is a different set of steps, what we probably should is update the readme to make sure that it's very clear that you need to create your own version of the skill with the right states." (#62703, message 1145; ULT-34.7 decision 27.)
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
A skill does not read setting values. It names the default values.

A project with other values makes its own copy of the skill with its values. The README of the extension states this clearly.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
- Skills stay simple and the same for every project.
- A project copy of a skill does not get later changes to the extension skill. The project must update its copy.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
- Skills that tell the agent to read the configured values from an action: one source for every part, but more steps in each skill.
<!-- SECTION:ALTERNATIVES:END -->


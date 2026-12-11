---
id: decision-1
title: Workflow values are settings with defaults
date: '2026-12-08T22:36:55Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
The Backlog extension hardcoded its workflow statuses (`To refine`, `To implement`, `In progress`) in `extensions/backlog/server.ts` (ULT-34.5). A project with another workflow could not use the extension.

In the ULT-34.7 refinement the user said: "A design decision here, not hardcode backlog values, it should be a default value of our workflow with settings, as the workflow might be different in different systems." (#62703, message 1075.) ULT-34.7 decision 8 added `backlog.workflow`.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
An extension that implements a workflow reads its workflow values, such as status names, from settings. The current values are the defaults.

Every part that uses a value reads the same setting: the server code, the browser through an action, and the tool help text.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
- Without the setting, the behavior stays the same.
- The browser cannot read settings files, so an action must return the values.
- Skills do not read the setting. See the decision "Skills stay static".
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
- Hardcoded constants: a project with another workflow must change the code.
- A setting for one part only: two sources for one workflow, which can disagree on one ledger (ULT-34.7, message 1077).
<!-- SECTION:ALTERNATIVES:END -->


---
id: ULT-191
title: Environment variables for tool commands
status: To refine
assignee: []
created_date: '2026-12-23T02:59:40Z'
labels:
  - tools
milestone: m-4
dependencies: []
type: feature
ordinal: 228000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A proposal in the parent repository at `data/agents/assist/workspace/docs/env-variables-for-tools.md` (the assist agent workspace's `/workspace/docs/env-variables-for-tools.md`).

Skills and tools hard-code absolute paths and values, such as the Obsidian skill naming `/root/.nanobot/workspace/knowledge-vault`. Ultimate's bash and process tools run each command with the server process environment, and there is no place to define a value once for every command.

The proposal describes an environment layer that loads `~/.ultimate/env` and `<project>/.ultimate/env`, adds `PATH_PREPEND` and `PATH_APPEND`, resolves `${SECRET_NAME}` from the Secrets panel, and uses the project trust decision for scope. It also describes a local workspace-extension stopgap.

The user's words: "Create a task to refine the approach. It should be considered an idea for now".
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

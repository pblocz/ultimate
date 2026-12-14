---
id: ULT-124
title: Let @ultimate inherit every tool and deny only the workflow tools
status: To refine
assignee: []
created_date: '2026-12-14T12:30:34Z'
labels: []
milestone: m-4
dependencies: []
ordinal: 156000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user: remove the `tools` list from the shipped `@ultimate` definition and add `denyTools` for `workspace`, `conclude` and `subagent`, "the things that might conflict with the workflow".

The problem: `@ultimate` (`extensions/supercoordinator/agents/ultimate.md`) has an allow list of tools, so it does not get a tool that a new extension adds. That is how it missed the `backlog` tool. A definition with no `tools` list already inherits every tool, and `denyTools` already removes tools (`lib/agents.ts`). Claude Code and GitHub Copilot use the same model: no list inherits every tool, and a deny list removes tools.

With this change, `@ultimate` also gets `process`, `backlog`, `ddgs_search`, `ddgs_extract` and every tool that a future extension adds.

This task replaces ULT-17, "Let an agent be open or closed to extension tools", and ULT-122, "Add an open or closed switch to the Agents panel". The user chose this approach in #207312.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

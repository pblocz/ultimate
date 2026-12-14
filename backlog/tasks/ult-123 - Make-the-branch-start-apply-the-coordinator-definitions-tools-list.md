---
id: ULT-123
title: Make the branch start apply the coordinator definition's tools list
status: To refine
assignee: []
created_date: '2026-12-14T02:00:05Z'
labels: []
milestone: m-4
dependencies: []
priority: medium
ordinal: 155000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Make the branch start apply the coordinator definition's `tools` list. Today `configureCoordinator` in `extensions/coding-workflow/branch.ts` passes the instructions and the model-tool filter but not the tool list, so a branch keeps the tools of the conversation it forked from. No shipped coordinator sets a list today, so nobody sees the bug."

Findings from the ULT-17 refinement, checked at 57b991268:
- `coordinatorOf` resolves the coordinator definition through `definitionAgent` and returns `change.tools` beside the instructions and `modelTools`; `configureCoordinator` passes only the last two to `configure`.
- A fork copies the source conversation's stored agent, so the branch keeps that tool set. A definition with no `tools` list resolves to the parent's tools, which is the same set, so both paths agree and the gap stays hidden.
- `coordinatorOf` builds on the source conversation's resolved agent, which its own definition or model-tool filter has already narrowed. The branch should select from everything it can enable, so the source's filter cannot hide a tool the coordinator names.
- The branch adds `conclude`, `agent_message`, `note` and `workspace` to its model-tool filter and keeps them even where the coordinator definition denies them. That rule stays as it is.
- The fast test `it.concurrent.each(['denyTools: [agent_message, note, workspace]', 'tools: [read]'])` in `test/ultimate.test.ts` asserts only that the workflow tools are offered. It never checks that a listed tool is offered or that an unlisted ordinary tool is not, and its coordinator file carries no `description`, which discovery can reject.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

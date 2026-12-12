---
id: ULT-95.4
title: Make automations a generic trigger and action extension
status: To refine
assignee: []
created_date: '2026-12-12T01:44:06Z'
labels: []
milestone: m-1
dependencies: []
parent_task_id: ULT-95
type: feature
ordinal: 115000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Keep automations generic and simple: a durable trigger, an optional condition, then a durable action. Supply Schedule and Event triggers initially. Support actions that send a prompt to an existing conversation, start a new conversation, or run a supplied script. Let other extensions provide extra triggers and actions through extension points. Keep feature-specific behavior out of the base automation extension. Remove the built-in watcher-agent workflow and other feature-specific behavior from the base extension; extensions can supply that behavior if needed.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

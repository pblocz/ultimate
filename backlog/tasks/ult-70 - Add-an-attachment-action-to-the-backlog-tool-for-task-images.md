---
id: ULT-70
title: Add an attachment action to the backlog tool for task images
status: To refine
assignee: []
created_date: '2026-12-08T21:32:05Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 85000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the ULT-34.7 refinement (#62703, message 1163). The user's words: "For now, what I would do is allow copy to the assets folder and then create a follow-up task to create the proper attachment action. Because attachment action is more complicated, you need to create, delete, rename, etc. Or we need to make decisions on how we want to allow those operations, so I will leave that for a follow-up task."

Context from ULT-34.7: task note images live in `backlog/assets/<task id>/` in the ledger, linked relatively (decision 29). Until this task lands, a branch copies the image there and commits it by name, as an exception in `/workspace/AGENTS.md` (decisions 30 and 31). The `backlog` tool commits only task files today.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

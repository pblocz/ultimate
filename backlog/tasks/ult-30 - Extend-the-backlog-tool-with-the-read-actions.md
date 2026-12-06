---
id: ULT-30
title: Extend the backlog tool with the read actions
status: To refine
assignee: []
created_date: '2026-12-06T13:11:25Z'
updated_date: '2026-12-06T16:29:34Z'
labels:
  - backlog
  - agents
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 30000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "extend the tool to do read also. we can keep both paths, action and tool". Today the backlog tool takes only create, edit and close (WRITE_ACTIONS in extensions/backlog/server.ts). Reads go through the extension actions board, task and location, called in codemode. In the stored log that is 47 task reads, 18 board reads and 11 location reads, while agents ran backlog task view or list in bash 105 times, because the tool answers no read. Add read capability to the tool and keep the actions as they are, so one agent path covers both. A guard on bash follows in ULT-31.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

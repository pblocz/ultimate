---
id: ULT-65
title: >-
  Record who started a branch, such as the user from the Branch pill or the
  Board
status: To refine
assignee: []
created_date: '2026-12-07T23:33:50Z'
labels:
  - lineage
  - coding-workflow
  - branches
milestone: m-1
dependencies: []
ordinal: 76000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, from the ULT-64 refinement (#48318): "we could probably want to maybe track who started, so for example, from the pill we say started by the user, from the board we say started from the board." Then: "record the follow up task to track the starter user / board etc".

Today the tally line of a branch is `#<branch> started by #N (@name) from #<root>/<at>: <intent>` when `lineage.branch` gets `by`, and `#<branch> started from #<root>/<at>: <intent>` without it (`extensions/lineage/server.ts:756, 816-821`). `by` is a conversation ID only. A branch from the Branch pill reads "started by #<id> (@ultimate)", although the user typed the request. ULT-64 decided that a branch with no `starter` argument (a Board start) has no "started by" in its tally line.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

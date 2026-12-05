---
id: ULT-10
title: Commit ledger writes to the ledger's own checkout
status: In Progress
assignee:
  - '@ultimate'
created_date: '2026-12-05T20:28:01Z'
updated_date: '2026-12-05T20:28:04Z'
labels:
  - ledger
  - extension
milestone: m-0
dependencies: []
priority: high
type: feature
ordinal: 10000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: add to the extension or own tooling, so it commits automatically, and takes into account the actual location of the ledger, that is the main branch and not a worktree. The extension must work without the container, in another project, and it may keep a setting for the location because that works anywhere. The extension owns the wrapper around the backlog CLI.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

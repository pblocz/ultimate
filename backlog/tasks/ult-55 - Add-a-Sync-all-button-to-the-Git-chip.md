---
id: ULT-55
title: Add a Sync all button to the Git chip
status: To refine
assignee: []
created_date: '2026-12-06T20:55:21Z'
labels:
  - ui
  - git
dependencies: []
priority: medium
ordinal: 66000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create a short task to add a sync all button to the git chip in the project-git extension. It should be very self contained just reusing things there."

Today the popover of the chip (`extensions/project-git/web.tsx`) has one Sync per counted row, which calls the `sync` action with that row's path, and one Fetch now button that fetches every repository. The user wants one control that syncs every tracked repository at once, built from what is already there.

Short read of the code at capture time: the code needs no new action and no server change, because `sync` already takes one path and the write is already guarded per repository. The one part that is not plain reuse is a click where two repositories both fail the fast-forward: the ask is one module store and one dialog, so only the last failure would show. Recorded here for refinement.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

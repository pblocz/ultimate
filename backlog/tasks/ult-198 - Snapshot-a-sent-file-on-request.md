---
id: ULT-198
title: Snapshot a sent file on request
status: To refine
assignee: []
created_date: '2026-12-25T18:39:09Z'
labels:
  - files
  - messages
milestone: m-6
dependencies: []
ordinal: 241000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up of ULT-193 "Serve files directly and let an agent send files to the user", a later stage that ULT-193 left out (its non-goal "Do not copy or snapshot sent files").

The user's words (#367719, message 3599): "having a permanent snapshot might make sense from time to time. But also just serving the file itself is more efficient and we don't need to create those copies. So maybe this is something that we can give the option to the tool if it wants to send ... to serve the file as itself or as a snapshot but maybe we can divide into multiple stages." The user confirmed: stage 1 live only, snapshot flag later (message 3601).

The idea: an optional flag on a send (for example `report_user { files: [{ path, snapshot: true }] }`) makes the core `files` registry copy the file at registration and map the same handle to the copy, served through the same route. A file sent from a branch worktree, which the lander frees after landing, then stays available. It needs a cleanup rule for the copies.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

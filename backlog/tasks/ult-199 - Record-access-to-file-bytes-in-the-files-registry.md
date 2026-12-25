---
id: ULT-199
title: Record access to file bytes in the files registry
status: To refine
assignee: []
created_date: '2026-12-25T18:39:11Z'
labels:
  - files
milestone: m-6
dependencies: []
ordinal: 242000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up of ULT-193 "Serve files directly and let an agent send files to the user", which left it out (its non-goal "Do not record access to file bytes in stage 1").

The user asked (#367719, message 3629): "We track only request of files, but not access?" and decided (message 3631): "Not in stage 1 ... Let's leave it to a next phase."

Today the core `files` registry records when a file is made available (a send or a preview), not when its bytes are read through `/api/files/<handle>`. Every byte request passes the registry's `open`, which is the one place to add an access record for audit. A video playback makes many Range requests, so the record must not write once per request.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

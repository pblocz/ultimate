---
id: ULT-197
title: Clean up old records in the files registry
status: To refine
assignee: []
created_date: '2026-12-25T18:39:07Z'
labels:
  - files
milestone: m-6
dependencies: []
ordinal: 240000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up of ULT-193 "Serve files directly and let an agent send files to the user", which left it out (its non-goal "Do not add a cleanup rule for handle records in stage 1; the records hold metadata only").

The core `files` registry keeps its handle records in one document, `files.handles`, on conversation 1 (the user's choice of one central place for audit, ULT-193.1). Stage 1 never deletes a record, so the document grows with each new file sent or previewed. The user asked for a follow-up task for a cleanup rule (#367719, message 3689). The rule must keep what the audit needs and the handles that messages still show.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

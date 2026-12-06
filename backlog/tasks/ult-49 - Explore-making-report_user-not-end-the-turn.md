---
id: ULT-49
title: Explore making report_user not end the turn
status: To refine
assignee: []
created_date: '2026-12-06T19:27:16Z'
updated_date: '2026-12-06T19:29:01Z'
labels:
  - spike
  - tools
milestone: m-4
dependencies: []
priority: medium
ordinal: 60000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "exploring making report_user not end the turn".

Current behaviour, from the code: `report_user` ends the turn. `extensions/messages/tools.ts` returns `control: { terminate: true }` for it when no delivered message is still owed a reply, and `extensions/messages/README.md` says "It ends the turn unless there is a delivered message still owed a reply."
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

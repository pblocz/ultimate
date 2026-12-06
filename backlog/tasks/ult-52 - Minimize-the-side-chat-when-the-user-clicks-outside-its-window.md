---
id: ULT-52
title: Minimize the side chat when the user clicks outside its window
status: To refine
assignee: []
created_date: '2026-12-06T20:39:36Z'
labels:
  - ui
  - feature
milestone: m-5
dependencies: []
priority: medium
ordinal: 63000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "add another tasks to minimize the sidechat on click outide of its window".

Current behaviour, from the code: only the header button parks the side chat. `extensions/side-chat/web.tsx:310` calls `onPark` from the minimize button, and the README says minimize parks the chat, which stays open in the sidebar and as a chip above main's composer. A click on main outside the sheet does nothing.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

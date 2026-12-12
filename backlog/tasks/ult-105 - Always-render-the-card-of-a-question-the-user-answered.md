---
id: ULT-105
title: Always render the card of a question the user answered
status: To refine
assignee: []
created_date: '2026-12-12T23:50:35Z'
labels:
  - ui
  - messages
  - questions
dependencies: []
type: bug
ordinal: 131000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Seen at the ask card about the green dot in #159777. I sent a reply from an ask card, and the card did not show correctly. In other locations it rendered correctly.

The card showed `1 …` and `2 …` and my note while the cooldown period ran, then once it was sent it disappeared.

The card should always render. It should show what has been asked and what has been replied, so I can refer back to it. It should not hide that information. It is the same as my own messages: they always show, they do not hide.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

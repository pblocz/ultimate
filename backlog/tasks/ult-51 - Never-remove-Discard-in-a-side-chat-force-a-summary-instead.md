---
id: ULT-51
title: Never remove Discard in a side chat, force a summary instead
status: To refine
assignee: []
created_date: '2026-12-06T20:37:26Z'
updated_date: '2026-12-06T20:38:55Z'
labels:
  - ui
  - feature
milestone: m-5
dependencies: []
priority: medium
ordinal: 62000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create a task to never remove the discard side chat, now it can just force you to summarize with the message \"This side chat changed things · summarize to keep main informed\"".

Current behaviour, from the code: a side chat that changes anything loses Discard. `extensions/side-chat/web.tsx:336` renders the button only when `can.discard` is true, the `discard` action refuses with a "has effects" error, and `extensions/side-chat/test/web/side-chat.test.ts:21` holds the rule as "offers Discard only while the side chat changed nothing".
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

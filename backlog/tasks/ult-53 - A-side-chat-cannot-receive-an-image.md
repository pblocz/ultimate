---
id: ULT-53
title: A side chat cannot receive an image
status: To refine
assignee: []
created_date: '2026-12-06T20:43:16Z'
labels:
  - ui
  - lineage
dependencies: []
ordinal: 64000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "a side-chat can not receive an image".

The cause is not investigated. A related fact from the code: the composer mode contract (`web/src/sdk/types.ts`, `ComposerMode`) says "Inline images never go along" for a mode such as `side-chat`, so an image attached to the draft that starts a side chat is dropped. Whether the same limit applies inside an open side chat is not checked.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

---
id: ULT-202
title: Add the open-in-new-tab link to an image media tile
status: To refine
assignee: []
created_date: '2026-12-26T17:57:03Z'
labels:
  - files
  - messages
  - ui
milestone: m-6
dependencies: []
priority: medium
type: enhancement
ordinal: 245000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "Add the link beside Download on the tile."

An image that an agent attaches with `files` on `report_user` or `ask_user` shows as a media tile. The tile uses `MediaTile` in `extensions/messages/files.tsx`, with the shared `FileImage` from `web/src/components/ai/file-view.tsx`, and it shows the image from the handle URL. A media tile has full view on click and a Download control, and no `Open the image in a new tab` control.

Tool result images and forwarded images show through `ToolImage` in `web/src/components/ai/tool.tsx`, which has the `Open the image in a new tab` control. The file preview dialog header also has a link to the inline URL. The user saw the missing control on the mock images of the ULT-201 settings question in conversation #377286.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

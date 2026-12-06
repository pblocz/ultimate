---
id: ULT-19
title: Preview a file when you click its path in a conversation
status: To refine
assignee: []
created_date: '2026-12-05T23:31:41Z'
updated_date: '2026-12-06T16:29:32Z'
labels:
  - feature
  - ui
dependencies: []
priority: medium
ordinal: 19000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "add a task for showing a preview of a file when you click on it on the conversation".

Today a file path in a message is plain text or inline code with no action on click. The user wants to click a path in a conversation and see a preview of that file in place, instead of copying the path and opening it elsewhere.

Starting point: `web/src/components/ai/message.tsx` renders message text and inline code today, and `extensions/cloud/snapshot.ts` is the only place that mentions file opening. Resolve the path against the conversation workspace, and handle a path that does not exist.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Pointer found while filing: `web/src/components/file-chip.tsx` already draws a chip for a file by name and MIME type, with icons for image, audio, video, archive, spreadsheet and code. The click target for a preview may be this chip as well as a raw path in message text. `web/src` still has no code that opens a file.
<!-- SECTION:NOTES:END -->

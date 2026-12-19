---
id: ULT-185
title: Show a link to an image file as an image in the conversation
status: To refine
assignee: []
created_date: '2026-12-19T23:49:04Z'
labels: []
dependencies: []
type: enhancement
ordinal: 222000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create another follow up task to add image support, so if the link is an image, it should just show as a normal image sent by the agent."

Today the file preview in `extensions/files` makes a code span that names a file into a clickable path. A click opens the preview dialog, which reads the path with the `read` action and shows its text. For an image the action answers `{ state: 'binary', path, size }`, and the dialog shows the one line that the file is not text, with its size. The `extensions/files/README.md` says: "Images, PDFs and other files that are not text get the one line and nothing more; rendering them is a later iteration."
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

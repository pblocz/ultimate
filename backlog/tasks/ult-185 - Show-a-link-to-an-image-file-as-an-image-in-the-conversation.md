---
id: ULT-185
title: Show a link to an image file as an image in the conversation
status: To refine
assignee: []
created_date: '2026-12-19T23:49:04Z'
updated_date: '2026-12-20T00:29:30Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #339810.

Decision (user): when an agent's message names an image file, the path stays a clickable path and a click opens the preview dialog, which shows the image instead of the line `Not a text file · size`. The reader sees the image after a click, not in place of the path. The user picked option B on the mock `/home/node/refine/ULT-185/the-image-in-message.png` (message 3295). Rejected: replacing the path with the image inline in the message (option A), where the thumbnail takes the path's place as a tool result shows one.
<!-- SECTION:NOTES:END -->

---
id: ULT-185
title: Show a link to an image file as an image in the conversation
status: To refine
assignee: []
created_date: '2026-12-19T23:49:04Z'
updated_date: '2026-12-20T00:40:07Z'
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

Refinement in progress, #339810.

Decision (user): the task covers only the clickable path that ULT-19 built (an inline code span shaped like a file path in a message, and the path on a read/write/edit tool card). Markdown links `[text](path)` and Markdown image syntax `![alt](path)` stay out (message 3297). Rejected: Markdown links to local files as a click target, and Markdown image syntax, because the user chose the clickable path only.

Refinement in progress, #339810.

Review findings of Draft 1, resolved:

1. (minor) No fast test connected a click on a path to the image dialog. Draft fix: new criterion 7; a fast test with the fake hooks of `preview-control.test.ts` presses the inline-code path and the card path with an image answer and asserts the dialog draws the image. The preview observation (criterion 10) stays for the real file, the look, focus and the console.
2. (minor) The text-preview criterion named panel render tests but said "a clicked path". Draft fix: criterion 8 is about the panel's content for the text and binary states only; the click is proved by criteria 7 and 10.
3. (the user at first, answered by the code and README) Whether a PDF whose bytes are valid UTF-8 text is text or binary. `extensions/files/README.md` says the bytes decide, not the name: bytes that decode as UTF-8 with no NUL are text. Draft fix: criterion 4 names files whose bytes are not text (a NUL byte and bytes that are not UTF-8), not PDFs, and the Approach states the content rule stays.
<!-- SECTION:NOTES:END -->

---
id: ULT-217
title: 'File explorer panel: browse folders and preview files'
status: To refine
assignee: []
created_date: '2027-01-01T22:37:03Z'
updated_date: '2027-01-01T23:23:27Z'
labels:
  - extension
  - ui
dependencies: []
ordinal: 270000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user wants an extension to explore the files. Answers on the scope card: it browses folders and previews files, and it appears in the right panel.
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
Refinement in progress, #413135. User decision: the mock of the normal path is fine: a "Files" tab in the right panel with a root picker, a refresh control and a tree that loads each folder on expand; a click on a file opens the existing file-preview dialog unchanged. Source: user answer to message 4079 ("the mocks are fine"). Mock images: /tmp/playwright-cli/c413135-mock-panel.png and c413135-mock-dialog.png (to attach with the draft).
User correction to the roots: besides this conversation's folder (default), the project root and the `folders` setting entries, the picker also offers the user's home folder and the root folder. Source: user answer to message 4081. Agent reading, to confirm: "root folder" means the file system root `/`.
<!-- SECTION:NOTES:END -->

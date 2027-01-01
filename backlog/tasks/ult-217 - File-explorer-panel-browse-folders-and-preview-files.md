---
id: ULT-217
title: 'File explorer panel: browse folders and preview files'
status: To refine
assignee: []
created_date: '2027-01-01T22:37:03Z'
updated_date: '2027-01-01T23:48:38Z'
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

Refinement in progress, #413135. User confirmed: "root folder" is the file system root `/`. Root order: this conversation's folder (default), the project root, the `folders` setting entries in setting order, the home folder `~`, then `/`; a folder that two roots share shows once. Source: user answer to message 4083.
Agent choices stated in the playback, not corrected: every entry shows (dotfiles, `.git`, `node_modules`); an unreadable folder shows one line "Cannot read this folder"; a folder shows at most 1000 entries plus a line with the total; expanded folders read again every 10 seconds while the tab shows, and the refresh control reads them at once; the chosen root and expanded folders stay in durable UI state.
<!-- SECTION:NOTES:END -->

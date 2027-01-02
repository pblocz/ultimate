---
id: ULT-217
title: 'File explorer panel: browse folders and preview files'
status: To refine
assignee: []
created_date: '2027-01-01T22:37:03Z'
updated_date: '2027-01-02T00:02:45Z'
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

Refinement in progress, #413135. Independent refinement-review of the working draft; draft fixes (agent, not user decisions):
- Sort check could not tell case-insensitive order from plain order, and the broken-link rule had no check: fixture changed to folders `a/`, `B/`, link `c-link`, files `.hidden`, `a.txt`, `B.txt`, broken link `d-link`.
- Cap check could not tell sort-then-cut from cut-then-sort: fixture `f0001`..`f1001`, assert `f1001` is left out.
- Roots check mixed the shared-folder case with the order case and named no labels: split into an order check (conversation folder apart from the project root) and a shared-folder check; labels set as `This conversation`, `Project`, last path segment of a `folders` entry, `Home`, `File system`.
- Poll check: added "reads nothing while the panel is closed" (copy of the Git panel's `enabled: open` test); refresh check now asserts each expanded read is asked again, not a refetch mechanism. `list` goes in `pollActions` (docs/extensions/actions.md).
- Root picker stores the root's kind; a stored root missing from the answer falls back to the first root; check added.
- `list` takes absolute paths only; check added. Files tab after the Git tab; check added. Look check names the visible parts. Regression check names the existing test files.
- No change: the "MOCK, not approved" label is required before approval by the refine-task ledger-write rule; the standard review criterion is required word for word by the refine-task skill; the component diagram stays because the placement is a module-boundary question (visuals.md).
Open for the user: the placement of the explorer in `file-preview` (review says it may add a second concern, patterns.md "One concern per extension"), and whether to document in `extensions/files/README.md` that the deny list covers file bytes and not names in a folder list.

Refinement in progress, #413135. User decision: the explorer lives in `file-preview` (option A), not in a new `file-explorer` extension. The `file-preview` README records why the Files panel and the preview share one owner (criterion on the README). Source: user answer to message 4085.
<!-- SECTION:NOTES:END -->

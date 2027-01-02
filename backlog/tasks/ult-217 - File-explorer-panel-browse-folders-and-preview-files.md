---
id: ULT-217
title: 'File explorer panel: browse folders and preview files'
status: Done
assignee: []
created_date: '2027-01-01T22:37:03Z'
updated_date: '2027-01-02T10:27:50Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `roots` answers the roots in order, each with its label and path: the conversation's folder, the project root, each existing `folders` entry in setting order, the home folder, then `/`. Check: a fast test over the action with temporary folders: a conversation folder apart from the project root, and a `folders` setting that names a second folder and a missing folder, answers `This conversation`, `Project`, the second folder's name, `Home` and `File system`, in that order, with their paths and no missing folder.
- [x] #2 A folder that two roots share shows once, with the label of the first root in the order. Check: a fast test over the action: a conversation folder that is the project root, and a `folders` entry that names the home folder, answer `This conversation`, then the `folders` entry with its last path segment, then `File system`, with no `Project` and no second home folder.
- [x] #3 `roots` still answers the conversation folder, the project root, the home folder and `/` when the `folders` setting does not parse. Check: a fast test over the action with an invalid `folders` value.
- [x] #4 `list` answers folders first, then files, each in case-insensitive name order, with dotfiles; a link to a folder is a folder, and a broken link is a file. Check: a fast test over the action with a temporary folder that holds the folders `a/` and `B/`, a link `c-link` to a folder, and the files `.hidden`, `a.txt`, `B.txt` and a broken link `d-link`; the answer lists `a`, `B`, `c-link` as folders, then `.hidden`, `a.txt`, `B.txt`, `d-link` as files.
- [x] #5 `list` answers the first 1000 entries in the sort order and the total. Check: a fast test over the action with a folder of the files `f0001` to `f1001`; the answer holds `f0001` to `f1000` and the total 1001.
- [x] #6 `list` answers the unreadable state for a folder without read permission and for a path that is gone, and refuses a relative path. Check: a fast test over the action with a `chmod 000` folder, a missing path and a relative path.
- [x] #7 `roots` and `list` are user-only, as `read` is, and `list` is a poll action. Check: a fast test that `userActions` of `file-preview` holds `read`, `roots` and `list`, and `pollActions` holds `list`.
- [x] #8 The panel shows the root's label and path in its header, and the listed entries as rows, folders first, with an expanded folder's entries indented below it. Check: a fast render test of the panel with mocked `roots` and `list` answers and one expanded folder.
- [x] #9 The panel shows `Cannot read this folder` under an unreadable folder and `Showing 1000 of 1001 entries` under a capped folder. Check: a fast render test with those two `list` answers.
- [x] #10 A click on a folder row expands it, and a second click collapses it; the expanded folders are kept in the extension's UI state. Check: a fast replay test of the panel: press a folder row, the UI state holds its path and the list is asked for it; press it again, the path is gone.
- [x] #11 A click on a file row opens the preview dialog for the file's absolute path, with the path relative to the root in its header. Check: a fast replay test: press a file row; the `read` action is asked for the absolute path, and the dialog header shows the relative path.
- [x] #12 A choice in the root picker shows that root's tree; the stored choice is the root's kind, so `This conversation` follows the shown conversation, and a stored root that the answer lacks falls back to the first root. Check: a fast replay test: pick the second root, the list is asked for its path; with `This conversation` picked, a `roots` answer with another conversation folder makes the list ask for that folder; with `Project` picked, an answer without `Project` makes the list ask for the first root.
- [x] #13 Each expanded folder's list reads again every 10 seconds while the tab shows, reads nothing while the panel is closed, and reads again at once on a press of the refresh control. Check: a fast test of the rendered panel, as the Git panel's test "reads nothing while the panel is closed": the list reads ask for a 10-second repeat only while the panel is open, and after a press on `Refresh the files` each expanded folder's read is asked again.
- [x] #14 The right panel has a "Files" tab with a folder icon, after the Git tab, and the palette command "Show files" opens it. Check: a fast test over the web extension: its panels hold the `files` panel titled `Files` with an order after the Git panel's, and its command calls `openPanel('files')`.
- [x] #15 The panel and the opened preview match the approved mock at desktop width. Check: a screenshot of the panel and of the dialog opened from a file row on a preview, next to `files-panel.png` and `files-preview.png`: the Files tab in the tab row; the header with the root label, the shortened path, the chevron and the refresh control; 28px rows with chevrons, folder and file icons and 14px of indent per level; the dialog as today.
- [x] #16 The existing preview of a path in a message and on a tool card does not change. Check: `files.test.ts`, `candidates.test.ts`, `test/web/path.test.ts` and `test/web/preview-control.test.ts` in `extensions/file-preview/test/` pass without edits after the change; `rename.test.ts` changes only its action-list assertion to `roots`, `list`, `read` and adds the agent refusal of `roots` and `list`, and passes.
- [x] #17 The `file-preview` README explains the Files panel and why it lives in `file-preview`: the roots and their order, the `list` action with its limit and its unreadable state, and that the list reads names only while every file byte goes through `Files.open`. Check: read the README; each point is there, with its reason.
- [x] #18 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

Ultimate shows a file only when its path appears in a message or on a tool card: a click on that path opens the preview dialog of the `file-preview` extension. No view lists the contents of a folder, so the user cannot look through a worktree, the project or any other folder without asking an agent.

**Why:** "I want to create an extension or something similar to explore the files." On the scope card, the user chose "Browse folders and preview files" in the right panel. Success: the user opens a Files tab, walks the tree of a folder, and opens any file in the preview.

### Outcome

A "Files" tab in the right panel shows a tree of one root folder, chosen from a picker, and a click on a file opens the existing preview dialog.

### Approach

The work stays in `file-preview`, which already owns "read a file for the person who clicks it" and its folder rules. A new extension would have to import the preview code of an optional extension.

- **Server (Action pattern):** two new user-only actions in `file-preview`.
  - `roots` answers the roots for the shown conversation, in this order: the conversation's folder, the project root, each folder of the project's `folders` setting that exists (setting order), the home folder, then `/`. A folder that two roots share shows once, with the first label.
  - `list { path }` takes an absolute path and answers the entries of one folder: each entry's name and whether it is a folder or a file, folders first, then files, each in name order, at most 1000 entries and the total. A folder that cannot be read answers that state instead.
  - The list reads names only. Every byte of a file still goes through `Files.open` in the existing `read` action, so the deny list applies when a file opens.
- **Browser (panel contribution):** a "Files" tab, with a folder icon, in the right panel, and a palette command "Show files" that opens it, as the Git panel has "Show Git history".
  - The header holds the root picker, in the look of the Git panel's repository picker (the label, the shortened path, a chevron), and a refresh control.
  - The tree loads a folder when the user expands it. A click on a file opens the existing preview dialog for its absolute path, with the path relative to the root in its header. The dialog's look and behavior do not change.
  - The chosen root and the expanded folders stay in the extension's durable UI state.

```mermaid
---
title: Component view, the Files panel
---
flowchart LR
  panel["file-preview (browser): Files tab, tree, root picker, preview dialog (changed)"]
  server["file-preview (server): roots, list, read actions (changed)"]
  files["files: handle registry, deny list, Files.open (unchanged)"]
  shell["web shell: right panel, durable UI state (unchanged)"]
  panel -->|roots, list, read actions| server
  server -->|Files.register, Files.open, only for read| files
  panel -->|panels contribution, useExtensionUiState| shell
```

Legend: **changed** marks a part this task changes; **unchanged** marks a part it uses as is. Each arrow points from the user of a contract to its provider.

The approved look: [files-panel.png](../assets/ULT-217/files-panel.png) and [files-preview.png](../assets/ULT-217/files-preview.png).

- Header row: the root label (12px, `text-foreground/90`), the shortened path (10px mono, muted), a chevron; the refresh control at the right (a 24px icon button).
- Rows: 28px high, 12px mono text, a chevron and a folder or file icon, 14px of indent per level, the accent background on hover.

### Scope

**Size:** one branch, one module (`file-preview`).

**Non-goals:**
- Do not create, rename, move, delete or edit files from the panel.
- Do not add search or a filter to the tree.
- Do not hide entries: no `.gitignore` rules and no hidden dotfiles. Do not show Git status on rows.
- Do not mark protected files in the tree. The dialog says "This file is protected" when one opens, as today.
- Do not preview inside the panel, and do not change the preview dialog.
- Do not watch the file system. The tree reads again on a timer and on the refresh control.
- Do not add arrow-key navigation of the tree. Each row is a button that Tab and Enter reach.

**Files:**
- `extensions/file-preview/`: the two actions, the panel, the command, the README.
- `docs/settings.md`: one sentence that the Files panel offers the `folders` entries as roots.

### Decisions

1. The explorer browses folders and previews files, in the right panel. [user, scope card]
2. The mock is correct: a Files tab with a root picker, a refresh control and a tree that loads each folder on expand; a click on a file opens the existing preview dialog unchanged. [user]
3. The roots: this conversation's folder (the default), the project root, the `folders` setting entries, the home folder `~`, and the file system root `/`; a folder that two roots share shows once. [user]
4. The explorer lives in `file-preview`, whose concern becomes "show the user the files on disk". Rejected: a new `file-explorer` extension, because `file-preview` would need a new contract for its dialog and the work would span two modules. [user]
5. The deny list protects file bytes, not names in a folder list: the tree shows a protected file's name, and its preview says "This file is protected". The rule is in `extensions/files/README.md`, landed from the refinement branch. [user]

### Choices I made

- Every entry shows, with dotfiles, `.git` and `node_modules`: the preview already reads any path that the agent can read.
- A folder that cannot be read, or that is gone, shows one line `Cannot read this folder` under its row; the rest of the tree keeps working. This is likely under `/`.
- A folder shows at most its first 1000 entries in the sort order, then the line `Showing 1000 of <total> entries`, so folders such as `/proc` or `node_modules` stay fast.
- The sort is case-insensitive by name, folders before files. A link shows as the kind of its target; a broken link shows as a file, and its preview says there is no file.
- Each expanded folder reads again every 10 seconds while the tab shows, and the refresh control reads them at once, so the files an agent writes appear.
- The "This conversation" root follows the shown conversation: a switch to another conversation shows that conversation's folder.
- A `folders` setting that does not parse leaves its entries out; the other roots still show, as the preview reads the first folders before the setting.
- The root labels are `This conversation`, `Project`, the last path segment of each `folders` entry, `Home` and `File system`; each shows with its shortened path, as the Git panel shows a repository.
- `list` refuses a path that is not absolute. Any folder is allowed, as `read` allows any file.
- `list` is in `pollActions`, as the Git panel's history read is, so the 10-second reads stay out of the call trace.
- The picker stores the chosen root as its kind (this conversation, project, a `folders` entry, home, file system), not as a path. When the stored root is not in the current answer, for example `Project` while the conversation folder is the project root, the tree shows the first root.
- The Files tab comes after the Git tab.
<!-- SECTION:PLAN:END -->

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

Draft 1 (unapproved), #413135

### Problem

Ultimate shows a file only when its path appears in a message or on a tool card: a click on that path opens the preview dialog of the `file-preview` extension. No view lists the contents of a folder, so the user cannot look through a worktree, the project or any other folder without asking an agent.

**Why:** "I want to create an extension or something similar to explore the files." On the scope card, the user chose "Browse folders and preview files" in the right panel. Success: the user opens a Files tab, walks the tree of a folder, and opens any file in the preview.

### Outcome

A "Files" tab in the right panel shows a tree of one root folder, chosen from a picker, and a click on a file opens the existing preview dialog.

### Approach

The work stays in `file-preview`, which already owns "read a file for the person who clicks it" and its folder rules. A new extension would have to import the preview code of an optional extension.

- **Server (Action pattern):** two new user-only actions in `file-preview`.
  - `roots` answers the roots for the shown conversation, in this order: the conversation's folder, the project root, each folder of the project's `folders` setting that exists (setting order), the home folder, then `/`. A folder that two roots share shows once, with the first label.
  - `list { path }` takes an absolute path and answers the entries of one folder: each entry's name and whether it is a folder or a file, folders first, then files, each in name order, at most 1000 entries and the total. A folder that cannot be read answers that state instead.
  - The list reads names only. Every byte of a file still goes through `Files.open` in the existing `read` action, so the deny list applies when a file opens.
- **Browser (panel contribution):** a "Files" tab, with a folder icon, in the right panel, and a palette command "Show files" that opens it, as the Git panel has "Show Git history".
  - The header holds the root picker, in the look of the Git panel's repository picker (the label, the shortened path, a chevron), and a refresh control.
  - The tree loads a folder when the user expands it. A click on a file opens the existing preview dialog for its absolute path, with the path relative to the root in its header. The dialog's look and behavior do not change.
  - The chosen root and the expanded folders stay in the extension's durable UI state.

```mermaid
---
title: Component view, the Files panel
---
flowchart LR
  panel["file-preview (browser): Files tab, tree, root picker, preview dialog (changed)"]
  server["file-preview (server): roots, list, read actions (changed)"]
  files["files: handle registry, deny list, Files.open (unchanged)"]
  shell["web shell: right panel, durable UI state (unchanged)"]
  panel -->|roots, list, read actions| server
  server -->|Files.register, Files.open, only for read| files
  panel -->|panels contribution, useExtensionUiState| shell
```

Legend: **changed** marks a part this task changes; **unchanged** marks a part it uses as is. Each arrow points from the user of a contract to its provider.

The approved look: [files-panel.png](../assets/ULT-217/files-panel.png) (MOCK, not approved) and [files-preview.png](../assets/ULT-217/files-preview.png) (MOCK, not approved).

- Header row: the root label (12px, `text-foreground/90`), the shortened path (10px mono, muted), a chevron; the refresh control at the right (a 24px icon button).
- Rows: 28px high, 12px mono text, a chevron and a folder or file icon, 14px of indent per level, the accent background on hover.

### Scope

**Size:** one branch, one module (`file-preview`).

**Non-goals:**
- Do not create, rename, move, delete or edit files from the panel.
- Do not add search or a filter to the tree.
- Do not hide entries: no `.gitignore` rules and no hidden dotfiles. Do not show Git status on rows.
- Do not mark protected files in the tree. The dialog says "This file is protected" when one opens, as today.
- Do not preview inside the panel, and do not change the preview dialog.
- Do not watch the file system. The tree reads again on a timer and on the refresh control.
- Do not add arrow-key navigation of the tree. Each row is a button that Tab and Enter reach.

**Files:**
- `extensions/file-preview/`: the two actions, the panel, the command, the README.
- `docs/settings.md`: one sentence that the Files panel offers the `folders` entries as roots.

### Decisions

1. The explorer browses folders and previews files, in the right panel. [user, scope card]
2. The mock is correct: a Files tab with a root picker, a refresh control and a tree that loads each folder on expand; a click on a file opens the existing preview dialog unchanged. [user]
3. The roots: this conversation's folder (the default), the project root, the `folders` setting entries, the home folder `~`, and the file system root `/`; a folder that two roots share shows once. [user]
4. The explorer lives in `file-preview`, whose concern becomes "show the user the files on disk". Rejected: a new `file-explorer` extension, because `file-preview` would need a new contract for its dialog and the work would span two modules. [user]
5. The deny list protects file bytes, not names in a folder list: the tree shows a protected file's name, and its preview says "This file is protected". The rule is in `extensions/files/README.md`, landed from the refinement branch. [user]

### Choices I made

- Every entry shows, with dotfiles, `.git` and `node_modules`: the preview already reads any path that the agent can read.
- A folder that cannot be read, or that is gone, shows one line `Cannot read this folder` under its row; the rest of the tree keeps working. This is likely under `/`.
- A folder shows at most its first 1000 entries in the sort order, then the line `Showing 1000 of <total> entries`, so folders such as `/proc` or `node_modules` stay fast.
- The sort is case-insensitive by name, folders before files. A link shows as the kind of its target; a broken link shows as a file, and its preview says there is no file.
- Each expanded folder reads again every 10 seconds while the tab shows, and the refresh control reads them at once, so the files an agent writes appear.
- The "This conversation" root follows the shown conversation: a switch to another conversation shows that conversation's folder.
- A `folders` setting that does not parse leaves its entries out; the other roots still show, as the preview reads the first folders before the setting.
- The root labels are `This conversation`, `Project`, the last path segment of each `folders` entry, `Home` and `File system`; each shows with its shortened path, as the Git panel shows a repository.
- `list` refuses a path that is not absolute. Any folder is allowed, as `read` allows any file.
- `list` is in `pollActions`, as the Git panel's history read is, so the 10-second reads stay out of the call trace.
- The picker stores the chosen root as its kind (this conversation, project, a `folders` entry, home, file system), not as a path. When the stored root is not in the current answer, for example `Project` while the conversation folder is the project root, the tree shows the first root.
- The Files tab comes after the Git tab.

### Acceptance criteria

1. `roots` answers the roots in order, each with its label and path: the conversation's folder, the project root, each existing `folders` entry in setting order, the home folder, then `/`. Check: a fast test over the action with temporary folders: a conversation folder apart from the project root, and a `folders` setting that names a second folder and a missing folder, answers `This conversation`, `Project`, the second folder's name, `Home` and `File system`, in that order, with their paths and no missing folder.
2. A folder that two roots share shows once, with the first label. Check: a fast test over the action: a conversation folder that is the project root, and a `folders` entry that names the home folder, answer `This conversation`, then `Home` and `File system`, with no `Project` and one home folder.
3. `roots` still answers the conversation folder, the project root, the home folder and `/` when the `folders` setting does not parse. Check: a fast test over the action with an invalid `folders` value.
4. `list` answers folders first, then files, each in case-insensitive name order, with dotfiles; a link to a folder is a folder, and a broken link is a file. Check: a fast test over the action with a temporary folder that holds the folders `a/` and `B/`, a link `c-link` to a folder, and the files `.hidden`, `a.txt`, `B.txt` and a broken link `d-link`; the answer lists `a`, `B`, `c-link` as folders, then `.hidden`, `a.txt`, `B.txt`, `d-link` as files.
5. `list` answers the first 1000 entries in the sort order and the total. Check: a fast test over the action with a folder of the files `f0001` to `f1001`; the answer holds `f0001` to `f1000` and the total 1001.
6. `list` answers the unreadable state for a folder without read permission and for a path that is gone, and refuses a relative path. Check: a fast test over the action with a `chmod 000` folder, a missing path and a relative path.
7. `roots` and `list` are user-only, as `read` is, and `list` is a poll action. Check: a fast test that `userActions` of `file-preview` holds `read`, `roots` and `list`, and `pollActions` holds `list`.
8. The panel shows the root's label and path in its header, and the listed entries as rows, folders first, with an expanded folder's entries indented below it. Check: a fast render test of the panel with mocked `roots` and `list` answers and one expanded folder.
9. The panel shows `Cannot read this folder` under an unreadable folder and `Showing 1000 of 1001 entries` under a capped folder. Check: a fast render test with those two `list` answers.
10. A click on a folder row expands it, and a second click collapses it; the expanded folders are kept in the extension's UI state. Check: a fast replay test of the panel: press a folder row, the UI state holds its path and the list is asked for it; press it again, the path is gone.
11. A click on a file row opens the preview dialog for the file's absolute path, with the path relative to the root in its header. Check: a fast replay test: press a file row; the `read` action is asked for the absolute path, and the dialog header shows the relative path.
12. A choice in the root picker shows that root's tree; the stored choice is the root's kind, so `This conversation` follows the shown conversation, and a stored root that the answer lacks falls back to the first root. Check: a fast replay test: pick the second root, the list is asked for its path; with `This conversation` picked, a `roots` answer with another conversation folder makes the list ask for that folder; with `Project` picked, an answer without `Project` makes the list ask for the first root.
13. Each expanded folder's list reads again every 10 seconds while the tab shows, reads nothing while the panel is closed, and reads again at once on a press of the refresh control. Check: a fast test of the rendered panel, as the Git panel's test "reads nothing while the panel is closed": the list reads ask for a 10-second repeat only while the panel is open, and after a press on `Refresh the files` each expanded folder's read is asked again.
14. The right panel has a "Files" tab with a folder icon, after the Git tab, and the palette command "Show files" opens it. Check: a fast test over the web extension: its panels hold the `files` panel titled `Files` with an order after the Git panel's, and its command calls `openPanel('files')`.
15. The panel and the opened preview match the approved mock at desktop width. Check: a screenshot of the panel and of the dialog opened from a file row on a preview, next to `files-panel.png` and `files-preview.png`: the Files tab in the tab row; the header with the root label, the shortened path, the chevron and the refresh control; 28px rows with chevrons, folder and file icons and 14px of indent per level; the dialog as today.
16. The existing preview of a path in a message and on a tool card does not change. Check: `files.test.ts`, `candidates.test.ts`, `rename.test.ts`, `test/web/path.test.ts` and `test/web/preview-control.test.ts` in `extensions/file-preview/test/` pass without edits after the change.
17. The `file-preview` README explains the Files panel and why it lives in `file-preview`: the roots and their order, the `list` action with its limit and its unreadable state, and that the list reads names only while every file byte goes through `Files.open`. Check: read the README; each point is there, with its reason.
18. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review by the `refinement-review` agent of the first draft. Each finding and its result:

1. Sort check could not tell case-insensitive order from plain order; broken links had no check. **Fixed:** criterion 4 fixture `a/`, `B/`, `c-link`, `.hidden`, `a.txt`, `B.txt`, `d-link`.
2. Cap check could not tell "first 1000 in sort order" from "first 1000 from the file system". **Fixed:** criterion 5 asserts `f1001` is left out.
3. Roots check mixed the order case with the shared-folder case and named no labels. **Fixed:** criteria 1 and 2; labels in Choices.
4. Poll check did not cover "while the tab shows", and the refresh check prescribed a refetch mechanism. **Fixed:** criterion 13 copies the Git panel's "reads nothing while the panel is closed" check and asserts each expanded read is asked again.
5. "This conversation follows the shown conversation" needs the choice stored as a kind, and a deduplicated stored root needs a fallback. **Fixed:** Choices and criterion 12; the fallback is the first root (a minor point, no change to what the user gets in the normal path). `useAction` keys reads by the shown conversation (`web/src/sdk/hooks.ts`), so `roots` reads again on a switch.
6. The look check had no pass condition, and the mock label conflicts with "approved look". **Fixed:** criterion 15 names the visible parts. **No change** to the label: the refine-task ledger rule requires "MOCK, not approved" before approval.
7. The review criterion is a process rule. **No change:** the refine-task skill requires it word for word for a task that changes source.
8. Tab order and regression file names. **Fixed:** criteria 14 and 16.
9. Placement in `file-preview` against "One concern per extension". **User decision:** `file-preview` (Decision 4); criterion 17 records the reason in its README.
10. Deny list scope for names is undocumented. **User decision:** one sentence in `extensions/files/README.md`, landed from this branch (Decision 5).
11. Labels, absolute paths for `list`, `pollActions`, the internal dialog. **Fixed:** Choices and criteria 6 and 7; the dialog is reused unchanged in look and behavior.
12. Too much: the phone-drawer choice. **Fixed:** removed. The component diagram: **No change**, it shows the module boundary that Decision 4 settles.

Final criteria check: every criterion is a fast test, an observation on a preview, or a read of the README; none needs a landing. No e2e check. Documentation check: `extensions/files/README.md` (landed from this branch), the `file-preview` README (criterion 17), `docs/settings.md` (Files list). No new design pattern: Action, panel contribution and durable UI state are existing patterns.

Approved by the user on 2027-01-01 in #413135, draft "Draft 1 (unapproved), #413135", with "Approve and implement here". Approved visuals: files-panel.png and files-preview.png.
Rejected: a new file-explorer extension: file-preview would need a new contract for its dialog and the work would span two modules.
Rejected: a preview inside the 22rem panel: the existing dialog gives code more room and does not change.

Refinement review outcome for Draft 1 (unapproved), #413135:

Independent review by the `refinement-review` agent of the first draft. Each finding and its result:

1. Sort check could not tell case-insensitive order from plain order; broken links had no check. **Fixed:** criterion 4 fixture `a/`, `B/`, `c-link`, `.hidden`, `a.txt`, `B.txt`, `d-link`.
2. Cap check could not tell "first 1000 in sort order" from "first 1000 from the file system". **Fixed:** criterion 5 asserts `f1001` is left out.
3. Roots check mixed the order case with the shared-folder case and named no labels. **Fixed:** criteria 1 and 2; labels in Choices.
4. Poll check did not cover "while the tab shows", and the refresh check prescribed a refetch mechanism. **Fixed:** criterion 13 copies the Git panel's "reads nothing while the panel is closed" check and asserts each expanded read is asked again.
5. "This conversation follows the shown conversation" needs the choice stored as a kind, and a deduplicated stored root needs a fallback. **Fixed:** Choices and criterion 12; the fallback is the first root (a minor point, no change to what the user gets in the normal path). `useAction` keys reads by the shown conversation (`web/src/sdk/hooks.ts`), so `roots` reads again on a switch.
6. The look check had no pass condition, and the mock label conflicts with "approved look". **Fixed:** criterion 15 names the visible parts. **No change** to the label: the refine-task ledger rule requires "MOCK, not approved" before approval.
7. The review criterion is a process rule. **No change:** the refine-task skill requires it word for word for a task that changes source.
8. Tab order and regression file names. **Fixed:** criteria 14 and 16.
9. Placement in `file-preview` against "One concern per extension". **User decision:** `file-preview` (Decision 4); criterion 17 records the reason in its README.
10. Deny list scope for names is undocumented. **User decision:** one sentence in `extensions/files/README.md`, landed from this branch (Decision 5).
11. Labels, absolute paths for `list`, `pollActions`, the internal dialog. **Fixed:** Choices and criteria 6 and 7; the dialog is reused unchanged in look and behavior.
12. Too much: the phone-drawer choice. **Fixed:** removed. The component diagram: **No change**, it shows the module boundary that Decision 4 settles.

Final criteria check: every criterion is a fast test, an observation on a preview, or a read of the README; none needs a landing. No e2e check. Documentation check: `extensions/files/README.md` (landed from this branch), the `file-preview` README (criterion 17), `docs/settings.md` (Files list). No new design pattern: Action, panel contribution and durable UI state are existing patterns.

Implementation, #413135. Commits: 9117a7784 (files README deny-list sentence, approved in refinement), 9313f600b (Files panel).
Drift from the approved plan:
- Criterion 2 (shared folder): the approved rule is "first label wins", and a `folders` entry comes before `Home`, so a `folders` entry that names the home folder shows with its last path segment (`home` in the fixture), not `Home`. The test asserts `This conversation`, `home`, `File system`. This follows Decision 3 and the order in criterion 1; the criterion text named the later label by mistake.
- Criterion 16 (regression files unchanged): `test/rename.test.ts` asserted the extension's action list as exactly `['read']`. The approved plan adds two actions, so the assertion changes to `['roots', 'list', 'read']`, and the test's probe extension now also proves through the real harness that an agent call to `roots` and `list` is refused as user-only (extra proof for criterion 7). The other four regression files are unchanged.
- `PreviewDialog` is exported from `preview.tsx` so the file rows open it; its look and behaviour are unchanged.
- The root picker trigger got `outline-none focus-visible:ring-1 focus-visible:ring-ring` after the preview showed the browser default outline when the menu closed (the Git panel's picker, which the look copies, has no focus style).
Evidence so far:
- Failing runs on 9117a7784 (before the code): `pnpm test extensions/file-preview/test/explorer.test.ts` 7 of 7 failed; `pnpm test extensions/file-preview/test/web/explorer.test.ts` failed to load (`explorer.tsx` missing).
- Passing run on 9313f600b: `pnpm test extensions/file-preview/` 69 passed (7 files). `pnpm exec vp check --no-fmt extensions/file-preview` pass; `pnpm exec vp fmt --check extensions/file-preview` pass; `node scripts/deps.ts` no cycles.
- Criteria 1-7: test/explorer.test.ts (one case each: order, shared folder, bad setting, sort with links, 1000 cap `f1001` left out, unreadable/gone/relative, userActions and pollActions) plus rename.test.ts agent refusal.
- Criteria 8-14: test/web/explorer.test.ts (rows and indent 10/24 px, notes `Cannot read this folder` and `Showing 1 of 1001 entries`, folder toggle in UI state, file row opens read for `/w/src/b.ts` with header `src/b.ts`, picker pick/follow/fallback, enabled false while closed and every 10000 while open with `on` changed after `Refresh the files`, Files tab with FolderIcon and order 2.7 > 2.6 and `Show files` calls openPanel('files')).
- Criterion 15 (look): scratch preview server from this worktree (`ULTIMATE_PORT=4799 node server/main.ts`, own ULTIMATE_HOME), driven with playwright-cli, detached page. Observed: Files tab in the tab row after Git; header with `This conversation`, shortened path, chevron, refresh control; 28 px rows with chevrons, folder and file icons, 14 px indent per level, accent hover on `preview.tsx`; a click on the row opened the unchanged preview dialog titled `extensions/file-preview/preview.tsx` (290 lines), and Escape returned focus to the row; picker listed This conversation, Home, File system; `/root` under File system showed `Cannot read this folder`; phone width 390 px and the light theme render the same; no console errors. Durable UI state across a reload cannot be seen on a detached page (its UI state stays local); the fast test covers the state writes.
- Criterion 17: README section "The Files panel" (placement reason, roots and order, picked root as key, `list` with 1000 cap and unreadable state, names not bytes, poll and refresh); docs/settings.md one sentence on the roots.

Criterion 15 screenshots from the preview: [verify-files-panel.png](../assets/ULT-217/verify-files-panel.png) and [verify-files-preview.png](../assets/ULT-217/verify-files-preview.png), next to the approved files-panel.png and files-preview.png.

Review, #414492, range 7d1a95313..8a2799623: NEEDS CHANGES
- [P2] Criteria 2 and 16 deviate from the build without a user decision, extensions/file-preview/test/explorer.test.ts:92 and test/rename.test.ts:58: user decision: the user approved correcting both criteria to match the build (answer to message 4093); criteria replaced in ledger commit 06a017985.
- [P3] Blank picker label for a `folders` entry of `/`, extensions/file-preview/server.ts:203: fixed in 1e9addabe.
- [P3] Header not sticky, extensions/file-preview/explorer.tsx:271: no change: not in the approved mock; the Git panel's header is not sticky either.
- [P3] Criterion 15 screenshot lacked the header: fixed: verify-files-header.png attached ([verify-files-header.png](../assets/ULT-217/verify-files-header.png)).
- [P3] An empty folder shows no line, extensions/file-preview/explorer.tsx:166: no change: not in the approved scope.
- [P3] Unbounded stat calls for links, extensions/file-preview/server.ts:231: no change: correctness is unaffected; limit only if it shows in use.
- [P3] Mutation survivors applied together, not one by one: no change: the suite passed with all four applied, which covers each alone; reviewer accepted.
Decisions: the user approved correcting criteria 2 and 16 to match the build.

Review follow-up, #414492, range 8a2799623..1e9addabe: APPROVED
- P2 criteria deviation: fixed (user decision recorded, criteria replaced). P3 blank label: fixed. P3 header evidence: fixed. Other P3 findings unchanged and non-blocking.
Whole range reviewed: 7d1a95313..1e9addabe.

Evidence update for the tip 1e9addabe: `pnpm test extensions/file-preview/` 75 passed; `pnpm exec vp check --no-fmt extensions/file-preview` pass; `pnpm exec vp fmt --check extensions/file-preview` pass. Mutation on the changed ranges: 216 killed, 0 no coverage, 4 equivalent survivors (explorer.tsx:284 tick - 1; server.ts:176 `<=` under `!==`; server.ts:183 stat gives the same kind; server.ts:222 typeof check redundant), each applied by hand with the suite still passing.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2027-01-02T10:22:13Z

---

Landing audit #415096 checked 1e9adda: passed.
- Criterion 1: met. test/explorer.test.ts 'answers the roots in order' uses temporary folders with a conversation folder apart from the project root and a `folders` setting with one existing and one missing folder, and asserts This conversation, Project, the second folder, Home and File system with their paths and no missing folder.
- Criterion 2: met. test/explorer.test.ts 'shows a folder that two roots share once' asserts This conversation, then `home` (the folders entry's last path segment), then File system, with no Project and no second home folder. The corrected criterion 2 was approved by the user in the notes (answer to message 4093) and replaced in ledger commit 06a017985.
- Criterion 3: met. test/explorer.test.ts 'still answers the other roots when the folders setting does not parse' asserts This conversation, Project, Home and File system.
- Criterion 4: met. test/explorer.test.ts 'lists folders first, then files...' uses folders `a/` and `B/`, link `c-link` to a folder, files `.hidden`, `a.txt`, `B.txt` and broken link `d-link`, and asserts that order with the kinds.
- Criterion 5: met. test/explorer.test.ts 'lists the first 1000 entries' writes `f0001` to `f1001` in reverse order and asserts total 1001 and the entries equal to `f0001` to `f1000`.
- Criterion 6: met. test/explorer.test.ts 'answers unreadable...' uses a `chmod 000` folder, a missing path and a relative path, and asserts the unreadable state for the first two and a throw for the relative path.
- Criterion 7: met. test/explorer.test.ts asserts `userActions` holds read, roots and list and `pollActions` equals ['list']; test/rename.test.ts proves the real harness refuses an agent call to `roots` and `list`. server.ts sets both lists.
- Criterion 8: met. test/web/explorer.test.ts 'shows the root in its header and the entries as rows' asserts the header path, the row order with the expanded folder's entry indented below it, and the picker names.
- Criterion 9: met. test/web/explorer.test.ts 'says why a folder shows no entries, and how many a capped folder holds' asserts `Cannot read this folder` and `Showing 1 of 1001 entries` from a capped list answer; explorer.tsx renders the entries count and the total.
- Criterion 10: met. test/web/explorer.test.ts 'expands a folder on a click and collapses it on a second' checks the UI state holds the path, that the list is asked for it, and that the path is gone after the second click.
- Criterion 11: met. test/web/explorer.test.ts 'opens the preview of a file' asserts the `read` action receives `{ path: '/w/src/b.ts' }` and the dialog header shows `src/b.ts`.
- Criterion 12: met. test/web/explorer.test.ts 'shows the picked root, follows the shown conversation, and falls back to the first root' checks the stored kind, the list path after the pick, the follow of another conversation folder, and the fallback to the first root.
- Criterion 13: met. test/web/explorer.test.ts 'reads each shown folder every 10 seconds only while the panel is open' asserts `enabled: false` while closed, `enabled: true, every: 10_000` while open, and that a press on `Refresh the files` changes `on` for each expanded read.
- Criterion 14: met. test/web/explorer.test.ts 'adds a Files tab after the Git tab' asserts the `files` panel titled `Files` with the FolderIcon, order above 2.6, and the `Show files` command calling `openPanel('files')`.
- Criterion 15: met. The task notes hold the image links verify-files-panel.png, verify-files-preview.png and verify-files-header.png in the ledger assets. The images show the Files tab, the header with root label, shortened path, chevron and refresh control, the 28px rows with chevrons, icons and indent, and the preview dialog.
- Criterion 16: met. The diff touches none of files.test.ts, candidates.test.ts, test/web/path.test.ts and test/web/preview-control.test.ts. The rename.test.ts diff changes only the action-list assertion to ['roots', 'list', 'read'] and adds the agent refusal of `roots` and `list`; the notes record the suite passing.
- Criterion 17: met. extensions/file-preview/README.md section 'The Files panel' states why the panel lives in file-preview, the roots and their order, `list` with the 1000 cap and the unreadable state, and that `list` reads names only while every file byte goes through `Files.open`.
- Criterion 18: met. Review, #414492, range 7d1a95313..8a2799623 plus the follow-up range 8a2799623..1e9addabe covers the tip 1e9addabe. The P2 finding has `user decision: the user approved correcting both criteria to match the build`; P3 findings are not blocking.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 6ad2d29c2e0f050bb0d35e5c3f314be062f3764e on ulti-agent-main (#24069), 4 commits.

The branch adds the Files panel to file-preview: the user-only actions `roots` and `list` (with `list` in `pollActions`), the Files tab after Git with the `Show files` command, the tree with root picker, refresh control and 10-second re-reads, and the reused preview dialog. The fast tests in test/explorer.test.ts and test/web/explorer.test.ts prove criteria 1 to 14, the unchanged regression tests and the edited rename.test.ts prove criterion 16, the README proves criterion 17, and the screenshots in the task notes prove criterion 15. Review #414492 covers the tip 1e9addabe and its only P2 finding has the user decision. Durable UI state across a reload was not seen in the browser; the fast test covers it.
<!-- SECTION:FINAL_SUMMARY:END -->

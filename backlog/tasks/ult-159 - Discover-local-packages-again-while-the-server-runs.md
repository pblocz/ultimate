---
id: ULT-159
title: Discover local packages again while the server runs
status: To refine
assignee: []
created_date: '2026-12-18T00:52:14Z'
updated_date: '2026-12-18T00:52:27Z'
labels:
  - extension
dependencies: []
type: feature
ordinal: 193000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "It might be that we need to run the discovery on the packages, so reload discovery on the packages." "Create that shared discovery manager that has the current behavior and add discovery to folder packages."

Problem: a local package listed in `packages` can group extension folders with globs in `ultimate.extensions`, such as `./*/*`. The manager watches only the extension folders that it found in each package. A folder added to the package, or a change to its `package.json`, loads only at the next reload or restart.

Items the user chose in #293265:
- Discover a local package again while the server runs, when a folder is added or removed or its `package.json` changes.
- Show a notice for a duplicate extension name in packages of one scope. Today the later folder wins with no message.
- Document how to group extensions with a package, with the package kept outside `~/.ultimate/extensions/`.
- Share one extension folder scan in `lib/`, as Decision 3 of ULT-155 (Discover extensions in subfolders) describes.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

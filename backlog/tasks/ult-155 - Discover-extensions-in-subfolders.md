---
id: ULT-155
title: Discover extensions in subfolders
status: To refine
assignee: []
created_date: '2026-12-17T23:10:26Z'
updated_date: '2026-12-17T23:29:53Z'
labels:
  - extension
dependencies: []
type: spike
ordinal: 189000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Discover how Ultimate can find extensions in subfolders of the extensions folder.

The idea here is that I can organize or you can organize extensions by folder. So for example, under the extensions folder you might have coding extensions, utility extensions, code extensions that gives more organization.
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
Refinement in progress, #287886.

User direction on the outcome: "This, right now, is the spike. That's why we are refining this. Go and investigate." The refinement itself produces the investigation and recommendation; this task does not implement code.

Refinement in progress, #287886.

Decision (the user's choice, option 1a): An extension in a group folder keeps its folder name as its name. `extensions/coding/messages` is extension `messages`. Settings keys, `@ultimate/ext/<name>/<file>` imports and the `defineExtension({ name })` check stay as they are.

Rejected: using the path from `extensions/` as the name (`coding/messages`), because moving a folder would rename the extension and break settings and imports, and `docs/extensions/contracts.md` states that a name does not depend on where the folder is.
<!-- SECTION:NOTES:END -->

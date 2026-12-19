---
id: ULT-159
title: Discover local packages again while the server runs
status: To refine
assignee: []
created_date: '2026-12-18T00:52:14Z'
updated_date: '2026-12-19T20:46:37Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #294702.

The user confirmed the playback of the scope: the manager watches each local package folder and its `package.json`; a folder added or removed, or a change to `package.json`, runs discovery again, without reading `node_modules/`; a duplicate extension name in packages of one scope keeps the later folder as the winner and adds a notice naming both folders; `docs/extensions/places.md` documents package grouping outside `~/.ultimate/extensions/`; one flat folder scan in `lib/` serves the manager and the tools.

Refinement in progress, #294702.

Decision (user): package folder discovery ignores folders inside `node_modules/`. The documentation still shows the package grouping. Reason: a pattern such as `./*/*` at the package root matched `node_modules/<dependency>` on a package with dependencies.

Choice that keeps tested behavior: the ignore applies to pattern matches. An exact path entry can still name a folder inside `node_modules/`, as the template package in `docs/extensions/places.md#packages` and its e2e test rely on (`node_modules/ext-one/extensions/one`).

Refinement in progress, #294702.

Refinement review (independent `refinement-review` subagent), findings resolved:
- Criterion 3 did not assert that an unloaded extension's action is gone: fixed; the check now asserts that the action of `dropped` is absent.
- No check proved that a package folder or manifest change does not run the dependency install: fixed; a new criterion mocks the dependency command and asserts that it is not called after a folder add and a `package.json` change.
- The duplicate-notice choice said the diagnostic also raises a notice event, but criterion 6 checks only the diagnostic: fixed; the choice now states that the duplicate notice is a manager diagnostic message, like the package failure messages.
- Criterion 14 review record against the submitted tip: no change; it is the standard word-for-word criterion from the refine-task template.
- Documentation gap, a home for the shared-scan boundary in `docs/architecture/core-and-extensions.md`: asked the user as a scope addition.

Refinement in progress, #294702.

Documentation gap resolution (the user's choice): add `docs/architecture/core-and-extensions.md` to the Files list and add a criterion that states the extension folder scan rule lives in `lib/` and serves both the manager and the tools that read extension folders without a server, with the reason, and that the manager stays the one runtime owner of the extension list, settings and watchers.
<!-- SECTION:NOTES:END -->

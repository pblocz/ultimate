---
id: ULT-155
title: Discover extensions in subfolders
status: To refine
assignee: []
created_date: '2026-12-17T23:10:26Z'
updated_date: '2026-12-18T00:23:10Z'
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

Refinement in progress, #287886.

Decision (the user's choice, option a): A folder in an `extensions/` folder that holds an extension file (`server.ts`, `web.tsx`, `api.ts`, `refs.ts`, `ui.tsx`, `skills/` or `agents/`) is an extension. A folder with none of them is a group folder, and discovery reads its direct children as extensions. No marker file or setting is needed.

Rejected: a marker file in each group folder, because every group would need an extra file; rejected: a settings list of group folders, because the folder tree would no longer show the groups.

Refinement in progress, #287886.

Prior-art survey (user asked to check online): Pi discovers one level deep (a subdirectory needs index.ts or package.json pi.extensions; complex packages use the manifest). Vite lists plugins in vite.config and has no folder discovery; Nuxt (on Vite) scans app/plugins one level with index files. Homebrew finds formulae at any depth under Formula/, builds one base-name-to-path map, keeps the file base name as the name, and ignores later duplicates. Bazel marks a package by a BUILD or BUILD.bazel file; the package name is the directory path. pnpm, npm and Cargo workspaces list glob patterns in a root manifest and take the package name from the package manifest. Obsidian plugins sit one level deep with the folder name equal to the manifest id.

Refinement in progress, #287886.

Decision (user's choice, option a, after the prior-art survey): One folder scan rule in lib/ is shared by the extension manager and the tools that resolve extension folders without a server: Vite name resolution, lint, pnpm deps and scripts/check-extension.ts. The manager stays the one runtime owner of the extension list, settings and watchers. docs/extensions/server.md and AGENTS.md change to state the shared scan rule and the manager's runtime ownership.

Rejected: keeping server/extensions.ts as the only scanner with a committed index of extension folders, because every folder move would update the index and no checked tool keeps such an index.
<!-- SECTION:NOTES:END -->

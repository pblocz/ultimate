---
id: ULT-155
title: Discover extensions in subfolders
status: To implement
assignee: []
created_date: '2026-12-17T23:10:26Z'
updated_date: '2026-12-18T00:27:42Z'
labels:
  - extension
dependencies: []
type: feature
ordinal: 189000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Discover how Ultimate can find extensions in subfolders of the extensions folder.

The idea here is that I can organize or you can organize extensions by folder. So for example, under the extensions folder you might have coding extensions, utility extensions, code extensions that gives more organization.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A folder inside one group folder of an `extensions/` folder is discovered as an extension named by its own folder, with the nested path and its source, for the built-in, user and project sources. Check: one fast test over discovery on a temp layout with one grouped extension in each source: each appears with its folder name, source and nested path.
- [ ] #2 A folder with none of `server.ts`, `web.tsx`, `api.ts`, `refs.ts`, `ui.tsx`, `skills/` and `agents/` is a group: it is not listed as an extension, its direct children with one of those files are extensions, and a folder deeper inside it is not. A direct folder holding only `api.ts`, `skills/` or `agents/` is an extension. Check: one fast test over discovery on a temp layout with a group holding a `README.md`, an extension `tool`, a nested folder `inner/deep/web.tsx` and a folder `notes/README.md`, plus direct folders with `api.ts`, `skills/` and `agents/`: the result lists only `tool` and those direct folders.
- [ ] #3 Two folders of one source with the same folder name: one extension loads and a diagnostic notice names both folders. Check: one fast test opens the extension harness with a project `extensions/` folder holding a top-level `dup/server.ts` and a grouped `coding/dup/server.ts`: the extension list has one `dup` entry at `coding/dup`, its server facet loads, and `server.system().extensionDiagnostics` has a message that names both paths.
- [ ] #4 A grouped project folder with the name of a grouped built-in replaces it, and is reported as replacing the built-in. Check: one fast test with a temp clone holding `extensions/coding/tool/server.ts` and a trusted project holding `.ultimate/extensions/utility/tool/server.ts`: discovery returns one `tool` with source project and the project path, and the project extension list reports it as `replaces: builtin`.
- [ ] #5 `@ultimate/ext/<name>/<file>` resolves a grouped built-in name to its folder and file, and the clone's built-in folder wins over an outside extension of the same name. Check: one fast test over the name resolver with a temp clone holding `extensions/coding/tool/api.ts` and an outside lookup that offers `tool`: it resolves to `extensions/coding/tool/api.ts` and does not ask the outside lookup.
- [ ] #6 The manager loads, reloads and disables a grouped extension by its folder name, and follows a grouped folder added or removed while it runs. Check: one fast test in the extension harness on a project that adds `.ultimate/extensions/coding/local/server.ts`, whose action returns a version, while the manager runs: the extension loads; the action works; after the file changes and the watcher reports it, the action returns the new version; a change in `.ultimate/extensions/coding/local/test/x.ts` does not reload it; after `extensions.disable` names `local`, the extension is off; after the folder is removed and the watcher reports it, the extension is gone; the extension list shows the nested path while loaded.
- [ ] #7 `pnpm deps` reads grouped built-in extensions and attributes their imports to the right extension, and leaves grouped `test/` folders out. Check: one fast test of the dependency graph over a temp `extensions/` folder with a core `coding/base/api.ts`, a `utility/user/server.ts` that imports it by a relative path, a `utility/by-name/server.ts` that imports `@ultimate/ext/base/api.ts`, and a `utility/user/test/x.ts` that imports another extension: the graph has one entry per folder name, both user and by-name imports point to `base`, and the test import adds no edge.
- [ ] #8 Lint reads an extension one group deep as its own folder: its name is the folder's, a relative import that leaves it is reported with that name, and its core tier comes from its own `api.ts`; the same holds under `.ultimate/extensions/`. Check: one fast test with a temp root holding `extensions/coding/echo/api.ts` (core tier), `extensions/utility/high/api.ts` and `.ultimate/extensions/coding/echo/web.tsx`, with `process.cwd` pointed at the temp root: the relative-escape rule reports an import that leaves `coding/echo/` as leaving `echo` and accepts an import inside it, the core-tier rule reports the import of `@ultimate/ext/high/api.ts` from the core extension, and the `.ultimate/extensions/` case reports leaving `echo`.
- [ ] #9 `scripts/check-extension.ts` includes a grouped project extension in its default folder list. Check: one fast test calls the script's folder-list function for a temp project with `.ultimate/extensions/coding/echo/server.ts` and `.ultimate/extensions/utility/notes/README.md`: the list holds only `coding/echo`.
- [ ] #10 The test, lint and type-check configuration matches files in a grouped built-in extension at both depths, and keeps grouped e2e tests out of the fast suite and the real-wait lint rule. Check: one fast test reads the patterns from `vite.config.ts`, `test/e2e/vitest.config.ts`, `tsconfig.json` and `tsconfig.web.json` and uses Node's `matchesGlob`: the fast suite includes `extensions/coding/example/test/example.test.ts` and excludes `extensions/coding/example/test/e2e/example.test.ts`, the e2e suite includes the e2e file, the lint overrides give the test rules to the fast test file and skip the e2e file for `ultimate/no-real-wait-in-fast-tests`, the contract rules match `extensions/coding/example/api.ts`, the server type check excludes `extensions/coding/example/test/web/x.tsx`, and the web type check includes `extensions/coding/example/refs.ts`.
- [ ] #11 The documentation states the group folder rules. Check: read the documents: `docs/extensions/places.md` states the group folder rule, the extension files, one level, the folder name as the name, the duplicate rule (first by relative path string order, with a notice), the extra tsconfig `paths` location for a grouped built-in, and the default check list over group folders; `docs/extensions/contracts.md` states how `@ultimate/ext/<name>/<file>` resolves to the extension's folder, that a built-in folder wins first, and that the contract shapes cover extension folders at both depths; `docs/extensions/server.md` and `AGENTS.md` state that the scan rule is shared from `lib/` and the manager is the one runtime owner; `extensions/README.md` states that an extension folder may sit in one group folder and its folder name is still its name; `docs/testing.md` states the suite and contract-file patterns at both depths.
- [ ] #12 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Ultimate finds an extension only as a direct child folder of an `extensions/` folder: built-in `extensions/`, `~/.ultimate/extensions/` or `<project>/.ultimate/extensions/`. The folder name is the extension name. To group extensions by purpose, such as `coding` or `utility`, the person or an agent cannot use folders.

**Why:** "I can organize or you can organize extensions by folder. So for example, under the extension folder you might have coding extensions, utility extensions, code extensions that gives more organization." Success: an extension in a group folder has the same name, settings, imports and reloads as one in the `extensions/` folder.

### Outcome

An extension folder can sit directly in any of the three `extensions/` folders or inside one group folder in it. Its folder name stays its name.

### Approach

In an `extensions/` folder, a child folder that holds one of the extension's files or folders (`server.ts`, `web.tsx`, `api.ts`, `refs.ts`, `ui.tsx`, `skills/` or `agents/`) is an extension, with the folder name as its name. A child folder with none of them is a group folder: the manager reads its direct children the same way and does not scan deeper. A group folder may hold other files, such as a `README.md`. The same scan runs for the built-in, user and project `extensions/` folders.

The name keeps every behavior it has today: `extensions.enable` and `extensions.disable`, the `name` in `defineExtension`, `@ultimate/ext/<name>/<file>` imports, the core tier, `defaultOff`, the tool-name rule and the replacement of a name by a later source. A project folder in a group replaces a built-in in a group or at the top of its `extensions/` folder, and the Extensions settings report it as replacing the built-in.

One folder scan in `lib/` serves the manager and the tools that find extension folders without a server: Vite name resolution, lint, `pnpm deps` and `scripts/check-extension.ts`. The manager stays the only runtime owner of the extension list, its settings and its watchers.

If two folders of one source have the same folder name, the first in plain string order of its path relative to `extensions/` loads, and a diagnostic notice names both folders.

`tsconfig.json` and `tsconfig.web.json` map `@ultimate/ext/*` to `./extensions/*`, and `paths` accepts one `*` only, so a group folder under the built-in `extensions/` needs one extra location in both files. No group exists yet, so `docs/extensions/places.md` states the location to add when a built-in moves into a group. The test and lint patterns in `vite.config.ts`, `test/e2e/vitest.config.ts` and the tsconfig files match files at both depths.

```
extensions/
  tool/         extension tool
  coding/       group folder: only a README.md and folders
    messages/   extension messages
```

### Scope

**Size:** one branch.

**Non-goals:**
- Do not move any existing extension folder into a group folder. Group names are the user's choice.
- Do not scan past one group level. A folder inside a group without extension files is not an extension and gives no notice.
- Do not change package discovery: `packages` and `ultimate.extensions` already list folders by path or glob and use the base folder name.
- Do not change extension names, settings keys or import names.
- Do not add a setting, marker file or manifest for group folders.

**Files:**
- `server/`: discovery, the extension manager and name resolution.
- `lib/`: the one folder scan rule shared by the manager and the tools without a server, and the name lookup.
- `lint/ultimate.ts`: the extension rules for folders at both depths.
- `scripts/` (`deps.ts`, `check-extension.ts`): grouped extension folders for the dependency graph and the default check list.
- `vite.config.ts`, `test/e2e/vitest.config.ts`, `tsconfig.json`, `tsconfig.web.json`: include and exclude patterns for files at both depths.
- `docs/extensions/` (`places.md`, `contracts.md`, `server.md`), `extensions/README.md`, `docs/testing.md`, `AGENTS.md`: the group folder rule, the name rule, the duplicate rule, the shared scan rule, the tsconfig location and the suite patterns.

### Decisions

1. An extension in a group has its folder name as its name; settings, imports and `defineExtension` stay as they are. [user] Rejected: the path from `extensions/` as the name, because moving a folder would rename the extension and `docs/extensions/contracts.md` states that a name does not depend on where the folder is.
2. Discovery tells a group folder from an extension by its contents: a folder with extension files is an extension; a folder with none is a group. [user] Rejected: a marker file in each group folder, because each group would need an extra file; rejected: a settings list, because the folder tree would no longer show the groups.
3. One folder scan rule in `lib/` serves the manager and the tools without a server; the manager stays the one runtime owner of the extension list, settings and watchers. [user] Rejected: a committed index of extension folders, because every folder move would update it and no checked tool keeps such an index. `docs/extensions/server.md` and `AGENTS.md` state the shared rule.

### Choices I made

- One group level: Pi and Nuxt stop at one level; a deeper layout can use a package manifest (`ultimate.extensions`).
- The extension files for the check are `server.ts`, `web.tsx`, `api.ts`, `refs.ts`, `ui.tsx`, `skills/` and `agents/`: the extension guide lists these, and a group folder may hold a `README.md`.
- A duplicate folder name in one source: the first in relative path string order loads and a notice names both folders, like the tool-name clash rule; Homebrew also keeps the first.
- The duplicate-name check reads `server.system().extensionDiagnostics`: the notice reaches the user only through the manager.
- A grouped built-in needs one extra `@ultimate/ext/*` location in both tsconfig files; `paths` accepts one `*`, and no group exists yet, so `docs/extensions/places.md` states the step.
<!-- SECTION:PLAN:END -->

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

Refinement in progress, #287886.

Refinement review report (independent refinement-review subagent). Five minor findings, two documentation gaps and three excess-detail findings; all resolved.
- Criterion 11 names the statement each document holds and the old sentences that become false (places.md check-list path and discovery text, contracts.md import table and contract-shape text, server.md manager paragraph, extensions/README.md folder text, testing.md suite patterns, AGENTS.md owner line). Draft fix.
- Criterion 10 adds the exclusions: grouped e2e tests stay out of the fast suite and the real-wait lint rule. Draft fix.
- Criterion 9 names the folder-list function the script calls, so a fast test can prove the default list. Draft fix.
- Criterion 3 keeps the manager harness and names the channel server.system().extensionDiagnostics, because the notice reaches the user only through the manager. Settled as a choice I made.
- Criterion 8 points process.cwd at the temp root and covers extensions/ and .ultimate/extensions/; the Files line names both. Draft fix.
- Documentation gap: the one-owner rule in docs/extensions/server.md and AGENTS.md. User chose the shared scan (option a); Files adds AGENTS.md and criterion 11 names the new wording. Resolved by user decision.
- Documentation gap: the duplicate-name precedence rule. docs/extensions/places.md and criterion 11 now state it. Draft fix.
- Duplicate order is defined as the plain string order of the path relative to extensions/; criterion 3 uses one top-level and one grouped folder. Draft fix.
- Add and remove while running: criterion 6 covers a new grouped folder loading, a changed file reloading, a test file not reloading, disable by name, and a removed folder unloading. Draft fix.
- A grouped test/ folder adds no dependency edge: criterion 7 covers it. Draft fix.
- Removed the implementation sentence from the Approach, the per-file duties from Files, and the Choices that repeated the Approach or Non-goals. Draft fix.

Approved by the user on 2026-12-18 in #287886.

Rejected: the path from `extensions/` as the extension name: moving a folder would rename the extension, and `docs/extensions/contracts.md` states that a name does not depend on where the folder is.
Rejected: a marker file in each group folder: every group would need an extra file.
Rejected: a settings list of group folders: the folder tree would no longer show the groups.
Rejected: a committed index of extension folders: every folder move would update it, and no checked tool keeps such an index.

Refinement review (independent refinement-review subagent):
- Criterion 11 named no expected content: fixed; it names the statement each document holds and the old sentences that become false.
- Criterion 10 checked inclusion only: fixed; it adds the exclusions for grouped e2e tests in the fast suite and the real-wait lint rule, and the tsconfig patterns.
- Criterion 9 could not call the script at import: fixed; it names the folder-list function the script calls, and the fast test calls that function.
- Criterion 3 used the harness for discovery: settled; the test stays in the manager harness and reads `server.system().extensionDiagnostics` because the notice is visible only through the manager.
- Criterion 8 lint tests needed a working directory: fixed; the check points `process.cwd` at the temp root and covers `extensions/` and `.ultimate/extensions/`.
- Documentation gap, the one-owner rule in `server.md` and `AGENTS.md`: the user chose the shared scan rule in `lib/`; Files adds `AGENTS.md` and criterion 11 names the new wording.
- Documentation gap, the duplicate-name rule: fixed; `docs/extensions/places.md` and criterion 11 state it.
- Duplicate order undefined: fixed; plain string order of the path relative to `extensions/`, and criterion 3 uses a top-level and a grouped folder.
- Add and remove while running: fixed; criterion 6 covers a new grouped folder loading and a removed folder unloading.
- Grouped test folder at depth: fixed; criterion 6 checks that a test file does not reload the extension, and criterion 7 checks that tests add no dependency edge.
- Excess detail: fixed; removed the implementation sentence from the Approach, the per-file duties from Files, and the Choices that repeated the Approach or Non-goals.

Documentation check: every lasting decision is in the Files list with criterion 11; none can be true before the implementation, so this branch lands no document.
<!-- SECTION:NOTES:END -->

---
id: ULT-159
title: Discover local packages again while the server runs
status: Done
assignee: []
created_date: '2026-12-18T00:52:14Z'
updated_date: '2026-12-21T08:24:00Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 While the manager runs, a folder added to a local package that its `ultimate.extensions` patterns match loads as a new extension, and an extension that was already loaded keeps its `loadedAt`. Check: one fast test in the extension harness with `watchSources: true`, a local package in user settings whose `package.json` has `ultimate.extensions: ["./*/*"]`, and no `coding/` folder at start: create `coding/tool/server.ts` with an action that returns a value; wait with `until` until `tool` is in the extension list at `coding/tool`, the action returns the value, and the `loadedAt` of an unchanged extension is the same.
- [x] #2 While the manager runs, removing an extension folder from a local package unloads that extension. Check: one fast test in the extension harness with `watchSources: true`: start with `coding/tool/server.ts` loaded and its action working; remove the folder; wait with `until` until `tool` is absent from the extension list and its action is absent.
- [x] #3 While the manager runs, a change to a local package's `package.json` applies its new `ultimate.extensions` patterns: a newly matched extension loads, a folder that no longer matches unloads, and a folder that still matches keeps its `loadedAt`. Check: one fast test in the extension harness with `watchSources: true`: start with `["./coding/*"]`, `coding/kept/server.ts` and `coding/dropped/server.ts` loaded; create `utility/new/server.ts` and write `package.json` with `["./coding/kept", "./utility/*"]`; wait until `new` is loaded and its action works, `dropped` is absent from the extension list and its action is absent, and `kept` has the same `loadedAt`.
- [x] #4 A pattern in `ultimate.extensions` does not match a folder inside the package's `node_modules/`. Check: one fast test over package folder discovery with a temp package whose `package.json` has `ultimate.extensions: ["./*/*"]` with folders `coding/tool` and `node_modules/dep/lib`: the result holds `coding/tool` and not `node_modules/dep`.
- [x] #5 An exact path in `ultimate.extensions` still finds a folder inside the package's `node_modules/`. Check: one fast regression test over package folder discovery with a temp package whose `package.json` names `node_modules/ext-one/extensions/one` and `../ext-one/extensions/one`, where only the first exists: the result holds the first path; the same test passes on the base and the tip.
- [x] #6 A folder added to a local package or a change to its `package.json` does not run the package's dependency install. Check: one fast test with the dependency command mocked, `watchSources: true`, and a local package whose `package.json` has a dependency and whose `node_modules/` folder is removed after start: add a folder and change `package.json`; the new extension loads and the command is not called.
- [x] #7 Two package folders of one scope with the same extension name load one extension from the later folder and a diagnostic that names both folders. Check: one fast test in the extension harness with two local packages in user settings that both give `tool`: the extension list has one `tool` at the second package's path, its action returns the second package's value, and `server.system().extensionDiagnostics` has a message that contains both folder paths.
- [x] #8 A project package with the same extension name as a user package replaces it without a duplicate diagnostic. Check: one fast regression test in the extension harness with a trusted project package and a user package that both give `tool`: `tool` loads from the project package, and `server.system().extensionDiagnostics` has no message that names both package folders; the same test passes on the base and the tip.
- [x] #9 The shared scan in `lib/` lists the extension folders of an `extensions/` folder: each direct child folder or symlink to a folder, with its name and path, and marks the core tier from its `api.ts`; a file is not an extension folder. Check: one fast test over a temp `extensions/` folder with a folder that holds a core `api.ts`, a symlinked folder and a file: the scan returns the two folders by name and path and marks only the core one.
- [x] #10 The extension manager, Vite name resolution, lint, `pnpm deps` and `scripts/check-extension.ts` use the shared scan for the `extensions/` folder rule. Check: read the imports in `server/discovery.ts`, `server/vite-names.ts`, `lint/ultimate.ts`, `scripts/deps.ts` and `scripts/check-extension.ts`: each calls the scan from `lib/` for the extension folder or core tier decision.
- [x] #11 `scripts/check-extension.ts` takes each folder directly in `.ultimate/extensions/` as its default list. Check: one fast test calls the script's folder-list function for a temp project with `.ultimate/extensions/tool/server.ts` and `.ultimate/extensions/notes/README.md`: the list holds `tool` and `notes`.
- [x] #12 On a flat `extensions/` folder the dependency graph, name resolution and lint keep their results: `pnpm deps` gives one entry per folder with its core tier, `@ultimate/ext/<name>/<file>` resolves to the built-in folder first, and lint reports an import that leaves an extension folder with its name and reads the core tier from its `api.ts`. Check: the fast tests for `extensionGraph`, `resolveModuleName` and the lint extension rules pass unchanged on the base and the tip.
- [x] #13 `docs/extensions/places.md` states the package grouping rules: the example package with `ultimate.extensions: ["./*/*"]`, `coding/tool` and `utility/notes`, kept outside `~/.ultimate/extensions/` and why; a pattern skips folders inside `node_modules/` while an exact path can name one; a folder added or removed in a local package or a change to its `package.json` runs discovery again while the server runs; and two package folders of one scope with the same extension name keep the later folder and show a notice that names both. Check: read the Packages section of `docs/extensions/places.md`.
- [x] #14 `docs/architecture/core-and-extensions.md` states that the extension folder scan rule lives in `lib/` and serves both the extension manager and the tools that read extension folders without a server, with the reason, and that the manager stays the one runtime owner of the extension list, settings and watchers. Check: read the page; it holds that boundary and its reason.
- [x] #15 `docs/extensions/server.md` and `AGENTS.md` state that the extension folder scan rule is shared from `lib/` and that the manager is the one runtime owner of the extension list, settings and watchers. Check: read the Extension manager section of `docs/extensions/server.md` and the extension manager line of `AGENTS.md`.
- [x] #16 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A local package listed in `packages` can group extension folders with patterns in `ultimate.extensions`:

```
my-packages/          local package listed in "packages"
  package.json        {"ultimate": {"extensions": ["./*/*"]}}
  coding/tool/        extension "tool"
  utility/notes/      extension "notes"
```

The manager reads the package's `package.json` and its folders at start, on a settings change and on a reload. It watches only the extension folders that it found in the package. A folder added to the package, a folder removed from it, or a change to its `package.json` applies only at the next reload or restart. Two package folders of one scope with the same extension name also resolve to the later folder with no message.

**Why:** "It might be that we need to run the discovery on the packages, so reload discovery on the packages." "Create that shared discovery manager that has the current behavior and add discovery to folder packages." Success: a local package groups extension folders, and a change to its folders or its `package.json` applies while the server runs, as it does for an `extensions/` folder.

### Outcome

The extension manager watches each local package folder and runs discovery again when a folder is added or removed or its `package.json` changes. A duplicate extension name in packages of one scope keeps the later folder and shows a notice that names both folders. One folder scan in `lib/` serves the manager and the tools that read `extensions/` folders without a server.

### Approach

The manager adds the root folder of each installed local package to Vite's file watcher. That watcher is recursive, so it sees a folder added inside a group folder, and it ignores `node_modules/`. A structure event under a local package root, or a change to its `package.json`, runs discovery again. Discovery already reads `package.json` and the package's folders on each run, so the new patterns apply, new extensions load and removed extensions unload. Installed npm and Git packages stay unwatched. A package or folder change does not run the dependency install again; install stays at start and on a settings change.

Package folder matching skips a pattern match inside the package's `node_modules/`, so the grouping pattern `./*/*` does not list a dependency as an extension. An exact path can still name a folder inside `node_modules/`, as a template package does.

The duplicate check sits where discovery adds the folders of packages in one scope. The notice goes into the manager diagnostics, like the package failure notices.

The shared scan is a module in `lib/`. It gives the extension folders of an `extensions/` folder with today's flat rule: each direct child folder or symlink to a folder, named by its folder name; files are not extension folders. It also reads the core tier from `api.ts`. The manager, Vite name resolution, lint, `pnpm deps` and `scripts/check-extension.ts` call it. The manager stays the only runtime owner of the extension list, settings and watchers.

`docs/extensions/places.md` gets the package grouping example and the warning about `~/.ultimate/extensions/`. `docs/architecture/core-and-extensions.md`, `docs/extensions/server.md` and `AGENTS.md` state the shared scan boundary, its reason and the manager ownership.

### Scope

**Size:** one branch.

**Non-goals:**
- Do not change how `ultimate.extensions`, a package's `extensions/` folder or a settings entry's `extensions` patterns list folders, other than skipping pattern matches inside `node_modules/`.
- Do not install, update or fetch package dependencies when a folder or `package.json` changes; install stays at start and on a settings change.
- Do not watch installed npm and Git package folders, or folders outside a local package root that a pattern names.
- Do not change the precedence across sources: a later source replaces an earlier one, and a folder in an `extensions/` folder still wins over a package folder of the same scope, with no duplicate notice.
- Do not add group folders to the `extensions/` folders; ULT-155 owns that on top of the shared scan.
- Do not change extension names, settings keys or import names.

**Files:**
- `server/`: local package watching, discovery and duplicate notices, package folder matching, Vite name resolution.
- `lib/`: the one extension folder scan.
- `lint/ultimate.ts`: reads the scan.
- `scripts/` (`deps.ts`, `check-extension.ts`): read the scan.
- `docs/extensions/places.md`: the package grouping example and warning, package rediscovery, duplicate notice, `node_modules/` rule.
- `docs/architecture/core-and-extensions.md`: the shared folder scan boundary and its reason.
- `docs/extensions/server.md`: the shared scan and the manager ownership.
- `AGENTS.md`: the shared scan and the manager ownership.

**Related tasks:**
- ULT-155 "Discover extensions in subfolders": adds group folders to the `extensions/` folders and extends the shared scan in `lib/`. No dependency: this task works with today's flat rule alone.

### Decisions

1. Discover a local package again while the server runs, when a folder is added or removed or its `package.json` changes. [user]
2. Show a notice for a duplicate extension name in packages of one scope. [user]
3. Document how to group extensions with a package, with the package kept outside `~/.ultimate/extensions/`. [user]
4. Share one extension folder scan in `lib/`, as Decision 3 of ULT-155 describes, for the tools that read `extensions/` folders without a server. [user]
5. A duplicate name in packages of one scope keeps the later folder as the winner, and the notice names both folders: the packages list and its patterns set that order, as the precedence table states. [user]
6. Package folder discovery ignores a pattern match inside `node_modules/`, so `./*/*` does not list a dependency folder as an extension. [user]
7. Record the shared scan boundary and its reason in `docs/architecture/core-and-extensions.md`, as well as in `docs/extensions/server.md` and `AGENTS.md`. [user]

### Choices I made

- The `node_modules/` skip applies to pattern matches only: an exact path entry can still find a folder below `node_modules/`, which the template package example and its test use.
- A `package.json` change runs discovery again, not the dependency install: the install stays at start and on a settings change.
- Discovery after a package change reloads only the extensions whose name, path or target changed, as a settings change does; untouched facets stay loaded.
- The duplicate notice is a manager diagnostic message, like the package failure messages.
- The shared scan covers the `extensions/` folder rule and the core tier from `api.ts`; it does not cover package patterns, because the tools do not read packages and package patterns follow Pi's rules.
- The scan includes a symlink to a folder, as the manager does today; `pnpm deps` will then include a symlinked built-in extension folder.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-21 in #294702.

Rejected: documenting only the node_modules pattern caveat: the user chose to ignore folders inside node_modules/ during discovery as well.

Refinement review (independent refinement-review subagent on the draft):
- Criterion 3 did not prove that the unloaded extension's action is gone: fixed; criterion 3 checks that the action of `dropped` is absent.
- No check proved that a package folder or `package.json` change skips the dependency install: fixed; criterion 6 mocks the dependency command and checks that it is not called.
- The duplicate-notice choice claimed a notice event, but the criterion checked only the diagnostic: fixed; the choice now states that the duplicate notice is a manager diagnostic message, and criterion 7 checks it.
- Criterion 16 asks for a review record against the submitted tip, while a task-note commit makes a new tip: no change; criterion 16 is the standard word-for-word criterion from the refine-task template.
- Documentation gap, the lasting boundary between the manager and the shared scan in `docs/architecture/core-and-extensions.md`: user decision; add that page to the Files list and criterion 14.

Documentation check: package grouping, the `node_modules/` rule, live rediscovery and the duplicate notice are in `docs/extensions/places.md` (criterion 13); the shared scan boundary and its reason are in `docs/architecture/core-and-extensions.md` (criterion 14); the same rule and the manager ownership are in `docs/extensions/server.md` and `AGENTS.md` (criterion 15). None can be true before the implementation, so this branch lands no document.

Implementation evidence (tip f297e8990):

Criterion 1: test/extension-package-watch.test.ts > loads a folder added to a local package while the manager runs and keeps another loaded (extensionHarness, watchSources: true, minimal root, package ultimate.extensions ['./*/*'], starts with utility/kept, adds coding/tool/server.ts, asserts tool path/action and kept loadedAt unchanged). Failed on base beeb1c3d2 (until timed out waiting for tool), passed on tip.
Criterion 2: same file > unloads an extension whose folder is removed from a local package while the manager runs. Passed on base and tip (base behavior preserved; removal now also seen through the local package root watch).
Criterion 3: same file > applies new patterns from a local package's package.json while the manager runs. Creates utility/new/server.ts, waits for its structure event, writes package.json with ['./coding/kept','./utility/*']; asserts new loaded and action works, dropped absent with action absent, kept loadedAt unchanged. Failed on base (until timed out), passed on tip.
Criterion 4: test/extension-packages.test.ts > does not match a folder inside node_modules with a manifest pattern. Failed on base (returned node_modules/dep), passed on tip.
Criterion 5: test/extension-packages.test.ts > finds an extension folder inside node_modules named by an exact path. Passed on base and tip (regression).
Criterion 6: test/extension-package-install.test.ts > does not install dependencies when a folder or manifest changes in a local package (exec mocked, node_modules removed after start, folder and package.json changed; new extension loads, command not called). Failed on base (until timed out), passed on tip.
Criterion 7: test/extension-package-watch.test.ts > keeps the later package folder for a duplicate extension name and reports both folders. Asserts one tool at second path, action returns second value, diagnostics has a message containing both folder paths. Failed on base (until timed out waiting for message), passed on tip.
Criterion 8: same file > replaces a user package extension with a project package one without a duplicate notice. Passes on base and tip; additionally asserts no diagnostics at all.
Criterion 9: test/extension-folders.test.ts > lists direct child folders and symlinked folders, and marks the core tier from api.ts (plus missing path/error tests). Failed before change (module missing), passed on tip.
Criterion 10: checked imports: server/discovery.ts imports extensionFolders/isCoreExtension from ../lib/extension-folders.ts; server/vite-names.ts imports extensionFolderPath; lint/ultimate.ts imports extensionFolders; scripts/deps.ts imports extensionFolders; scripts/check-extension.ts imports extensionFolders. Read checked on tip.
Criterion 11: test/check-extension.test.ts > defaults to each folder directly in the project's .ultimate/extensions/ folder (calls projectExtensionFolders on temp project with tool/server.ts and notes/README.md; expects notes and tool). Failed before change (export missing), passed on tip.
Criterion 12: test/deps.test.ts, test/module-names.test.ts and test/lint-api.test.ts passed unchanged on base and tip (passed in the final tip run: 22 tests across the three files).
Criterion 13: read Packages section of docs/extensions/places.md on tip: states source-grouped example package with ultimate.extensions ['./*/*'], coding/tool and utility/notes, kept outside ~/.ultimate/extensions/ and why, pattern skips node_modules while exact path can name one, live rediscovery of local packages without install, and duplicate notice naming both folders.
Criterion 14: read docs/architecture/core-and-extensions.md section One extension folder scan: rule lives in lib/extension-folders.ts, serves manager and server-less tools (Vite names, lint, deps, check-extension), gives the agreement reason, and states manager ownership of list, settings and watches.
Criterion 15: read docs/extensions/server.md Extension manager section and AGENTS.md extension manager line: both state shared lib/extension-folders.ts scan and manager as one runtime owner of extension list, settings and watches.
Criterion 16: pending code review.

Checks on tip: pnpm exec vp check --no-fmt on all changed source and test files passed (lint, type check); targeted fast tests: pnpm test test/deps.test.ts test/module-names.test.ts test/lint-api.test.ts test/extension-packages.test.ts test/extension-folders.test.ts test/check-extension.test.ts test/extension-discovery.test.ts test/extension-reload.test.ts test/extension-package-watch.test.ts test/extension-package-install.test.ts passed (51 tests); extension-enablement -t 'declares the core tier|replacement of a core built-in core' passed (2 tests); server-reload -t 'drops a linked extension' passed. Mutation summaries are in commit f297e8990; server/discovery.ts has 2 equivalent survivors at 107 and 116 proved by hand (each exact mutant applied, test/extension-discovery.test.ts passed, because add() is idempotent for already scanned folders and only skips repeated idempotent calls).

Drift/differences from plan: extracted pure reload and local-package matching helpers to server/extension-reload.ts (within server/ Files area) and added a watchExtensions test helper in test/extension-harness.ts to await structure events deterministically. No scope change.

Final implementation evidence after review rounds (code tip bbeb107d0):

Corrections to earlier notes: server/discovery.ts and server/extensions.ts final mutation targets are complete except the recorded timeouts (all timeout mutants leave watcher until waits unsatisfied and are detected at timeoutMS 10000); lib/extension-folders.ts, scripts/deps.ts, scripts/check-extension.ts, lint/ultimate.ts, server/extension-packages.ts and server/vite-names.ts each passed 100% killed mutation runs; server/extension-reload.ts passed 40 killed (p176); server/extensions.ts repaired lines 1313-1316 survivors were eliminated by restoring the base lines unchanged and moving package discovery into the new packageFile branch; p187 completed 23 mutants on server/extensions.ts:928-934 and 1319-1330 with 17 timeout, 3 killed, 3 survived, and all three survivors were dispositioned: 932:10 true fails the two-ordering nested-edit test applied by hand (exit 1), 932:20 >= passed the same test and is equivalent because two distinct extension folder paths prefixing the same file path cannot have equal length, and 1319:9 packageFile true passed tests and is now killed by the added non-package test-folder notification test (applied by hand, test failed expected false received true).

Criterion 1-8 tests on tip: pnpm test test/extension-package-watch.test.ts test/extension-package-install.test.ts test/extension-packages.test.ts etc all pass; final combined 10-file fast run passed 60 tests. Criterion 8 regression passes base and tip. Criterion 9-11 shared scan/check-extension tests pass tip (new module/export cannot run on base). Criterion 12 dependency graph, resolveModuleName and lint extension tests passed on base beeb1c3d2 (32 tests across deps/module-names/lint-api/extension-packages) and on tip (60-test final combined run includes them). Criterion 13-15 docs read as recorded above. Criterion 16 final review approved below.

Final tip checks: pnpm exec vp check --no-fmt on all changed source and test files passed (lint, types); pnpm test with the 10 fast test files passed 60 tests; pnpm test test/extension-package-watch.test.ts passed 14 tests; pnpm test test/extension-reload.test.ts passed 2 tests; pnpm test:e2e test/e2e/check-extension.test.ts passed 1 test. Base manifest-pattern comparison: the manifest-only test failed on beeb1c3d2 at until line 238 (Timed out), and the two-ordering nested edit test failed on earlier first-match code 8fbb97b39 at until line 361 (Timed out); both pass on tip.

Review, #347143, range beeb1c3d2..f297e8990: NEEDS CHANGES
- [P1] One bad extension stopped discovery for all: fixed in a5ccd6179 with per-entry scan errors and error records; regression tests added.
- [P2] Nested folder inside existing extension not discovered: fixed across a5ccd6179..e1c1d08fd with package structure discovery before test exclusion and most-specific folderOf; tests added.
- [P2] Base/tip and mutation evidence incomplete: fixed across a5ccd6179..bbeb107d0 with corrected base/tip runs, exact survivor proofs and completed mutation runs.
- [P2] Manifest-pattern test lacked base failure: fixed by runnable manifest-only test failing on base and passing tip.
- [P2] Static-mutant evidence one-sided: fixed by naming pnpm test:e2e test/e2e/check-extension.test.ts direct invocation plus test/check-extension.test.ts import test.
Review follow-up, #347143, range f297e8990..a5ccd6179: NEEDS CHANGES; all findings fixed in a5ccd6179..bbeb107d0.
Review follow-up, #347143, range a5ccd6179..8fbb97b39: NEEDS CHANGES; nested test-folder structure events and test attribution fixed in 14e3795f4 and bbeb107d0.
Review follow-up, #347143, range 8fbb97b39..14e3795f4: NEEDS CHANGES; ordering test and parent test-folder reload fixed in e1c1d08fd; remaining packageFile survivor verified killed in bbeb107d0.
Review follow-up, #347143, range 14e3795f4..e1c1d08fd: NEEDS CHANGES only for packageFile true survivor observable notification; fixed in bbeb107d0 with test 'emits no extension change for structure events under a non-package extension test folder' and hand-applied mutant failure.
Review follow-up, #347143, range e1c1d08fd..bbeb107d0: APPROVED. Whole reviewed range beeb1c3d2..bbeb107d0. Decisions: none.

Review follow-up, #347143, range bbeb107d0..e3cf5a89b: APPROVED (formatting only; no logic change). Whole reviewed range beeb1c3d2..e3cf5a89b. Checks after formatting on e3cf5a89b: pnpm exec vp check --fix passed formatting, lint and types on the 9 changed files; pnpm test on the 10 fast test files passed 60 tests. Decisions: none.

Review follow-up, #347143, range e3cf5a89b..5848dd0b2: APPROVED (test-only watcher emit change to remove OS-watcher timing under lander load; whole range beeb1c3d2..5848dd0b2). Checks on 5848dd0b2: pnpm exec vp check --fix passed on test/extension-package-watch.test.ts; test/extension-package-watch.test.ts 14 tests passed. The unrelated flaky test extensions/cloud/test/cloud-snapshot.test.ts 'stores only ciphertext in R2' passed locally on rerun (11 tests file, targeted 1 test passed). Decisions: none.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-21T06:40:58Z

---

Landing audit #347998 checked bbeb107: passed.
- Criterion 1: met. The test 'loads a folder added to a local package while the manager runs and keeps another loaded' in test/extension-package-watch.test.ts uses watchSources: true and package ultimate.extensions ['./*/*'], waits with until for tool at coding/tool, checks the action value and the unchanged kept loadedAt. The notes record it failed on base beeb1c3d2 and passes in the tip 60-test fast run.
- Criterion 2: met. The test 'unloads an extension whose folder is removed from a local package while the manager runs' removes the folder and waits until tool is absent from the list and its action is undefined. The notes record it passes on base and tip.
- Criterion 3: met. The test 'applies new patterns from a local package's package.json while the manager runs' starts with ['./coding/*'], writes package.json with ['./coding/kept', './utility/*'], and checks new loads with its action, dropped is absent with its action absent, and kept keeps loadedAt. The notes record it failed on base and passes on the tip.
- Criterion 4: met. The test 'does not match a folder inside node_modules with a manifest pattern' in test/extension-packages.test.ts gives only coding/tool. The notes record it failed on base beeb1c3d2 and passes on the tip.
- Criterion 5: met. The test 'finds an extension folder inside node_modules named by an exact path' uses the two paths of the criterion and passes on base and tip, as the notes record.
- Criterion 6: met. The test 'does not install dependencies when a folder or manifest changes in a local package' in test/extension-package-install.test.ts mocks exec, uses watchSources: true, removes node_modules, adds a folder and changes package.json, and asserts the extension loads and the command is not called. The notes record it failed on base and passes on the tip.
- Criterion 7: met. The test 'keeps the later package folder for a duplicate extension name and reports both folders' asserts one tool at the second folder, its action value and a diagnostic message with both folder paths. The notes record it failed on base and passes on the tip.
- Criterion 8: met. The test 'replaces a user package extension with a project package one without a duplicate notice' asserts the project folder wins and no diagnostic names both folders. The notes record it passes on base and tip.
- Criterion 9: met. The test 'lists direct child folders and symlinked folders, and marks the core tier from api.ts' in test/extension-folders.test.ts covers a core api.ts folder, a symlink to a folder, a file and a symlink to a file, and passes on the tip.
- Criterion 10: met. On the tip, server/discovery.ts, server/vite-names.ts, lint/ultimate.ts, scripts/deps.ts and scripts/check-extension.ts import extensionFolders, isCoreExtension or extensionFolderPath from lib/extension-folders.ts and use it for the folder or core tier decision.
- Criterion 11: met. The test 'defaults to each folder directly in the project's .ultimate/extensions/ folder' in test/check-extension.test.ts calls projectExtensionFolders on a temp project with tool/server.ts, notes/README.md and a top-level file, and expects notes and tool. It passes on the tip.
- Criterion 12: met. test/deps.test.ts, test/module-names.test.ts and test/lint-api.test.ts are unchanged in the diff. The notes record them passing on base beeb1c3d2 (32 tests across four files) and inside the 60-test run on the tip.
- Criterion 13: met. On the tip I read the Packages and Group extensions parts of docs/extensions/places.md: they hold the example package with ultimate.extensions ['./*/*'], coding/tool and utility/notes, the rule to keep it outside ~/.ultimate/extensions/ and why, the node_modules skip for globs with exact paths still allowed, live rediscovery without another install, and the duplicate notice that names both folders.
- Criterion 14: met. On the tip I read docs/architecture/core-and-extensions.md section One extension folder scan: the rule lives in lib/extension-folders.ts, the manager and the server-less tools use it, it gives the agreement reason, and the manager stays the one runtime owner of the list, settings and watches.
- Criterion 15: met. On the tip I read the Extension manager section of docs/extensions/server.md and the extension manager line of AGENTS.md: both state the shared lib/extension-folders.ts scan and the manager as the one runtime owner of the extension list, settings and watches.
- Criterion 16: met. Review #347143 covers beeb1c3d2..f297e8990 and its follow-ups cover to the submitted tip bbeb107d0 (APPROVED). Each P1 and P2 finding has a fix in a commit inside ulti-agent-main..bbeb107d0 or a hand-applied proof recorded in the notes. No P0 to P2 finding is open.

---

author: landing-audit
created: 2026-12-21T06:48:14Z

---

Landing audit #347998 checked e3cf5a8: passed.
- Criterion 1: met. Audit of bbeb107d0 checked this criterion. The only commit since then, e3cf5a89b, only reformats test files and changes no assertion; the notes record the 10 fast test files passing 60 tests on e3cf5a89b.
- Criterion 2: met. Audit of bbeb107d0 checked this criterion. e3cf5a89b only reformats the watch test file, so the folder-removal test is unchanged in behaviour and passes in the tip run.
- Criterion 3: met. Audit of bbeb107d0 checked this criterion. e3cf5a89b only reformats the manifest-pattern test, so its assertions are the same and it passes in the tip run.
- Criterion 4: met. Audit of bbeb107d0 checked this criterion. e3cf5a89b only reformats test/extension-packages.test.ts; the node_modules pattern test is unchanged in behaviour and passes on the tip.
- Criterion 5: met. Audit of bbeb107d0 checked this criterion. e3cf5a89b only reformats the exact node_modules path test; it still passes on base and tip.
- Criterion 6: met. Audit of bbeb107d0 checked this criterion. e3cf5a89b only reformats test/extension-package-install.test.ts; the mocked exec and manifest change assertions are the same and pass on the tip.
- Criterion 7: met. Audit of bbeb107d0 checked this criterion. e3cf5a89b only reformats test/extension-package-watch.test.ts; the duplicate notice test is unchanged and passes on the tip.
- Criterion 8: met. Audit of bbeb107d0 checked this criterion. e3cf5a89b only reformats the project replacement test; it is unchanged and passes on base and tip.
- Criterion 9: met. Audit of bbeb107d0 checked this criterion. e3cf5a89b only reflows one import line in test/extension-folders.test.ts; the scan test is unchanged and passes on the tip.
- Criterion 10: met. Audit of bbeb107d0 checked this criterion. e3cf5a89b has no non-whitespace change in scripts/check-extension.ts, server/discovery.ts, server/vite-names.ts, lint/ultimate.ts or scripts/deps.ts, so the shared scan imports are the same.
- Criterion 11: met. Audit of bbeb107d0 checked this criterion. test/check-extension.test.ts did not change in e3cf5a89b and the 10 fast test files pass on the tip.
- Criterion 12: met. Audit of bbeb107d0 checked this criterion. test/deps.test.ts, test/module-names.test.ts and test/lint-api.test.ts do not change in e3cf5a89b; the notes record the base run and the tip 60-test run.
- Criterion 13: met. Audit of bbeb107d0 read the Packages and Group extensions parts of docs/extensions/places.md. e3cf5a89b does not change that file.
- Criterion 14: met. Audit of bbeb107d0 read the One extension folder scan section of docs/architecture/core-and-extensions.md. e3cf5a89b does not change that file.
- Criterion 15: met. Audit of bbeb107d0 read the Extension manager section of docs/extensions/server.md and the extension manager line of AGENTS.md. e3cf5a89b does not change those files.
- Criterion 16: met. The new Review follow-up #347143, range bbeb107d0..e3cf5a89b, is APPROVED and extends the reviewed range to the submitted tip e3cf5a89b. The earlier P1 and P2 findings are fixed in commits inside ulti-agent-main..e3cf5a89b, and no P0 to P2 finding is open.

---

author: landing-audit
created: 2026-12-21T08:17:06Z

---

Landing audit #347998 checked 5848dd0: passed.
- Criterion 1: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 changes only the sibling-prefix test, so the folder-added test and its evidence are unchanged; the notes record the watcher test file passing 14 tests on the tip.
- Criterion 2: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 changes only the sibling-prefix test; the folder-removal test is unchanged and passes on the tip.
- Criterion 3: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 changes only the sibling-prefix test; the package.json pattern test is unchanged and passes on the tip.
- Criterion 4: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 does not change test/extension-packages.test.ts; the node_modules pattern test is unchanged.
- Criterion 5: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 does not change test/extension-packages.test.ts; the exact node_modules path test is unchanged.
- Criterion 6: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 does not change test/extension-package-install.test.ts; the mocked exec test is unchanged.
- Criterion 7: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 changes only the sibling-prefix test; the duplicate notice test is unchanged and passes in the tip run of the file.
- Criterion 8: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 changes only the sibling-prefix test; the project replacement test is unchanged.
- Criterion 9: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 does not change test/extension-folders.test.ts; the shared scan test is unchanged.
- Criterion 10: met. Audit of e3cf5a89b read the imports on that tip. 5848dd0b2 changes no source file, so server/discovery.ts, server/vite-names.ts, lint/ultimate.ts, scripts/deps.ts and scripts/check-extension.ts still import the shared scan from lib/extension-folders.ts.
- Criterion 11: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 does not change test/check-extension.test.ts.
- Criterion 12: met. Audit of e3cf5a89b checked this criterion. 5848dd0b2 does not change test/deps.test.ts, test/module-names.test.ts or test/lint-api.test.ts or any source they cover.
- Criterion 13: met. Audit of e3cf5a89b read the Packages and Group extensions parts of docs/extensions/places.md. 5848dd0b2 does not change that file.
- Criterion 14: met. Audit of e3cf5a89b read the One extension folder scan section of docs/architecture/core-and-extensions.md. 5848dd0b2 does not change that file.
- Criterion 15: met. Audit of e3cf5a89b read the Extension manager section of docs/extensions/server.md and the extension manager line of AGENTS.md. 5848dd0b2 does not change those files.
- Criterion 16: met. The new Review follow-up #347143, range e3cf5a89b..5848dd0b2, is APPROVED and extends the reviewed range to the submitted tip 5848dd0b2. The earlier P1 and P2 findings are fixed in commits inside ulti-agent-main..5848dd0b2, and no P0 to P2 finding is open.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 5da10b62ede1e5749985eb0ece6ecd905e084b45 on ulti-agent-main (#24069), 9 commits.

The change watches each local package root and runs discovery again when a folder or its package.json changes, without another dependency install. Pattern matches inside node_modules are skipped while exact paths still find them, a duplicate extension name in one scope keeps the later folder and reports both folders, and one folder scan in lib/extension-folders.ts serves the manager, Vite name resolution, lint, pnpm deps and check-extension. The new tip only makes one regression test emit its watcher event directly, the review follow-up approves it, and the branch is not landed yet.
<!-- SECTION:FINAL_SUMMARY:END -->

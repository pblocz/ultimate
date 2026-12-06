---
id: ULT-16
title: Install the dependencies of a local folder package in settings
status: Done
assignee: []
created_date: '2026-12-05T22:47:59Z'
updated_date: '2026-12-06T03:36:48Z'
labels:
  - enhancement
dependencies: []
priority: high
ordinal: 16000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user: "we can have packages as extensions in settings right?" ... "or an extra one follow the same process as the others and install if it is a package" ... "what we are going to do is change the extension behaviour so files in settings also install".

Today a settings `packages` entry of each kind is handled differently in server/extension-packages.ts: an npm: source installs into ~/.ultimate/packages/npm/ with npm install, a git: source clones and runs npm install --omit=dev when the package declares dependencies, but a local folder is only checked for existence (installPackages, the local branch). So an extension kept as a folder under ~/.ultimate/extensions, or a local folder package listed in settings, never gets its own node_modules.

That is what broke web search in this container: ddgs-search imports the npm package pythonia at runtime (extensions/ddgs-search/python.ts, import('pythonia')), the folder declares it in package.json and package-lock.json, and no script installed it. ddgs_search and ddgs_extract answered "ddgs is not available: ... Cannot find module 'pythonia'". Running npm ci by hand in the extension folder fixed it, and the next container start will lose it again.

The change: the local branch installs a package's dependencies the same way the other two do, with a lock file honoured (npm ci / pnpm install --frozen-lockfile) and the install skipped when it is already there.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A local folder entry whose `package.json` declares dependencies and that has `node_modules/` runs no command.
- [x] #2 A local folder with dependencies and `package-lock.json` installs with `npm ci`; with `pnpm-lock.yaml` it installs with `pnpm install --frozen-lockfile`; with no lock file it installs with `npm install --omit=dev --no-package-lock`.
- [x] #3 A local folder with only `devDependencies`, or with no `package.json`, runs no command.
- [x] #4 A folder that exists but whose install fails leaves the package out of the manager's list, and the notice names the source and the last lines of the output.
- [x] #5 `docs/extensions/places.md` states that a local folder package installs its dependencies, and names the Pi divergence.
- [x] #6 `pnpm check` and the focused test pass, and one real install into a temporary folder leaves `node_modules/`.
- [x] #7 If a listed local package folder is missing at discovery and later appears, Ultimate installs its runtime dependencies and loads its extensions without a settings change. This also works outside the default watch roots.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add to `server/extension-packages.ts` one decision function for a folder: the lock file picks the command, and it returns nothing when `node_modules/` exists, `package.json` is absent, or `dependencies` is empty.
2. Call it from the local branch of `installPackages` after the `existsSync` check, and let a failure reach the existing failure path (`PackageFailure`).
3. Describe the behaviour and the Pi divergence in `docs/extensions/places.md` and in the module header.
4. Cover the decisions in `test/extension-packages.test.ts`.
5. Verify: `pnpm check`, the focused test, and one real install into a temporary folder with a `package-lock.json`.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refined in #12647 before implementation.

The user's words: "we can have packages as extensions in settings right?" / "or an extra one follow the same process as the others and install if it is a package" / "what we are going to do is change the extension behaviour so files in settings also install", and later "If they get added into the list of packages, it should follow the same process as the rest."

Scope: a local folder that settings list in `packages` installs its own dependencies, like the npm and git sources do. Nothing scans `~/.ultimate/extensions/` or `<project>/.ultimate/extensions/`: the packages list is the entry point. In this container that is `"packages": ["~/ultimate/extensions/ddgs-search"]`, which installs `pythonia` and leaves the extension to load from the `extensions/` folder as today. Rejected: scanning the two extensions folders for dependencies.

Decisions:
- Skip the install when the folder has `node_modules/`. To update, delete it.
- The lock file picks the command: `package-lock.json` runs `npm ci`; `pnpm-lock.yaml` runs `pnpm install --frozen-lockfile`; no lock file runs `npm install --omit=dev --no-package-lock`, so npm writes no lock file into the folder.
- Install only when `package.json` declares `dependencies`; `devDependencies` never install, so opencode-go-usage installs nothing.
- Run at start and on a settings change, as the npm and git sources do today. No watcher logic: a package needs a settings entry.
- A failed install leaves the package out of the manager's list, as an npm or git failure does; the existing notice names the source and the last lines of the output.

Rejected: a reinstall when `package.json` or the lock file is newer than `node_modules` (`npm ci` deletes `node_modules` first, so an offline start would destroy a working tree). Rejected: an install at each start. Rejected: a fall back to npm when pnpm is absent (pi-claude-bridge needs its pnpm patches). Rejected: a skip for a folder whose real path is inside Ultimate's clone.

The limit to document: a listed folder supplies extension folders of its own only when its manifest names them (`ultimate.extensions`) or holds an `extensions/` folder. A plain folder extension added to `packages` therefore installs its dependencies and contributes no extension folders; the entry in `.ultimate/extensions/` still loads it. A folder that should be its own package needs `"ultimate": { "extensions": ["."] }` in its `package.json`.

Divergence: Pi's `docs/packages.md` says "Local packages are not installed or modified". This change is deliberate, so the header comment of `server/extension-packages.ts` and `docs/extensions/places.md` must say so.

After landing, outside this task, in the stack checkout `/repo`: add the ddgs-search entry to this container's `~/.ultimate/settings.json`, and drop `/shared/startup/30-install-pi-claude-bridge.sh` once pi-claude-bridge is listed too. Neither is part of the source change.

The user approved implementation in #12647. ULT-25 changes how skill text loads into conversations. It does not change extension package installs and is not a dependency of ULT-16.

Implementation is ready for integration on branch `ult-16-local-packages`, commit `0b24800ee6d9f48d7d75dcc838e2b9bbac029087`. `pnpm check` and all 10 focused tests passed. Real npm and pnpm installs in a temporary folder installed the runtime dependency, omitted the dev dependency, and did not write to the parent workspace. The tests also cover the failure output and retry. The docs give the settings-relative example `./extensions/my-tool`; for ddgs-search in the user settings, use `./extensions/ddgs-search` or `~/.ultimate/extensions/ddgs-search` (not `~/ultimate/...` above). Keep the task In Progress until the change lands.

The user's answer 4a to question card 68 also requires an install attempt when a listed folder first appears. This supersedes the earlier note that excluded a watch. Commit `492839ad1733396705f021e9225f12db163ca88f` uses `watchRoots` for the exact missing paths from the package list, without a scan of unlisted extension folders. The new end-to-end test passed: a listed package under a missing parent outside the watch roots appeared after start, installed its runtime dependency, and loaded without a settings change. `pnpm check`, the 10 focused tests, and real npm/pnpm smoke installs passed. The package end-to-end file had six passes and one existing test hit its 60-second limit during concurrent checks. That existing test passed on an isolated rerun without a timeout change.

Follow-up `ef46f42580c83930b053b4cbf88b5886282f2088` covers a listed folder that appears before its manifest. The manager watches the exact missing `package.json` path and still discovers conventional `extensions/` folders without a manifest. Tests cover a complete folder and a folder that appears first. `pnpm check`, all 10 focused unit tests, and all 8 package end-to-end tests passed. ULT-16 stays In Progress until integration.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 768c2baa on ulti-agent-main and restarted the host to generation 4. A local folder explicitly listed in packages installs its runtime dependencies when needed. The lock file selects npm or pnpm. An existing node_modules folder skips installation; dev dependencies are omitted. The manager reports install failures and leaves unlisted folders alone. Startup, settings changes, and the appearance of a listed folder or its manifest trigger discovery. Verification on the integrated checkout: pnpm check, all 10 package unit tests and all 8 package end-to-end tests passed. The branch also verified real npm and pnpm installs in temporary folders. No live settings changed.
<!-- SECTION:FINAL_SUMMARY:END -->

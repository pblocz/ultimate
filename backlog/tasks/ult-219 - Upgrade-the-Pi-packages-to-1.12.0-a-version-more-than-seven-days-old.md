---
id: ULT-219
title: Upgrade the Pi packages to 1.12.0, a version more than seven days old
status: Done
assignee: []
created_date: '2027-01-02T09:00:04Z'
updated_date: '2027-01-02T12:38:33Z'
labels:
  - dependencies
  - pi
dependencies: []
type: chore
ordinal: 272000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Created by the automation "Pi release check" on 2027-01-02T09:00Z, from the rule in `docs/pi-upstream.md`: use the newest release of the Pi packages that was published more than seven days ago.

Registry check on 2027-01-02T09:00Z from npm:

| Package | Pinned | Newest usable (published) | Newest (published) |
| --- | --- | --- | --- |
| `@earendil-works/chord` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-ai` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-codemode` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-coding-agent` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-durable` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-mcp` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-schema` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |

The task must compare the upstream changes between the pinned version and `1.12.0` with our patches (`patches/`, `pnpm-workspace.yaml`): see how upstream made each change and whether our patches still apply, need a rewrite, or are now upstream, and which new patches our installations need. It must then update all installations to `1.12.0`, recheck each `Pi upstream:` marker (`rg "Pi upstream:"`), and keep the checks (`pnpm check`, `pnpm test`, `scripts/pi-upstream.ts`) and the storage check in `docs/pi-upstream.md` current. The upstream repository is `github.com/earendil-works/pi`.

Earlier upgrade: ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old".
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every direct `@earendil-works` pin in `package.json` names 1.12.0, and no Pi entry in `package.json` or `pnpm-workspace.yaml` names 1.11.0. Check: `grep -n '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' package.json` prints 1.12.0 on all seven lines, and `grep -n '1\.11\.0' package.json pnpm-workspace.yaml` prints nothing.
- [x] #2 The lock file resolves the Pi packages at 1.12.0, both patches are named for 1.12.0, and a frozen install applies them. Check: `CI=true pnpm install --frozen-lockfile` exits 0; `CI=true pnpm list --depth 0` lists the seven packages at 1.12.0; `ls patches` lists `@earendil-works__chord@1.12.0.patch` and `@earendil-works__pi-durable@1.12.0.patch` with no `@1.11.0.patch`; `grep -n '@earendil-works/.*@1\.11\.0' pnpm-lock.yaml` prints nothing.
- [x] #3 The chord patch keeps numeric SGR colours in output. Check: `test/ansi-output.test.ts` passes on the 1.12.0 install with the renamed patch, and fails on a scratch 1.12.0 install without the chord patch. Record the commands and output in the task notes.
- [x] #4 The pi-durable patch keeps transactional input placement and the input provenance marker. Check: `test/pi-durable-input.test.ts` and the test `projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen` in `extensions/conversations/test/conversations.test.ts` pass with the regenerated patch, and fail on a scratch 1.12.0 install without the pi-durable patch. Record the commands and output in the task notes.
- [x] #5 The pi-durable patch keeps `Harness.hold()` and `Harness.release()` for pause. Check: `extensions/pause/test/pause.test.ts` passes with the regenerated patch, and fails on a scratch 1.12.0 install without the pi-durable patch. Record the commands and output in the task notes.
- [x] #6 The pi-durable patch keeps the `NodeExecutionEnv` `spawn` option. Check: `test/node-execution-env-spawn.test.ts` passes with the regenerated patch, and fails on a scratch 1.12.0 install without the pi-durable patch. Record the commands and output in the task notes.
- [x] #7 A compaction summary request sets no `maxTokens`, as 1.12.0 provides. Check: `test/compaction-summary.test.ts` asserts the faux model receives `options?.maxTokens === undefined`, and its name and comment no longer mention the dropped patch; the test fails on the 1.11.0 install and passes on 1.12.0 with no compaction hunk in the pi-durable patch.
- [x] #8 Every `Pi upstream:` marker for the moved packages names 1.12.0, and the marker check passes. Check: `node scripts/pi-upstream.ts` prints its checkmark line and exits 0; `rg --hidden 'Pi upstream: @earendil-works/(chord|pi-ai|pi-codemode|pi-coding-agent|pi-durable|pi-mcp|pi-schema)@1\.11\.0' --glob '!node_modules' --glob '!backlog'` prints nothing.
- [x] #9 `docs/pi-upstream.md` names the 1.12.0 patches, no longer describes the compaction patch, describes the timeout-message coupling for `extensions/coding-tools/server.ts` and lists that file under "Borrowed from Pi", and every patch-name reference in the repository names 1.12.0. Check: `rg -n 'compaction|0\.8' docs/pi-upstream.md` prints nothing; `rg -n '1\.11\.0' docs/pi-upstream.md` prints nothing; `rg --hidden 'patches/@earendil-works__[a-z-]+@1\.11\.0\.patch' --glob '!node_modules' --glob '!backlog'` prints nothing; `extensions/pause/README.md` names `@earendil-works__pi-durable@1.12.0.patch`; and `docs/pi-upstream.md` has the `extensions/coding-tools/server.ts` entry. The marker check in criterion 8 proves that entry has its marker.
- [x] #10 The upstream comparison is recorded. Check: read the Upstream comparison section in the task notes; it covers every file in `patches/` and every entry under "Borrowed from Pi" in `docs/pi-upstream.md`, names the upstream change between `v1.11.0` and `v1.12.0`, and gives each one's result: kept, regenerated, dropped because 1.12.0 ships it, or a new patch with the behavior it fixes.
- [x] #11 The storage comparison is recorded, and the storage check stays current. Check: `diff -r --exclude='*.map'` on the 1.11.0 and 1.12.0 `dist/storage` directories prints nothing; do the diff before installing 1.12.0 or against the 1.11.0 package; the task notes record that result, the unchanged stored versions and SQLite schema version 3; `docs/pi-upstream.md` keeps the `Pi Durable 1.10.0 storage check` section without a new 1.12.0 section.
- [x] #12 A bash call with no explicit timeout that Pi Durable stops after the default limit still shows the tripwire message when Pi Durable adds the shell's exit code and run time to the timeout error. Check: one new fast test in `extensions/coding-tools/test/coding-tools.test.ts` mocks a bash execution rejecting with `Command timed out after 600 seconds. The shell exited with code 3 after 0.2 seconds, but background processes it started kept writing output until the timeout.` and asserts the wrapper throws `Tripwire: bash ran past the 600 s default limit`; the test fails before the matcher change and passes after it.
- [x] #13 `pnpm check` exits 0 on the new packages. Check: run `pnpm check`; it exits 0. The branch runs the whole-repository check because the new package types are imported across `extensions/`, `lib/`, `server/`, `shared/`, `web/` and `test/`, and a file-level check misses a caller that the upgrade breaks.
- [x] #14 The fast suite passes on the new packages. Check: run the fast-suite command from the active workspace lander settings in `/workspace/.ultimate/settings.json` (`pnpm test --maxWorkers 2 --hookTimeout 15000`); it exits 0. The branch needs the full fast suite because the upgrade changes shared Pi Durable behavior that tests across the repository exercise.
- [x] #15 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Ultimate pins the `@earendil-works` Pi packages at 1.11.0. The user requires a release published more than seven days ago. On 2027-01-02 the newest such release is 1.12.0, published 2026-12-25. 1.12.0 is also the newest release in the registry.

The move from 1.11.0 to 1.12.0 changes behavior this repository touches:
- Pi Durable 1.12.0 fixes the compaction summary output cap that our pi-durable patch added: its summary request now has no `maxTokens`, and the provider sizes the output. Our patch and its marker describe the old fix.
- Pi Durable's `NodeExecutionEnv` changed its timeout code, so our `spawn` option hunk no longer applies.
- Pi Durable's timeout error for a shell that exited before the deadline now includes the shell's exit code and run time. `extensions/coding-tools/server.ts` matches the old exact message to replace it with the default-limit tripwire message.
- Chord 1.12.0 removes its app kit and workers, and moves `flushDir`. Ultimate imports none of these entry points. Chord's `sanitizeOutput` still strips numeric SGR colours.
- Pi Durable 1.12.0 adds `ToolExecutionApi.caller`. Ultimate's codemode tool has no output window for nested tool output and reads only the text output, so this upgrade does not change Ultimate's codemode behavior for that field. The new field is still part of the type that `extensions/codemode/server.ts` spreads into its nested API; the spread already carries it.

The repository's patches, `Pi upstream:` markers and `docs/pi-upstream.md` describe 1.11.0. The two versioned patches need a 1.12.0 name and recheck.

**Why:** The task description carries the user's rule from the automation: use the newest release of the Pi packages published more than seven days ago, compare upstream changes with our patches, update all installations, and keep the checks and storage check current. Success: every manifest and lock entry names 1.12.0, each patch and coupling is rechecked, and `pnpm check` and the fast suite pass.

### Outcome

Ultimate runs on the `@earendil-works` Pi packages at 1.12.0, with its patches, markers, code, tests and `docs/pi-upstream.md` current.

### Approach

```mermaid
flowchart LR
  manifests["package.json, pnpm-workspace.yaml"] --> install["pnpm install (pnpm-lock.yaml)"]
  install --> packages["@earendil-works at 1.12.0"]
  upstream["upstream v1.11.0..v1.12.0"] --> compare["compare each patch and coupling"]
  compare --> kept["patches @1.12.0, markers, docs"]
  packages --> check["pnpm check and fast suite"]
  packages --> storage["dist/storage diff and stored versions"]
```

1. Change the seven pins in `package.json` and the Pi entries in `pnpm-workspace.yaml` (`minimumReleaseAgeExclude`, `patchedDependencies`, patch names and comment markers) from 1.11.0 to 1.12.0. Run `pnpm install` to update `pnpm-lock.yaml`.
2. Compare upstream tags `v1.11.0` and `v1.12.0` with every file in `patches/` and every entry under "Borrowed from Pi" in `docs/pi-upstream.md`. Record the result in the task notes as an **Upstream comparison** section. From the check: keep the chord patch under its 1.12.0 name; drop the pi-durable compaction hunk because 1.12.0 ships the fix; regenerate the pi-durable `dist/env/node.js` hunk onto 1.12.0's new timeout code, keeping the spawn option; keep the other pi-durable hunks and all remaining copied code, updating markers to 1.12.0. Add a new patch only when a check or a required behavior fails without one.
3. Adapt the code and tests to 1.12.0: update the compaction summary test to expect no `maxTokens`; accept Pi Durable's extended timeout message in `extensions/coding-tools/server.ts` so the default-limit tripwire message stays; add the missing `Pi upstream:` marker and the matching "Borrowed from Pi" entry for that timeout-message coupling.
4. Update `docs/pi-upstream.md` (patch names, the chord prose, remove the compaction coupling and its description, add the timeout-message coupling entry), `extensions/pause/README.md` and `test/layers.test.ts` for the 1.12.0 patch names.
5. Check the storage shape: compare `dist/storage` between 1.11.0 and 1.12.0 without `*.map` (from the installed 1.11.0 package and a 1.12.0 tarball), and compare the stored versions of tasks, documents and entries and the SQLite schema version. If neither changed, record the comparison in the task notes and keep the latest storage check section in `docs/pi-upstream.md`; if either changed, add a `Pi Durable 1.12.0 storage check` section and run the procedure.
6. Run the acceptance checks, and run the mutation check on the changed source ranges as `docs/testing.md` requires.

### Scope

**Size:** one branch in `/repo/src`. Wide in the markers and tests; one-line changes in a few source files.

**Non-goals:**
- Do not move to a version other than 1.12.0.
- Do not adopt 1.12.0 features that this repository does not use, and do not restore 1.11.0 behavior that 1.12.0 changes by default. In particular, do not change how codemode passes `caller` or reads nested structured output.
- Do not add a new patch unless a check or required behavior fails without one.
- Do not add a permanent test for the storage migration; no schema or stored version changes in 1.12.0.
- Do not change unrelated `pnpm-workspace.yaml` overrides, `allowBuilds` or proxy entries.
- Do not weaken or remove a patch behavior that 1.12.0 still does not ship.

**Files:**
- `package.json`: the seven `@earendil-works` pins.
- `pnpm-workspace.yaml`: the Pi entries in `minimumReleaseAgeExclude`, `patchedDependencies` keys, patch names and marker comments.
- `pnpm-lock.yaml`: the 1.12.0 resolution and patch hashes.
- `patches/`: the chord and pi-durable patches renamed to `@1.12.0`, with the pi-durable `dist/env/node.js` hunk regenerated and the compaction hunk removed.
- `extensions/`: marker updates; `coding-tools/server.ts` timeout matching and its new marker; `pause/README.md` patch name.
- `lib/`: marker updates.
- `server/`: marker updates.
- `web/src/`: marker updates.
- `docs/pi-upstream.md`: patch names, the chord and durable patch prose, no compaction coupling, and the timeout-message coupling entry for `extensions/coding-tools/server.ts`.
- `.ultimate/skills/measure-switch/copy-paused.ts`: marker version.

**Related tasks:**
- ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old": earlier upgrade; its plan and criteria are the pattern for this work.

### Decisions

1. The target is 1.12.0, the newest Pi release published more than seven days ago on 2027-01-02. [user: the task description and its registry check]

### Choices I made

- Keep the upgrade as one task although it spans several modules: the seven packages move together (pi-durable 1.12.0 requires exact 1.12.0 dependencies), and the patch, marker and lock changes form one working state. No valid cut exists.
- Move all seven packages together: pi-durable 1.12.0 requires exact 1.12.0 dependencies, and the family releases together.
- Drop the pi-durable compaction hunk and update `test/compaction-summary.test.ts`, because 1.12.0 ships the fix and removes `SummaryRequest.maxTokens`. Rename the test and its comment so they no longer describe the removed patch.
- Regenerate the `NodeExecutionEnv` spawn hunk onto 1.12.0's new `dist/env/node.js` code, because upstream still does not let an environment choose how it starts processes.
- Keep the chord patch renamed, because 1.12.0 still strips numeric SGR colours.
- Do not set `caller: 'tools'` in codemode's nested API: the codemode tool has no output window and reads only the text output, so the new field has no effect here, and the task does not adopt unused features.
- Match Pi Durable's extended timeout message in `coding-tools`, and record the existing timeout-message coupling in `docs/pi-upstream.md` with its marker, because the upgrade makes that text coupling wider.
- Update `minimumReleaseAgeExclude` to 1.12.0 instead of removing the entries, following ULT-148.
- Keep the latest storage check in `docs/pi-upstream.md` and record the comparison in the task notes, because `dist/storage` and the stored versions are unchanged.
- Update `extensions/pause/README.md` and `test/layers.test.ts` patch names so no old patch name remains.
- Read "all installations" as the repository manifests and lock file from which every stack installs: the server stack mounts `./src` at `/opt/ultimate` and runs `pnpm install` at start; the assist stack resets to `ulti-agent-main` and installs at start.

**Post-landing checks:**
- After the landing, the main checkout `/repo/src` (mounted at `/opt/ultimate`) holds `@earendil-works/pi-durable` 1.12.0. The lander setup runs `pnpm install --frozen-lockfile --prefer-offline`. Check that `node -e "console.log(require('/repo/src/node_modules/@earendil-works/pi-durable/package.json').version)"` prints `1.12.0`. Restart the host or the container to make the running process load the new packages.
- When the landing is pushed, the assist stack installs 1.12.0 at its next start, because its start script resets to `ulti-agent-main` and runs `pnpm install`. Check its installed `pi-durable` version after a start.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #414664: Checked the registry and the upstream `v1.11.0..v1.12.0` changes for the seven Pi packages. The registry reports 1.12.0 as the newest release, published 2026-12-25. Draft findings (agent choices, not user decisions): chord's `sanitizeOutput` still strips numeric SGR colours and its patch applies clean, so the chord patch stays and is renamed to 1.12.0; Ultimate imports none of chord's removed app or workers entry points. Pi Durable 1.12.0 ships the compaction summary fix and removes `SummaryRequest.maxTokens`, so the compaction patch hunk and marker are dropped, `test/compaction-summary.test.ts` is updated to assert no `maxTokens`, and `docs/pi-upstream.md` loses that coupling. Pi Durable 1.12.0 changed `dist/env/node.js` for the timeout fix, so the `NodeExecutionEnv` spawn hunk is regenerated onto the new code; the other hunks apply. Pi Durable 1.12.0 adds `ToolExecutionApi.caller`; codemode's nested API must set `caller: 'tools'` so nested calls do not inherit the model caller. Pi Durable's timeout error can now include the shell's exit code and run time, which no longer matches `extensions/coding-tools/server.ts`'s default-timeout matcher, so the tripwire message would be lost without a fix. `dist/storage` is identical between 1.11.0 and 1.12.0, and the stored versions and SQLite schema version 3 do not change, so the latest storage check stays and the comparison goes in the task notes.

Draft 1 (unapproved), #414664

### Problem

Ultimate pins the `@earendil-works` Pi packages at 1.11.0. The user requires a release published more than seven days ago. On 2027-01-02 the newest such release is 1.12.0, published 2026-12-25. 1.12.0 is also the newest release in the registry.

The move from 1.11.0 to 1.12.0 changes behavior this repository touches:
- Pi Durable 1.12.0 fixes the compaction summary output cap that our pi-durable patch added: its summary request now has no `maxTokens`, and the provider sizes the output. Our patch and its marker describe the old fix.
- Pi Durable's `NodeExecutionEnv` changed its timeout code, so our `spawn` option hunk no longer applies.
- Pi Durable's timeout error for a shell that exited before the deadline now includes the shell's exit code and run time. `extensions/coding-tools/server.ts` matches the old exact message to replace it with the default-limit tripwire message.
- Chord 1.12.0 removes its app kit and workers, and moves `flushDir`. Ultimate imports none of these entry points. Chord's `sanitizeOutput` still strips numeric SGR colours.
- Pi Durable 1.12.0 adds `ToolExecutionApi.caller`. Ultimate's codemode tool has no output window for nested tool output and reads only the text output, so this upgrade does not change Ultimate's codemode behavior for that field. The new field is still part of the type that `extensions/codemode/server.ts` spreads into its nested API; the spread already carries it.

The repository's patches, `Pi upstream:` markers and `docs/pi-upstream.md` describe 1.11.0. The two versioned patches need a 1.12.0 name and recheck.

**Why:** The task description carries the user's rule from the automation: use the newest release of the Pi packages published more than seven days ago, compare upstream changes with our patches, update all installations, and keep the checks and storage check current. Success: every manifest and lock entry names 1.12.0, each patch and coupling is rechecked, and `pnpm check` and the fast suite pass.

### Outcome

Ultimate runs on the `@earendil-works` Pi packages at 1.12.0, with its patches, markers, code, tests and `docs/pi-upstream.md` current.

### Approach

```mermaid
flowchart LR
  manifests["package.json, pnpm-workspace.yaml"] --> install["pnpm install (pnpm-lock.yaml)"]
  install --> packages["@earendil-works at 1.12.0"]
  upstream["upstream v1.11.0..v1.12.0"] --> compare["compare each patch and coupling"]
  compare --> kept["patches @1.12.0, markers, docs"]
  packages --> check["pnpm check and fast suite"]
  packages --> storage["dist/storage diff and stored versions"]
```

1. Change the seven pins in `package.json` and the Pi entries in `pnpm-workspace.yaml` (`minimumReleaseAgeExclude`, `patchedDependencies`, patch names and comment markers) from 1.11.0 to 1.12.0. Run `pnpm install` to update `pnpm-lock.yaml`.
2. Compare upstream tags `v1.11.0` and `v1.12.0` with every file in `patches/` and every entry under "Borrowed from Pi" in `docs/pi-upstream.md`. Record the result in the task notes as an **Upstream comparison** section. From the check: keep the chord patch under its 1.12.0 name; drop the pi-durable compaction hunk because 1.12.0 ships the fix; regenerate the pi-durable `dist/env/node.js` hunk onto 1.12.0's new timeout code, keeping the spawn option; keep the other pi-durable hunks and all remaining copied code, updating markers to 1.12.0. Add a new patch only when a check or a required behavior fails without one.
3. Adapt the code and tests to 1.12.0: update the compaction summary test to expect no `maxTokens`; accept Pi Durable's extended timeout message in `extensions/coding-tools/server.ts` so the default-limit tripwire message stays; add the missing `Pi upstream:` marker and the matching "Borrowed from Pi" entry for that timeout-message coupling.
4. Update `docs/pi-upstream.md` (patch names, the chord prose, remove the compaction coupling and its description, add the timeout-message coupling entry), `extensions/pause/README.md` and `test/layers.test.ts` for the 1.12.0 patch names.
5. Check the storage shape: compare `dist/storage` between 1.11.0 and 1.12.0 without `*.map` (from the installed 1.11.0 package and a 1.12.0 tarball), and compare the stored versions of tasks, documents and entries and the SQLite schema version. If neither changed, record the comparison in the task notes and keep the latest storage check section in `docs/pi-upstream.md`; if either changed, add a `Pi Durable 1.12.0 storage check` section and run the procedure.
6. Run the acceptance checks, and run the mutation check on the changed source ranges as `docs/testing.md` requires.

### Scope

**Size:** one branch in `/repo/src`. Wide in the markers and tests; one-line changes in a few source files.

**Non-goals:**
- Do not move to a version other than 1.12.0.
- Do not adopt 1.12.0 features that this repository does not use, and do not restore 1.11.0 behavior that 1.12.0 changes by default. In particular, do not change how codemode passes `caller` or reads nested structured output.
- Do not add a new patch unless a check or required behavior fails without one.
- Do not add a permanent test for the storage migration; no schema or stored version changes in 1.12.0.
- Do not change unrelated `pnpm-workspace.yaml` overrides, `allowBuilds` or proxy entries.
- Do not weaken or remove a patch behavior that 1.12.0 still does not ship.

**Files:**
- `package.json`: the seven `@earendil-works` pins.
- `pnpm-workspace.yaml`: the Pi entries in `minimumReleaseAgeExclude`, `patchedDependencies` keys, patch names and marker comments.
- `pnpm-lock.yaml`: the 1.12.0 resolution and patch hashes.
- `patches/`: the chord and pi-durable patches renamed to `@1.12.0`, with the pi-durable `dist/env/node.js` hunk regenerated and the compaction hunk removed.
- `extensions/`: marker updates; `coding-tools/server.ts` timeout matching and its new marker; `pause/README.md` patch name.
- `lib/`: marker updates.
- `server/`: marker updates.
- `web/src/`: marker updates.
- `docs/pi-upstream.md`: patch names, the chord and durable patch prose, no compaction coupling, and the timeout-message coupling entry for `extensions/coding-tools/server.ts`.
- `.ultimate/skills/measure-switch/copy-paused.ts`: marker version.

**Related tasks:**
- ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old": earlier upgrade; its plan and criteria are the pattern for this work.

### Decisions

1. The target is 1.12.0, the newest Pi release published more than seven days ago on 2027-01-02. [user: the task description and its registry check]

### Choices I made

- Keep the upgrade as one task although it spans several modules: the seven packages move together (pi-durable 1.12.0 requires exact 1.12.0 dependencies), and the patch, marker and lock changes form one working state. No valid cut exists.
- Move all seven packages together: pi-durable 1.12.0 requires exact 1.12.0 dependencies, and the family releases together.
- Drop the pi-durable compaction hunk and update `test/compaction-summary.test.ts`, because 1.12.0 ships the fix and removes `SummaryRequest.maxTokens`. Rename the test and its comment so they no longer describe the removed patch.
- Regenerate the `NodeExecutionEnv` spawn hunk onto 1.12.0's new `dist/env/node.js` code, because upstream still does not let an environment choose how it starts processes.
- Keep the chord patch renamed, because 1.12.0 still strips numeric SGR colours.
- Do not set `caller: 'tools'` in codemode's nested API: the codemode tool has no output window and reads only the text output, so the new field has no effect here, and the task does not adopt unused features.
- Match Pi Durable's extended timeout message in `coding-tools`, and record the existing timeout-message coupling in `docs/pi-upstream.md` with its marker, because the upgrade makes that text coupling wider.
- Update `minimumReleaseAgeExclude` to 1.12.0 instead of removing the entries, following ULT-148.
- Keep the latest storage check in `docs/pi-upstream.md` and record the comparison in the task notes, because `dist/storage` and the stored versions are unchanged.
- Update `extensions/pause/README.md` and `test/layers.test.ts` patch names so no old patch name remains.
- Read "all installations" as the repository manifests and lock file from which every stack installs: the server stack mounts `./src` at `/opt/ultimate` and runs `pnpm install` at start; the assist stack resets to `ulti-agent-main` and installs at start.

**Post-landing checks:**
- After the landing, the main checkout `/repo/src` (mounted at `/opt/ultimate`) holds `@earendil-works/pi-durable` 1.12.0. The lander setup runs `pnpm install --frozen-lockfile --prefer-offline`. Check that `node -e "console.log(require('/repo/src/node_modules/@earendil-works/pi-durable/package.json').version)"` prints `1.12.0`. Restart the host or the container to make the running process load the new packages.
- When the landing is pushed, the assist stack installs 1.12.0 at its next start, because its start script resets to `ulti-agent-main` and runs `pnpm install`. Check its installed `pi-durable` version after a start.

### Acceptance criteria

1. Every direct `@earendil-works` pin in `package.json` names 1.12.0, and no Pi entry in `package.json` or `pnpm-workspace.yaml` names 1.11.0. Check: `grep -n '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' package.json` prints 1.12.0 on all seven lines, and `grep -n '1\.11\.0' package.json pnpm-workspace.yaml` prints nothing.
2. The lock file resolves the Pi packages at 1.12.0, both patches are named for 1.12.0, and a frozen install applies them. Check: `CI=true pnpm install --frozen-lockfile` exits 0; `CI=true pnpm list --depth 0` lists the seven packages at 1.12.0; `ls patches` lists `@earendil-works__chord@1.12.0.patch` and `@earendil-works__pi-durable@1.12.0.patch` with no `@1.11.0.patch`; `grep -n '@earendil-works/.*@1\.11\.0' pnpm-lock.yaml` prints nothing.
3. The chord patch keeps numeric SGR colours in output. Check: `test/ansi-output.test.ts` passes on the 1.12.0 install with the renamed patch, and fails on a scratch 1.12.0 install without the chord patch. Record the commands and output in the task notes.
4. The pi-durable patch keeps transactional input placement and the input provenance marker. Check: `test/pi-durable-input.test.ts` and the test `projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen` in `extensions/conversations/test/conversations.test.ts` pass with the regenerated patch, and fail on a scratch 1.12.0 install without the pi-durable patch. Record the commands and output in the task notes.
5. The pi-durable patch keeps `Harness.hold()` and `Harness.release()` for pause. Check: `extensions/pause/test/pause.test.ts` passes with the regenerated patch, and fails on a scratch 1.12.0 install without the pi-durable patch. Record the commands and output in the task notes.
6. The pi-durable patch keeps the `NodeExecutionEnv` `spawn` option. Check: `test/node-execution-env-spawn.test.ts` passes with the regenerated patch, and fails on a scratch 1.12.0 install without the pi-durable patch. Record the commands and output in the task notes.
7. A compaction summary request sets no `maxTokens`, as 1.12.0 provides. Check: `test/compaction-summary.test.ts` asserts the faux model receives `options?.maxTokens === undefined`, and its name and comment no longer mention the dropped patch; the test fails on the 1.11.0 install and passes on 1.12.0 with no compaction hunk in the pi-durable patch.
8. Every `Pi upstream:` marker for the moved packages names 1.12.0, and the marker check passes. Check: `node scripts/pi-upstream.ts` prints its checkmark line and exits 0; `rg --hidden 'Pi upstream: @earendil-works/(chord|pi-ai|pi-codemode|pi-coding-agent|pi-durable|pi-mcp|pi-schema)@1\.11\.0' --glob '!node_modules' --glob '!backlog'` prints nothing.
9. `docs/pi-upstream.md` names the 1.12.0 patches, no longer describes the compaction patch, describes the timeout-message coupling for `extensions/coding-tools/server.ts` and lists that file under "Borrowed from Pi", and every patch-name reference in the repository names 1.12.0. Check: `rg -n 'compaction|0\.8' docs/pi-upstream.md` prints nothing; `rg -n '1\.11\.0' docs/pi-upstream.md` prints nothing; `rg --hidden 'patches/@earendil-works__[a-z-]+@1\.11\.0\.patch' --glob '!node_modules' --glob '!backlog'` prints nothing; `extensions/pause/README.md` names `@earendil-works__pi-durable@1.12.0.patch`; and `docs/pi-upstream.md` has the `extensions/coding-tools/server.ts` entry. The marker check in criterion 8 proves that entry has its marker.
10. The upstream comparison is recorded. Check: read the Upstream comparison section in the task notes; it covers every file in `patches/` and every entry under "Borrowed from Pi" in `docs/pi-upstream.md`, names the upstream change between `v1.11.0` and `v1.12.0`, and gives each one's result: kept, regenerated, dropped because 1.12.0 ships it, or a new patch with the behavior it fixes.
11. The storage comparison is recorded, and the storage check stays current. Check: `diff -r --exclude='*.map'` on the 1.11.0 and 1.12.0 `dist/storage` directories prints nothing; do the diff before installing 1.12.0 or against the 1.11.0 package; the task notes record that result, the unchanged stored versions and SQLite schema version 3; `docs/pi-upstream.md` keeps the `Pi Durable 1.10.0 storage check` section without a new 1.12.0 section.
12. A bash call with no explicit timeout that Pi Durable stops after the default limit still shows the tripwire message when Pi Durable adds the shell's exit code and run time to the timeout error. Check: one new fast test in `extensions/coding-tools/test/coding-tools.test.ts` mocks a bash execution rejecting with `Command timed out after 600 seconds. The shell exited with code 3 after 0.2 seconds, but background processes it started kept writing output until the timeout.` and asserts the wrapper throws `Tripwire: bash ran past the 600 s default limit`; the test fails before the matcher change and passes after it.
13. `pnpm check` exits 0 on the new packages. Check: run `pnpm check`; it exits 0. The branch runs the whole-repository check because the new package types are imported across `extensions/`, `lib/`, `server/`, `shared/`, `web/` and `test/`, and a file-level check misses a caller that the upgrade breaks.
14. The fast suite passes on the new packages. Check: run the fast-suite command from the active workspace lander settings in `/workspace/.ultimate/settings.json` (`pnpm test --maxWorkers 2 --hookTimeout 15000`); it exits 0. The branch needs the full fast suite because the upgrade changes shared Pi Durable behavior that tests across the repository exercise.
15. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review by the refinement-review agent, #414664. Findings and results:

1. Criterion 14 and the codemode `caller: 'tools'` change showed no user-visible effect: Fixed. The codemode tool has no output window and reads only the text output, so the new `caller` field changes nothing here. The change and its criterion are removed from the draft; the Non-goals and Choices now say not to change codemode's `caller` or nested structured output.
2. Criteria 4 to 7 "fails without that patch hunk" had no named method: Fixed. Criteria 3 to 6 now say "on a scratch 1.12.0 install without the chord patch" or "without the pi-durable patch", and require the commands and output in the task notes.
3. Criterion 8's test name and comment become false and its value is doubtful: Fixed. Criterion 7 now requires the test to assert `options?.maxTokens === undefined` and to rename the test and comment so they no longer describe the dropped patch.
4. Criterion 10 could not fail: Fixed. Criterion 9 now requires `rg -n 'compaction|0\.8' docs/pi-upstream.md` and `rg -n '1\.11\.0' docs/pi-upstream.md` to print nothing, alongside the patch-name and README checks.
5. Criterion 12's 1.11.0 `dist/storage` is gone after install: Fixed. Criterion 11 now says to diff before installing 1.12.0 or against the 1.11.0 package.
6. Post-landing checks in the draft: No change. The refine-task skill requires checks that need a landing or the running host to be recorded as a Post-landing check in the plan, and not in an acceptance criterion; these remain in the plan only.
7. Documentation gap for the timeout-message coupling: Fixed. The draft adds a `Pi upstream:` marker to `extensions/coding-tools/server.ts` and a matching "Borrowed from Pi" entry in `docs/pi-upstream.md`, with criterion 9 and the marker check in criterion 8 proving them.
8. Criterion 13 (now 12) is sound: No change.
9. Full `pnpm check` and fast suite are allowed, and the mutation check is needed: Fixed. The plan adds the mutation check on changed source ranges in step 6.
10. Criterion 17 (now 15) review gate is obtainable: No change.
Too much: Fixed. Removed "its tests and fixtures" from the Files list; merged the patch-name check into criterion 2; changed "peers" to "languages" no: changed "peers" to "dependencies"; kept the post-landing checks in the plan.

Documentation: No lasting design decision needs a new document. `docs/pi-upstream.md` is in Files and criteria 8 to 11 check its patch names, prose, new coupling entry and unchanged storage check.

Correction to the Draft 1 Refinement review, #414664: the "Too much" item reads that the draft changed "peers" to "dependencies" in the pi-durable wording. The phrase about "languages" in that line is a writing error and has no meaning. The draft itself says "exact 1.12.0 dependencies".

Approved by the user on 2027-01-02 in #414664 (Approve and request implementation). The approved draft is Draft 1 (unapproved), #414664. The approved plan and criteria are the task fields, not the draft notes.

Rejected: set `caller: 'tools'` in codemode's nested ToolExecutionApi: the codemode tool has no output window and reads only the text output, so the new Pi Durable field has no effect here.
Rejected: add a new Pi patch for this upgrade: 1.12.0 ships the compaction fix, and the other existing patches still apply or regenerate.
Rejected: add a `Pi Durable 1.12.0 storage check` section or a permanent storage migration test: `dist/storage`, the stored versions and SQLite schema version 3 are unchanged.

Refinement review outcome (independent refinement-review agent, #414664): 1. Removed the codemode `caller: 'tools'` change and its criterion because it has no user-visible effect and the task does not adopt unused features. 2. Reworded the patch criteria to fail on a scratch 1.12.0 install without the chord or pi-durable patch, and to record the commands and output in the notes. 3. Changed the compaction test criterion to assert `options?.maxTokens === undefined` and to require a new test name and comment. 4. Made the document criterion fail-able with `rg` checks for `compaction`, `0.8` and `1.11.0`. 5. Moved the storage diff before the 1.12.0 install or against the 1.11.0 package. 6. Kept the post-landing checks in the plan only, as refine-task requires. 7. Added the missing `Pi upstream:` marker and "Borrowed from Pi" entry for the bash timeout-message coupling in `extensions/coding-tools/server.ts`. 8. Kept the `pnpm check` and fast-suite criteria with their reasons, and added the mutation check to the plan. 9. Removed duplicate and excess detail from the Files list and criteria.

Documentation: no lasting design decision needs a new document. `docs/pi-upstream.md` is in the Files list, and criteria 9 to 11 check its patch names, prose, timeout-message coupling entry and unchanged storage check. No document was landed from this refinement branch. The continuation is to start an implementation branch for ULT-219 in `/repo/src` with `settings: { task: 'ULT-219' }`.

### Implementation evidence for 1.12.0 (upstream comparison, storage check, verification)

#### Upstream comparison (criterion 10)

Compared github.com/earendil-works/pi tags v1.11.0 (968e93846) and v1.12.0 (145f6b3a1), and the published 1.11.0 and 1.12.0 packages.

Every file in patches/:
- patches/@earendil-works__chord@1.12.0.patch: renamed from @1.11.0. Chord 1.12.0 leaves src/output.ts and dist/output.js unchanged; sanitizeOutput still strips numeric SGR. Chord removes its app kit and workers components and moves flushDir; Ultimate imports none of them. The patch applies unchanged (patch --dry-run exit 0). Result: kept under the 1.12.0 name.
- patches/@earendil-works__pi-durable@1.12.0.patch: renamed from @1.11.0 and regenerated against 1.12.0.
  - Dropped: the dist/harness/compaction.js hunk. Upstream v1.12.0 commit 77309607 removes the fixed output limit from compaction summary requests and removes SummaryRequest.maxTokens. 1.12.0 ships this behavior.
  - Regenerated: the dist/env/node.js and dist/env/node.d.ts spawn-option hunks. Upstream v1.12.0 commits 12bc72fe and 8e9c39d9 change the timeout code around spawn (startedAt, deadline adjustment, ExecutionError.exited). The spawn option and pid handling stay, now against the new code.
  - Kept: input-placement beforeInput hook, input provenance marker (input: true), Harness.hold()/release(), prepareBoundary signature updates in generation and submissions, session and transaction beforeInput wiring, harness/types.d.ts hold/release and GenerationHooks.beforeInput. Upstream files for these hunks are unchanged in 1.12.0. No new patch was added.

Every Borrowed from Pi entry in docs/pi-upstream.md:
- server/http.ts: upstream coding-agent src/core/http-dispatcher.ts unchanged. Kept, marker 1.12.0.
- pnpm-workspace.yaml: the two patch entries above. Kept, markers 1.12.0, compaction marker removed.
- extensions/messages/server.ts: upstream durable src/harness/inbox.ts and types.ts unchanged, beforeInput hook still not shipped. Kept.
- extensions/prompt/server.ts (hook entry): upstream durable inbox.ts and types.ts unchanged. Kept.
- extensions/prompt/server.ts (tool guidance entry): upstream coding-agent src/core/system-prompt.ts and src/core/tools/*.ts unchanged for the copied guidance; coding-agent's only tools change is src/core/tools/bash.ts timeout start and deadline timing. Kept.
- extensions/conversations/server.ts: upstream durable inbox.ts and types.ts unchanged. Kept.
- extensions/setup/server.ts: upstream durable inbox.ts and types.ts unchanged. Kept.
- extensions/models/server.ts: upstream durable src/harness/generation.ts unchanged, the patched continue boundary remains. Kept.
- extensions/pause/server.ts: upstream durable src/harness/scheduler.ts and harness.ts unchanged, hold/release still not shipped. Kept.
- extensions/coding-tools/diff.tsx: upstream durable src/tools/edit.ts and edit-diff.ts unchanged. Kept.
- web/src/app/model.ts: upstream durable src/harness/tool.ts only adds ToolExecutionApi.caller to tool attempts; the trailing <harness> block remains. Kept.
- web/src/sdk/format.ts: upstream coding-agent src/modes/interactive/components/footer.ts unchanged, formatTokens still not exported. Kept.
- web/src/sdk/events.ts: upstream coding-agent src/core/event-bus.ts unchanged. Kept.
- extensions/coding-tools/web.tsx: upstream durable src/tools/bash.ts changes output and timeout behavior, but still emits the internal exit_code diagnostic message (dist/tools/bash.js line 103); edit.ts unchanged. Kept.
- extensions/coding-tools/server.ts (new entry): upstream durable src/tools/bash.ts timeoutMessage adds the shell exit code and run time when the shell exited before the deadline (dist/tools/bash.js lines 170-176). Added the extended timeout matcher, the Pi upstream marker and this Borrowed entry. No new patch.
- server/tool-arguments.ts: upstream pi-ai src/utils/retry.ts unchanged. Kept.
- .ultimate/skills/measure-switch/copy-paused.ts: upstream durable src/storage/sqlite/migrations.ts and the chord delta operation format are unchanged; dist/storage is identical. Kept.
- extensions/subagents/server.ts: upstream durable src/harness/tool.ts adds ToolExecutionApi.caller, but ToolTaskInput.assistant is still internal and no public calling assistant entry ID exists. Kept.
- extensions/automations/providers/codemode.ts: upstream durable src/harness/tool.ts still takes a ToolTask with a code-written assistant entry. Kept.
- lib/skills.ts: upstream coding-agent src/core/agent-session.ts unchanged. Kept.

Other upstream changes: pi-codemode and pi-schema source unchanged; pi-mcp changes are OAuth sign-in retry and client fixes; pi-ai changes are Google AI Ultra sign-in, provider ordering and Bedrock fixes. None touches our couplings.

#### Storage comparison (criterion 11)

- Command: diff -r --exclude='*.map' /tmp/pd-1.11.0/dist/storage /tmp/pd-1.12.0/dist/storage. Output: none; exit 0. Raw 1.11.0 and 1.12.0 pi-durable tarballs. The diff between the installed 1.11.0 package and the 1.12.0 tarball before upgrade also printed nothing.
- Stored versions unchanged: tasks pi.tool 5, pi.generation 3, pi.compaction 1, pi.codemode.deadline 1; documents pi.live 4, pi.agent 1, pi.usage 1, pi.inbox 1, pi.provider 1, pi.tool.nested-call 1, pi.codemode.run 1, pi.codemode.journal 1, pi.codemode.store 1; telemetry schema 1; signals version 1. Entries have no version field in EntryRecord; the entries table and record wrapper stay version 1; the tasks and submissions tables stay version 2.
- SQLite schema version stays 3 (CURRENT_SQLITE_SCHEMA_VERSION; migrations 1, 2 and 3 identical).
- docs/pi-upstream.md keeps the Pi Durable 1.10.0 storage check section and has no 1.12.0 storage check section.

#### Acceptance evidence (criteria 1 to 14)

1. package.json pins: grep prints 1.12.0 on all seven lines; grep 1.11.0 in package.json and pnpm-workspace.yaml prints nothing.
2. CI=true pnpm install --frozen-lockfile exits 0; CI=true pnpm list --depth 0 prints the seven packages at 1.12.0; ls patches prints only @earendil-works__chord@1.12.0.patch and @earendil-works__pi-durable@1.12.0.patch; grep @earendil-works/.*@1.11.0 in pnpm-lock.yaml prints nothing.
3. Chord patch: pnpm test test/ansi-output.test.ts passes 13 tests on the patched 1.12.0 install. Scratch unpatched 1.12.0 install at /tmp/ult-219-unpatched (copy of the branch worktree without patchedDependencies, pnpm install --no-frozen-lockfile --prefer-offline exit 0): pnpm test test/ansi-output.test.ts exits 1, 7 failed and 6 passed of 13; example failure keeps bounded output and accepts an SGR split across stream chunks expected escapes in text and received Heading newline last newline.
4. Pi-durable input patch: pnpm test test/pi-durable-input.test.ts passes 4 tests and the conversations tests for projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen passes 1 test on patched 1.12.0. Scratch unpatched 1.12.0: test/pi-durable-input.test.ts exits 1, 2 failed and 2 passed of 4, including expected [first, next] to equal [before, first, before, next] at line 195 and expect(calls).toBe(1) at line 90; the conversations test exits 1, 1 failed at line 522, expected ' Typed request ' and received undefined.
5. Pause patch: pnpm test extensions/pause/test/pause.test.ts passes 23 tests on patched 1.12.0. Scratch unpatched 1.12.0: exits 1, 16 failed and 7 passed of 23, many tests time out at 30 s; the focused command pnpm test extensions/pause/test/pause.test.ts -t 'lets a running tool finish' exits 1 with TypeError: harness.hold is not a function at extensions/pause/server.ts:270.
6. Spawn option: pnpm test test/node-execution-env-spawn.test.ts passes 1 test on patched 1.12.0. Scratch unpatched 1.12.0: exits 1, expected [] to have a length of 1 but got +0 at line 37.
7. Compaction summary: pnpm test test/compaction-summary.test.ts on the 1.11.0 install failed with AssertionError: expected 16384 to be undefined. On the 1.12.0 branch install it passes 1 test and asserts options?.maxTokens === undefined after proving the response callback ran. The test name and comment no longer describe a patch, and no compaction hunk remains in the pi-durable patch.
8. Markers: node scripts/pi-upstream.ts prints the checkmark line: 19 Pi couplings listed in docs/pi-upstream.md, each present and marked. It exits 0. rg for Pi upstream markers at 1.11.0 prints nothing.
9. Docs and patch names: rg compaction or 0.8 in docs/pi-upstream.md prints nothing; rg 1.11.0 in docs/pi-upstream.md prints nothing; rg old patch paths prints nothing; extensions/pause/README.md names patches/@earendil-works__pi-durable@1.12.0.patch; docs/pi-upstream.md has the extensions/coding-tools/server.ts entry.
10. Recorded above as Upstream comparison.
11. Recorded above as Storage comparison.
12. Extended timeout message: before changing the matcher, pnpm test extensions/coding-tools/test/coding-tools.test.ts exited 1 with 1 failed and 5 passed of 6. The new test turns an extended timeout error into the default tripwire message received the extended timeout message instead of the tripwire message. After the matcher change the same command passes 6 tests. The new test mocks the exact required message (exit code 3, 0.2 seconds), and also detects a multi-digit exit code and rejects prefixed or suffixed look-alike messages. Mutation survivors from the regex anchors and digit class were fixed in this test; the rerun killed all 11 mutants.
13. pnpm check exits 0: 1301 files correctly formatted; no warnings, lint errors or type errors in 1181 files; 58 extensions, 122 edges, no cycles; 19 Pi couplings present and marked.
14. pnpm test --maxWorkers 2 --hookTimeout 15000 exits 0: 432 test files, 3124 tests passed in 444.19 s.

Mutation check (block: changed source lines, --force because the dependency changed):
- Range source: git diff -U0 against c152684b9f350281e46022b1c341efbcb1f69cb0 filtered by scripts/mutation-ranges changedRanges. Changed source ranges were marker comments in 17 files and extensions/coding-tools/server.ts:257-257,260-262.
- Command: pnpm test:mutation --mutate <ranges> --testFiles extensions/coding-tools/test/coding-tools.test.ts --force.
- First run: 11 mutants, 8 killed, 3 survived on the regex (anchor start, anchor end, one-digit exit code). Added the multi-digit and look-alike assertions to the same test.
- Final run: 11 mutants, 11 killed, 0 survived, 0 timeout, 0 no coverage, 0 errors; 100% score.

15. Code review: pending.

Review, #416441, range c152684b9f350281e46022b1c341efbcb1f69cb0..652e07569043e718832f7ac8b592f03133e07afc: APPROVED
- [P3] Criterion 15 note still said pending, task notes: no change: this Review section records the approved review of the submitted tip, so criterion 15 is now met.
- [P3] semver@7.8.6 lock entry not in minimumReleaseAgeExclude, pnpm-lock.yaml: no change: coding-agent 1.12.0 requires this transitive package; the frozen install passed, and it is not one of the Pi package entries the task moves.
Decisions: none
Acceptance criterion 15 is met.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2027-01-02T12:30:59Z

---

Landing audit #416542 checked 652e075: passed.
- Criterion 1: met. package.json lines 27 to 33 name 1.12.0 on all seven @earendil-works pins; a grep for 1.11.0 in package.json and pnpm-workspace.yaml at the tip prints nothing.
- Criterion 2: met. The task notes record `CI=true pnpm install --frozen-lockfile` exit 0 and `CI=true pnpm list --depth 0` showing 1.12.0. patches/ holds only @earendil-works__chord@1.12.0.patch and @earendil-works__pi-durable@1.12.0.patch. pnpm-lock.yaml resolves the packages at 1.12.0 and has no @earendil-works/.*@1.11.0 entry.
- Criterion 3: met. The task notes record test/ansi-output.test.ts passing 13 tests on the patched 1.12.0 install and failing 7 of 13 on the unpatched 1.12.0 scratch install, with the commands and output.
- Criterion 4: met. The task notes record test/pi-durable-input.test.ts passing 4 tests and the named conversations test passing on the patched 1.12.0 install. On the unpatched 1.12.0 scratch install they fail (2 of 4, and the conversations test), with the commands and output.
- Criterion 5: met. The task notes record extensions/pause/test/pause.test.ts passing 23 tests on the patched 1.12.0 install and failing 16 of 23 on the unpatched 1.12.0 scratch install, with the commands and output.
- Criterion 6: met. The task notes record test/node-execution-env-spawn.test.ts passing on the patched 1.12.0 install and failing on the unpatched 1.12.0 scratch install, with the commands and output.
- Criterion 7: met. test/compaction-summary.test.ts now asserts options?.maxTokens is undefined and is named 'a compaction summary leaves maxTokens unset'. The commit message records a 1.11.0 failure (expected 16384 to be undefined). The pi-durable patch has no compaction hunk.
- Criterion 8: met. The task notes record `node scripts/pi-upstream.ts` printing 19 marked Pi couplings and exiting 0. A git grep at the tip finds no Pi upstream marker naming 1.11.0.
- Criterion 9: met. docs/pi-upstream.md at the tip contains no compaction, 0.8 or 1.11.0 text, names both 1.12.0 patches, and has the extensions/coding-tools/server.ts entry. extensions/pause/README.md names the 1.12.0 pi-durable patch. No old 1.11.0 patch path remains in the repository.
- Criterion 10: met. The task notes hold an Upstream comparison section that covers both patch files and every Borrowed from Pi entry (including the new coding-tools/server.ts entry), names the v1.11.0 to v1.12.0 change, and gives each result: kept, regenerated, or dropped because 1.12.0 ships it.
- Criterion 11: met. The task notes record the `diff -r --exclude='*.map'` of the 1.11.0 and 1.12.0 dist/storage directories with no output, the unchanged stored versions and SQLite schema version 3. docs/pi-upstream.md still ends at the Pi Durable 1.10.0 storage check and adds no 1.12.0 section.
- Criterion 12: met. The new test 'turns an extended timeout error into the default tripwire message' in extensions/coding-tools/test/coding-tools.test.ts mocks the exact extended message and asserts the 'Tripwire: bash ran past the 600 s default limit' error. The commit message records the failure before the matcher change and the pass after it.
- Criterion 13: met. The task notes and commit message record `pnpm check` exit 0: 1301 files formatted, 1181 files clean, 58 extensions with 122 edges, 19 Pi couplings.
- Criterion 14: met. The task notes and commit message record `pnpm test --maxWorkers 2 --hookTimeout 15000` exit 0: 432 test files and 3124 tests passed.
- Criterion 15: met. The Review section from #416441 covers range c152684..652e075, which ends at the submitted tip, reports APPROVED, and has only P3 findings, which need no result.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as f1e339fd5aa2df6b492f2796bbb49617c56136b6 on ulti-agent-main (#24069), 2 commits.

The branch moves the seven @earendil-works Pi packages to 1.12.0 in package.json, pnpm-workspace.yaml and pnpm-lock.yaml. It renames both patches to 1.12.0, drops the compaction hunk that 1.12.0 ships, regenerates the NodeExecutionEnv spawn hunk, and updates the markers, docs and tests. It also adds an extended timeout matcher in extensions/coding-tools/server.ts with one new test. The recorded runs include pnpm check, the full fast suite, the scratch unpatched checks and the mutation check, and the code review covers the submitted tip. A host restart is still needed before the running process loads the new packages.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-219
title: Upgrade the Pi packages to 1.12.0, a version more than seven days old
status: To implement
assignee: []
created_date: '2027-01-02T09:00:04Z'
updated_date: '2027-01-02T11:23:08Z'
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
- [ ] #1 Every direct `@earendil-works` pin in `package.json` names 1.12.0, and no Pi entry in `package.json` or `pnpm-workspace.yaml` names 1.11.0. Check: `grep -n '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' package.json` prints 1.12.0 on all seven lines, and `grep -n '1\.11\.0' package.json pnpm-workspace.yaml` prints nothing.
- [ ] #2 The lock file resolves the Pi packages at 1.12.0, both patches are named for 1.12.0, and a frozen install applies them. Check: `CI=true pnpm install --frozen-lockfile` exits 0; `CI=true pnpm list --depth 0` lists the seven packages at 1.12.0; `ls patches` lists `@earendil-works__chord@1.12.0.patch` and `@earendil-works__pi-durable@1.12.0.patch` with no `@1.11.0.patch`; `grep -n '@earendil-works/.*@1\.11\.0' pnpm-lock.yaml` prints nothing.
- [ ] #3 The chord patch keeps numeric SGR colours in output. Check: `test/ansi-output.test.ts` passes on the 1.12.0 install with the renamed patch, and fails on a scratch 1.12.0 install without the chord patch. Record the commands and output in the task notes.
- [ ] #4 The pi-durable patch keeps transactional input placement and the input provenance marker. Check: `test/pi-durable-input.test.ts` and the test `projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen` in `extensions/conversations/test/conversations.test.ts` pass with the regenerated patch, and fail on a scratch 1.12.0 install without the pi-durable patch. Record the commands and output in the task notes.
- [ ] #5 The pi-durable patch keeps `Harness.hold()` and `Harness.release()` for pause. Check: `extensions/pause/test/pause.test.ts` passes with the regenerated patch, and fails on a scratch 1.12.0 install without the pi-durable patch. Record the commands and output in the task notes.
- [ ] #6 The pi-durable patch keeps the `NodeExecutionEnv` `spawn` option. Check: `test/node-execution-env-spawn.test.ts` passes with the regenerated patch, and fails on a scratch 1.12.0 install without the pi-durable patch. Record the commands and output in the task notes.
- [ ] #7 A compaction summary request sets no `maxTokens`, as 1.12.0 provides. Check: `test/compaction-summary.test.ts` asserts the faux model receives `options?.maxTokens === undefined`, and its name and comment no longer mention the dropped patch; the test fails on the 1.11.0 install and passes on 1.12.0 with no compaction hunk in the pi-durable patch.
- [ ] #8 Every `Pi upstream:` marker for the moved packages names 1.12.0, and the marker check passes. Check: `node scripts/pi-upstream.ts` prints its checkmark line and exits 0; `rg --hidden 'Pi upstream: @earendil-works/(chord|pi-ai|pi-codemode|pi-coding-agent|pi-durable|pi-mcp|pi-schema)@1\.11\.0' --glob '!node_modules' --glob '!backlog'` prints nothing.
- [ ] #9 `docs/pi-upstream.md` names the 1.12.0 patches, no longer describes the compaction patch, describes the timeout-message coupling for `extensions/coding-tools/server.ts` and lists that file under "Borrowed from Pi", and every patch-name reference in the repository names 1.12.0. Check: `rg -n 'compaction|0\.8' docs/pi-upstream.md` prints nothing; `rg -n '1\.11\.0' docs/pi-upstream.md` prints nothing; `rg --hidden 'patches/@earendil-works__[a-z-]+@1\.11\.0\.patch' --glob '!node_modules' --glob '!backlog'` prints nothing; `extensions/pause/README.md` names `@earendil-works__pi-durable@1.12.0.patch`; and `docs/pi-upstream.md` has the `extensions/coding-tools/server.ts` entry. The marker check in criterion 8 proves that entry has its marker.
- [ ] #10 The upstream comparison is recorded. Check: read the Upstream comparison section in the task notes; it covers every file in `patches/` and every entry under "Borrowed from Pi" in `docs/pi-upstream.md`, names the upstream change between `v1.11.0` and `v1.12.0`, and gives each one's result: kept, regenerated, dropped because 1.12.0 ships it, or a new patch with the behavior it fixes.
- [ ] #11 The storage comparison is recorded, and the storage check stays current. Check: `diff -r --exclude='*.map'` on the 1.11.0 and 1.12.0 `dist/storage` directories prints nothing; do the diff before installing 1.12.0 or against the 1.11.0 package; the task notes record that result, the unchanged stored versions and SQLite schema version 3; `docs/pi-upstream.md` keeps the `Pi Durable 1.10.0 storage check` section without a new 1.12.0 section.
- [ ] #12 A bash call with no explicit timeout that Pi Durable stops after the default limit still shows the tripwire message when Pi Durable adds the shell's exit code and run time to the timeout error. Check: one new fast test in `extensions/coding-tools/test/coding-tools.test.ts` mocks a bash execution rejecting with `Command timed out after 600 seconds. The shell exited with code 3 after 0.2 seconds, but background processes it started kept writing output until the timeout.` and asserts the wrapper throws `Tripwire: bash ran past the 600 s default limit`; the test fails before the matcher change and passes after it.
- [ ] #13 `pnpm check` exits 0 on the new packages. Check: run `pnpm check`; it exits 0. The branch runs the whole-repository check because the new package types are imported across `extensions/`, `lib/`, `server/`, `shared/`, `web/` and `test/`, and a file-level check misses a caller that the upgrade breaks.
- [ ] #14 The fast suite passes on the new packages. Check: run the fast-suite command from the active workspace lander settings in `/workspace/.ultimate/settings.json` (`pnpm test --maxWorkers 2 --hookTimeout 15000`); it exits 0. The branch needs the full fast suite because the upgrade changes shared Pi Durable behavior that tests across the repository exercise.
- [ ] #15 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
<!-- SECTION:NOTES:END -->

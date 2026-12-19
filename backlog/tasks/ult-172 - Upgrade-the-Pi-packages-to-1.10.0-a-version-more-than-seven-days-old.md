---
id: ULT-172
title: Upgrade the Pi packages to 1.10.0, a version more than seven days old
status: Done
assignee: []
created_date: '2026-12-19T12:24:40Z'
updated_date: '2026-12-19T14:11:01Z'
labels:
  - dependencies
  - pi
dependencies: []
type: chore
ordinal: 207000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Created by the automation "Pi release check" on 2026-12-19T12:24Z, from the rule in `docs/pi-upstream.md`: use the newest release of the Pi packages that was published more than seven days ago.

Registry check on 2026-12-19T12:24Z from npm:

| Package | Pinned | Newest usable (published) | Newest (published) |
| --- | --- | --- | --- |
| `@earendil-works/chord` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-ai` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-codemode` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-coding-agent` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-durable` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-mcp` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-schema` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |

The task must compare the upstream changes between the pinned version and `1.10.0` with our patches (`patches/`, `pnpm-workspace.yaml`): see how upstream made each change and whether our patches still apply, need a rewrite, or are now upstream, and which new patches our installations need. It must then update all installations to `1.10.0`, recheck each `Pi upstream:` marker (`rg "Pi upstream:"`), and keep the checks (`pnpm check`, `pnpm test`, `scripts/pi-upstream.ts`) and the storage check in `docs/pi-upstream.md` current. The upstream repository is `github.com/earendil-works/pi`.

Earlier upgrade: ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old".
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every `@earendil-works` package dependency in the repository manifests names 1.10.0. Check: `grep -rn '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' --include=package.json --exclude-dir=node_modules .` prints 1.10.0 on every line and no 1.9.0.
- [x] #2 The lock file resolves the Pi packages at 1.10.0 and a frozen install applies both patches. Check: `CI=true pnpm install --frozen-lockfile` exits 0, and `CI=true pnpm list --depth 0` lists the seven packages at 1.10.0.
- [x] #3 Both versioned patches are renamed to `@1.10.0` and no `@1.9.0` patch remains. Check: `ls patches` lists `@earendil-works__chord@1.10.0.patch` and `@earendil-works__pi-durable@1.10.0.patch`, and no `@1.9.0.patch`.
- [x] #4 No `1.9.0` version string remains except the history of the `Pi Durable 1.9.0 storage check` section. Check: `grep -rn "1\.9\.0" --exclude-dir=node_modules --exclude-dir=backlog --exclude=pnpm-lock.yaml .` prints only the lines of the `Pi Durable 1.9.0 storage check` section in `docs/pi-upstream.md`.
- [x] #5 The chord patch keeps numeric SGR colours in output. Check: `test/ansi-output.test.ts` passes on the 1.10.0 install with the renamed patches, and fails on the scratch 1.10.0 install without the patches.
- [x] #6 The pi-durable patch keeps transactional input placement and the input provenance marker. Check: `test/pi-durable-input.test.ts` and the test `projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen` in `extensions/conversations/test/conversations.test.ts` pass on the 1.10.0 install with the patches, and fail on the scratch 1.10.0 install without the patches.
- [x] #7 The pi-durable patch keeps the compaction summary output limit. Check: `test/compaction-summary.test.ts` passes on the 1.10.0 install with the patches, and fails on the scratch 1.10.0 install without the patches.
- [x] #8 The pi-durable patch keeps `Harness.hold()` and `Harness.release()` for pause. Check: `extensions/pause/test/pause.test.ts` passes on the 1.10.0 install with the patches, and fails on the scratch 1.10.0 install without the patches.
- [x] #9 The pi-durable patch keeps the `NodeExecutionEnv` `spawn` option. Check: `test/node-execution-env-spawn.test.ts` passes on the 1.10.0 install with the patches, and fails on the scratch 1.10.0 install without the patches.
- [x] #10 Every `Pi upstream:` marker names 1.10.0 and the marker check passes. Check: `node scripts/pi-upstream.ts` prints its checkmark line and exits 0.
- [x] #11 The upstream comparison is recorded. Check: read the Upstream comparison section in the task notes; it covers every file in `patches/` and every entry under **Borrowed from Pi** in `docs/pi-upstream.md`, names the upstream change between `v1.9.0` and `v1.10.0`, and gives each one's result: kept, regenerated, dropped because 1.10.0 ships it, or a new patch with the behavior it fixes. It records that upstream has no patch files, that both patches remain, and that the original `main` branch's `pi-ai` and `pi-coding-agent` patches were not added.
- [x] #12 A database written by patched 1.9.0 with a pending `pi.tool` task opens under patched 1.10.0 with its entries and task state intact, and the result under 1.9.0 is recorded. Check: with a scratch patched 1.9.0 install, the patched 1.10.0 harness, a faux model and a disposable SQLite database: complete a turn, leave a `pi.tool` task pending, and close; open under 1.10.0, compare the entries and task state, complete the pending work once, and close; open a copy under patched 1.9.0 and record the observed result for the version 5 `pi.tool` record (expect `task_too_old`). `PRAGMA quick_check` returns `ok` at each stage. Record the commands and results in the task notes, with `diff -r` of `dist/storage/` between the 1.9.0 and 1.10.0 packages (no differences) and the `pi.tool` version in `dist/harness/tool.js` (5).
- [x] #13 `docs/pi-upstream.md` is current. Check: read the file; the patch names read `@1.10.0`, no `@1.9.0.patch` name remains, the upgrade instructions hold the two rule sentences from `aab95bf98`, and the file holds a `Pi Durable 1.10.0 storage check` section with the recorded result of criterion 12.
- [x] #14 `pnpm check` exits 0 on the new packages. Check: run `pnpm check`; it exits 0; record the command and exit code in the task notes and the commit message. The branch runs the whole-repository check because the new package types are imported across `extensions/`, `lib/`, `server/`, `shared/`, `web/` and `test/`, and a file-level check misses a caller that the upgrade breaks.
- [x] #15 The fast suite passes on the new packages. Check: run the fast-suite command from the lander settings in `/workspace/.ultimate/settings.json`; it exits 0; record the command, exit code and test counts in the task notes and the commit message. The branch needs the full fast suite because the upgrade changes shared harness types and behavior that tests across the repository exercise; use the worker and hook limits from that command so the host does not time out.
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

Ultimate pins the `@earendil-works` Pi packages at 1.9.0. `docs/pi-upstream.md` says to use the newest release of the Pi packages that was published more than seven days ago. The task's registry check on 2026-12-19T12:24Z finds 1.10.0 (published 2026-12-11T22:20Z) as the newest such release for all seven packages: `chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent`, `pi-durable`, `pi-mcp` and `pi-schema`.

The move from 1.9.0 to 1.10.0 carries one release, with these changes that touch this repository:

- Pending tool namespaces: `pi.tool` moves to version 5, with a `migrate` that reads older records; `ToolNamespace.pending`, `Extension.namespaces`, `NestedCallOptions.namespace` and `NestedToolExecutionResult.structured` are added. `CODEMODE_MODULE_VERSION` moves from 2 to 3, so a rerun of a code mode script that a restart interrupts ends with an error.
- `pi-coding-agent` adds the GPT-6.3 Astra models, a `model` section in its own system prompt, and its `codemode` tool's `reachesTools` returns no tools.
- `chord` changes its plugin build: lazy page modules, published API files, and a refusal of another path of a host package.
- `pi-mcp` fixes the stdio transport close path. `pi-schema` and `pi-telemetry` change version only.

Our fork line pins 1.9.0 in `package.json` and `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and the two `@1.9.0` patches in `patchedDependencies`). 18 files are listed under **Borrowed from Pi** in `docs/pi-upstream.md` and carry `Pi upstream:` markers. The patches and the document describe 1.9.0. The original `main` branch at origin (tracked as `upstream-check/main`) moved to 1.10.0 on 2026-12-12 (`a7b6688d8`), with two extra patches of its own for features that only that branch has.

**Why:** the user's rule: "I need to use a version that is more than seven days old... create a task to update all installations to use it. The task should contain that it should check the upstream repository to see how they have made the changes or what patches they have done, to see if they apply to our installations and what other patches we would need to add." Success: every installation runs the Pi packages at 1.10.0, with each patch and coupling rechecked against upstream and the checks current.

### Outcome

Ultimate runs on the seven `@earendil-works` Pi packages at 1.10.0. The two patches are renamed to `@1.10.0`, every marker and Borrowed entry is rechecked against 1.10.0, `docs/pi-upstream.md` is current with a recorded `Pi Durable 1.10.0 storage check`, and `pnpm check` and `pnpm test` pass. The manifests and the lock file carry the 1.10.0 pins.

### Approach

```mermaid
flowchart LR
  manifests["package.json, pnpm-workspace.yaml"] --> install["pnpm install (pnpm-lock.yaml)"]
  install --> packages["@earendil-works at 1.10.0"]
  upstream["upstream v1.9.0..v1.10.0"] --> compare["compare each patch and Borrowed entry"]
  compare --> kept["patches @1.10.0, markers, docs"]
  packages --> check["pnpm check and pnpm test"]
  packages --> storage["a 1.9.0 database opens under 1.10.0"]
```

1. Change the family version from 1.9.0 to 1.10.0 in `package.json` and in the Pi entries of `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and `patchedDependencies`). Run `pnpm install` to update `pnpm-lock.yaml`.
2. Compare upstream tag `v1.10.0` (release commit `23b38e60d`; 340 commits from `v1.9.0`) in `github.com/earendil-works/pi` with the two patches and every Borrowed entry in `docs/pi-upstream.md`. Upstream has no patch files in its full history. In 1.10.0, the source files both patches change are unchanged; the files our copied code names are unchanged except `coding-agent/src/core/system-prompt.ts` and `agent-session.ts`, whose changes add the `model` prompt section and name the current model to prompt extensions without changing our copied text or `_expandSkillCommand`. Rename the `chord` and `pi-durable` patches to `@1.10.0`. Regenerate the pi-durable patch with `pnpm patch` and `pnpm patch-commit` only if `pnpm install` reports that it no longer applies, keeping each hunk's behavior. Drop a patch or hunk only if 1.10.0 ships its behavior. Record the result in the task notes as an Upstream comparison section. Create one scratch install of the published 1.10.0 packages with neither patch applied; the five patch tests in criteria 5 to 9 must fail there.
3. Update every `Pi upstream:` marker for the moved packages to 1.10.0: the six comments in `pnpm-workspace.yaml` and the markers in the source files listed under **Borrowed from Pi** in `docs/pi-upstream.md`. Keep each marker's description accurate. `scripts/pi-upstream.ts`, part of `pnpm check`, checks that each marker names the installed version and that its file is listed. Update the `@1.9.0` patch path in `test/layers.test.ts`.
4. Update `docs/pi-upstream.md`: the `@1.10.0` patch names, the prose that names 1.9.0, and a new `Pi Durable 1.10.0 storage check` section with the recorded result. Keep the two rules added in `aab95bf98`. Run the storage check: Pi Durable 1.10.0 changes no storage file (`dist/storage/` is identical to 1.9.0; the SQLite schema stays at version 3) but moves `pi.tool` records to version 5. With a scratch patched 1.9.0 install, a patched 1.10.0 harness, a faux model and a disposable SQLite database, complete a turn, leave a `pi.tool` task pending, and close. Open the database under 1.10.0, compare the entries and task state, complete the pending work once, and close. Open a copy under patched 1.9.0 and record how it treats the version 5 `pi.tool` record (expect `task_too_old`). `PRAGMA quick_check` returns `ok` at each stage. Record the commands and results in the task notes.
5. Keep the 1.10.0 defaults. Do not adopt pending namespaces or other new features. Do not add the original `main` branch's `pi-ai` or `pi-coding-agent` patches: they serve four features that our line lacks (Pi Durable's grammar codemode tool, audio attachments to Codex Astra, pi-opentelemetry telemetry, and provider keys stored in Secrets). Do not change our own `codemode` tool.
6. Run the checks in the acceptance criteria. After the landing, restart the host so the running process loads the 1.10.0 packages.

### Scope

**Size:** one branch in `/repo/src`. Wide in the marker files and `pnpm-lock.yaml`; hand-written in a few files.

**Non-goals:**

- Do not move to another release. 1.10.0 is the newest release more than seven days old on 2026-12-19.
- Do not adopt new features of 1.10.0, such as pending tool namespaces, GPT-6.3 Astra or the MCP pending namespaces. Do not restore 1.9.0 behavior that 1.10.0 changes by default.
- Do not add the original `main` branch's `@earendil-works__pi-ai` or `@earendil-works__pi-coding-agent` patches for its grammar codemode, audio attachments, pi-opentelemetry or provider-keys-from-Secrets features.
- Do not change our own `codemode` tool to Pi Durable's `createCodemodeExtension`.
- Do not add a permanent test for the SQLite schema migration or the `pi.tool` version 5 migration. One-off migrations get no test; the storage check is a one-off procedure recorded in `docs/pi-upstream.md` and the task notes.
- Do not change `pi-claude-code`, which this line no longer depends on (removed with the Claude Code extension in ULT-151.1).

**Files:**

- `package.json`: the seven `@earendil-works` pins.
- `pnpm-workspace.yaml`: the Pi entries in `minimumReleaseAgeExclude`, the `patchedDependencies` keys, and the `Pi upstream:` comments.
- `pnpm-lock.yaml`: the 1.10.0 resolution and patch hashes.
- `patches/`: the `chord` and `pi-durable` patches renamed to `@1.10.0`, regenerated only if needed.
- `docs/pi-upstream.md`: the patch names, the prose that names 1.9.0, the markers, and the `Pi Durable 1.10.0 storage check` section.
- `extensions/`, `lib/`, `server/`, `shared/`, `web/src/`, `.ultimate/skills/measure-switch/copy-paused.ts`: the `Pi upstream:` markers, and any source or test that a 1.10.0 type or behavior change breaks.

**Related tasks:**

- ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old" (Done): the previous upgrade, whose scope, patch checks and checks this task follows.

### Decisions

1. The target release is 1.10.0, the newest `@earendil-works` Pi release published more than seven days ago on 2026-12-19: the task description and its registry check. [task]
2. The scope is the same as the last upgrade (ULT-148). [user]
3. Keep only our two patches, the `chord` and `pi-durable` patches, renamed to `@1.10.0`; do not add the original `main` branch's `pi-ai` and `pi-coding-agent` patches. [user]
4. Keep our own `codemode` tool and do not adopt the new 1.10.0 features. [user]
5. Run a short storage and rollback check for Pi Durable 1.10.0 and record a `Pi Durable 1.10.0 storage check` section in `docs/pi-upstream.md` and the task notes. [user]
6. Add the patch rule and the storage-check rule to `docs/pi-upstream.md`; landed from this refinement branch in `aab95bf98`. [user]

### Choices I made

- Move all seven `@earendil-works` packages together: the family releases on the same date, and `pi-durable` 1.10.0 depends on `chord`, `pi-ai`, `pi-codemode`, `pi-schema` and `pi-telemetry` at exactly 1.10.0.
- Update every `@earendil-works/*@1.9.0` entry in `minimumReleaseAgeExclude` to 1.10.0, including the transitive packages `pi-agent-core`, `pi-telemetry` and `pi-tui` and the `pi-schema` entry: they list the pinned versions like the other pinned packages. Remove an entry only if the lock file no longer holds that package.
- Keep each behavior that the two patches add, and regenerate a hunk only if it no longer applies: 1.10.0 ships none of those behaviors, and the patched upstream source files are unchanged.
- Use one scratch 1.10.0 install without the patches to prove that all five patch tests fail without them: one install covers criteria 5 to 9.
- Keep the 1.10.0 defaults for the prompt, `pi.tool` and code mode. Do not set anything to restore 1.9.0 behavior.
- Read "all installations" as the repository manifests and lock file from which every stack installs.
- Do not add a permanent test for the 1.10.0 shapes or the migration: the upgrade adds no Ultimate behavior of its own, `pnpm check` and the fast suite cover the shapes Ultimate reads, and one-off migrations get no test.
- Keep the upstream change for an in-flight code mode script: `CODEMODE_MODULE_VERSION` 2 to 3 makes a rerun end with an error. Add no workaround.
- The upstream comparison records that `github.com/earendil-works/pi` has no patch files in its history, and that the original `main` branch's extra patches were not added because our line has none of the features they serve.
- Restart the host after the landing so the running process loads 1.10.0: the upgrade changes the packages the process imports.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #317354: The user approved the scope: same as the last upgrade (ULT-148); keep only our chord and pi-durable patches renamed to @1.10.0; keep our own codemode tool; do not adopt the new 1.10.0 features; do not add the original main branch's pi-ai and pi-coding-agent patches.

Findings from the upstream check of github.com/earendil-works/pi tags v1.9.0..v1.10.0: 340 commits, release commit 23b38e60d. The repository has no patches/ folder and no .patch files in its full history (341 tags v0.0.1..v1.10.0), and package.json has no patchedDependencies. Both our patches apply to the published 1.10.0 packages (git apply --check exits 0; the pi-durable patch has 26-line offsets in dist/harness/types.d.ts). Upstream changed none of the files our patches change; it changed coding-agent/src/core/system-prompt.ts and agent-session.ts only around a new model prompt section and the model shown to prompt extensions, not our copied tool guidance or _expandSkillCommand. dist/storage/ is identical between 1.9.0 and 1.10.0 (SQLite schema stays version 3). pi.tool moves to version 5 with a migrate that reads older records. CODEMODE_MODULE_VERSION moves 2 to 3, so a rerun of an in-flight code mode script ends with an error. No package adds a dependency.

The original Ultimate branch main at origin (tracked as upstream-check/main) split from our line at cba8151e2 on 2026-11-12. That split already held patches/@earendil-works__chord@1.5.2.patch, @earendil-works__pi-durable@1.5.2.patch and @earendil-works__pi-claude-code@0.1.0.patch. Our line removed the pi-claude-code patch with the Claude Code extension in b5f5c0240 (ULT-151.1). Main upgraded to 1.10.0 on 2026-12-12 in a7b6688d8 and carries two extra patches, pi-ai (grammar replay, observeModelRequest, later audio) and pi-coding-agent (authContext, observeModelRequest), for four features our line lacks: Pi Durable's grammar codemode tool, audio attachments to Codex Astra, pi-opentelemetry telemetry, and provider keys stored in Secrets. We keep only our two patches.

Draft 1 (unapproved), #317354

### Problem

Ultimate pins the `@earendil-works` Pi packages at 1.9.0. `docs/pi-upstream.md` says to use the newest release of the Pi packages that was published more than seven days ago. The task's registry check on 2026-12-19T12:24Z finds 1.10.0 (published 2026-12-11T22:20Z) as the newest such release for all seven packages: `chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent`, `pi-durable`, `pi-mcp` and `pi-schema`.

The move from 1.9.0 to 1.10.0 carries one release, with these changes that touch this repository:

- Pending tool namespaces: `pi.tool` moves to version 5, with a `migrate` that reads older records; `ToolNamespace.pending`, `Extension.namespaces`, `NestedCallOptions.namespace` and `NestedToolExecutionResult.structured` are added. `CODEMODE_MODULE_VERSION` moves from 2 to 3, so a rerun of a code mode script that a restart interrupts ends with an error.
- `pi-coding-agent` adds the GPT-6.3 Astra models, a `model` section in its own system prompt, and its `codemode` tool's `reachesTools` returns no tools.
- `chord` changes its plugin build: lazy page modules, published API files, and a refusal of another path of a host package.
- `pi-mcp` fixes the stdio transport close path. `pi-schema` and `pi-telemetry` change version only.

Our fork line pins 1.9.0 in `package.json` and `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and the two `@1.9.0` patches in `patchedDependencies`). 18 files are listed under **Borrowed from Pi** in `docs/pi-upstream.md` and carry `Pi upstream:` markers. The patches and the document describe 1.9.0. The original `main` branch at origin (tracked as `upstream-check/main`) moved to 1.10.0 on 2026-12-12 (`a7b6688d8`), with two extra patches of its own for features that only that branch has.

**Why:** the user's rule: "I need to use a version that is more than seven days old... create a task to update all installations to use it. The task should contain that it should check the upstream repository to see how they have made the changes or what patches they have done, to see if they apply to our installations and what other patches we would need to add." Success: every installation runs the Pi packages at 1.10.0, with each patch and coupling rechecked against upstream and the checks current.

### Outcome

Ultimate runs on the seven `@earendil-works` Pi packages at 1.10.0. The two patches are renamed to `@1.10.0`, every marker and Borrowed entry is rechecked against 1.10.0, `docs/pi-upstream.md` is current, and `pnpm check` and `pnpm test` pass. The manifests and the lock file carry the 1.10.0 pins.

### Approach

```mermaid
flowchart LR
  manifests["package.json, pnpm-workspace.yaml"] --> install["pnpm install (pnpm-lock.yaml)"]
  install --> packages["@earendil-works at 1.10.0"]
  upstream["upstream v1.9.0..v1.10.0"] --> compare["compare each patch and Borrowed entry"]
  compare --> kept["patches @1.10.0, markers, docs"]
  packages --> check["pnpm check and pnpm test"]
```

1. Change the family version from 1.9.0 to 1.10.0 in `package.json` and in the Pi entries of `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and `patchedDependencies`). Run `pnpm install` to update `pnpm-lock.yaml`.
2. Compare upstream tag `v1.10.0` (release commit `23b38e60d`; 340 commits from `v1.9.0`) in `github.com/earendil-works/pi` with the two patches and every Borrowed entry in `docs/pi-upstream.md`. Upstream has no patch files in its full history. In 1.10.0, the source files both patches change are unchanged; the files our copied code names are unchanged except `coding-agent/src/core/system-prompt.ts` and `agent-session.ts`, whose changes add the `model` prompt section and name the current model to prompt extensions without changing our copied text or `_expandSkillCommand`. Rename the `chord` and `pi-durable` patches to `@1.10.0`. Regenerate the pi-durable patch with `pnpm patch` and `pnpm patch-commit` only if `pnpm install` reports that it no longer applies, keeping each hunk's behavior. Drop a patch or hunk only if 1.10.0 ships its behavior. Record the result in the task notes as an Upstream comparison section.
3. Update every `Pi upstream:` marker for the moved packages to 1.10.0: the six comments in `pnpm-workspace.yaml` and the markers in the source files listed under **Borrowed from Pi** in `docs/pi-upstream.md`. Keep each marker's description accurate. `scripts/pi-upstream.ts`, part of `pnpm check`, checks that each marker names the installed version and that its file is listed.
4. Update `docs/pi-upstream.md`: the `@1.10.0` patch names, the prose that names 1.9.0, and the storage check. Pi Durable 1.10.0 changes no storage file (`dist/storage/` is identical to 1.9.0), so the SQLite schema stays at version 3, and `pi.tool` version 5 reads older records through its `migrate`. State that 1.10.0 makes no storage change and keeps the `Pi Durable 1.9.0 storage check` as the latest check.
5. Keep the 1.10.0 defaults. Do not adopt pending namespaces or other new features. Do not add the original `main` branch's `pi-ai` or `pi-coding-agent` patches: they serve four features that our line lacks (Pi Durable's grammar codemode tool, audio attachments to Codex Astra, pi-opentelemetry telemetry, and provider keys stored in Secrets). Do not change our own `codemode` tool.
6. Run the checks in the acceptance criteria.

### Scope

**Size:** one branch in `/repo/src`. Wide in the marker files and `pnpm-lock.yaml`; hand-written in a few files.

**Non-goals:**

- Do not move to another release. 1.10.0 is the newest release more than seven days old on 2026-12-19.
- Do not adopt new features of 1.10.0, such as pending tool namespaces, GPT-6.3 Astra or the MCP pending namespaces. Do not restore 1.9.0 behavior that 1.10.0 changes by default.
- Do not add the original `main` branch's `@earendil-works__pi-ai` or `@earendil-works__pi-coding-agent` patches for its grammar codemode, audio attachments, pi-opentelemetry or provider-keys-from-Secrets features.
- Do not change our own `codemode` tool to Pi Durable's `createCodemodeExtension`.
- Do not add a permanent test for the SQLite schema migration or a new storage-check procedure. No storage schema changed, and one-off migrations get no test.
- Do not change `pi-claude-code`, which this line no longer depends on (removed with the Claude Code extension in ULT-151.1).

**Files:**

- `package.json`: the seven `@earendil-works` pins.
- `pnpm-workspace.yaml`: the Pi entries in `minimumReleaseAgeExclude`, the `patchedDependencies` keys, and the `Pi upstream:` comments.
- `pnpm-lock.yaml`: the 1.10.0 resolution and patch hashes.
- `patches/`: the `chord` and `pi-durable` patches renamed to `@1.10.0`, regenerated only if needed.
- `docs/pi-upstream.md`: the patch names, the prose that names 1.9.0, the markers and the storage-check note.
- `extensions/`, `lib/`, `server/`, `shared/`, `web/src/`, `.ultimate/skills/measure-switch/copy-paused.ts`: the `Pi upstream:` markers, and any source or test that a 1.10.0 type or behavior change breaks.

**Related tasks:**

- ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old" (Done): the previous upgrade, whose scope, patch checks and checks this task follows.

### Decisions

1. The target release is 1.10.0, the newest `@earendil-works` Pi release published more than seven days ago on 2026-12-19: the task description and its registry check. [task]
2. The scope is the same as the last upgrade (ULT-148). [user]
3. Keep only our two patches, the `chord` and `pi-durable` patches, renamed to `@1.10.0`; do not add the original `main` branch's `pi-ai` and `pi-coding-agent` patches. [user]
4. Keep our own `codemode` tool and do not adopt the new 1.10.0 features. [user]

### Choices I made

- Move all seven `@earendil-works` packages together: the family releases on the same date, and `pi-durable` 1.10.0 depends on `chord`, `pi-ai`, `pi-codemode`, `pi-schema` and `pi-telemetry` at exactly 1.10.0.
- Update the Pi entries in `minimumReleaseAgeExclude` to 1.10.0 instead of removing them: this keeps the pinned versions listed like the other pinned packages.
- Keep each behavior that the two patches add, and regenerate a hunk only if it no longer applies: 1.10.0 ships none of those behaviors, and the patched upstream source files are unchanged. `git apply --check` on the published 1.10.0 packages shows the `@1.9.0` pi-durable patch applies with 26-line offsets in `dist/harness/types.d.ts`.
- Keep the 1.10.0 defaults for the prompt, `pi.tool` and code mode. Do not set anything to restore 1.9.0 behavior.
- Read "all installations" as the repository manifests and lock file from which every stack installs: the server stack mounts `./src` at `/opt/ultimate` and runs `pnpm install` at start; the assist stack resets to `ulti-agent-main` and installs at start.
- Confirm the storage check needs no new procedure: `dist/storage/` is identical between 1.9.0 and 1.10.0, so the SQLite schema stays at version 3; record that in `docs/pi-upstream.md` with the existing 1.9.0 check.
- Do not add a permanent test for the 1.10.0 shapes or the migration: the upgrade adds no Ultimate behavior of its own, `pnpm check` and the fast suite cover the shapes Ultimate reads, and one-off migrations get no test.
- Keep the upstream change for an in-flight code mode script: `CODEMODE_MODULE_VERSION` 2 to 3 makes a rerun end with an error. Add no workaround.
- The upstream comparison records that `github.com/earendil-works/pi` has no patch files in its history, and that the original `main` branch's extra patches were not added because our line has none of the features they serve.

**Post-landing checks:**

- After the landing, the main checkout `/repo/src` (mounted at `/opt/ultimate`) holds `@earendil-works/pi-durable` 1.10.0. The lander setup runs `pnpm install --frozen-lockfile --prefer-offline`. Check that `node -e "console.log(require('/repo/src/node_modules/@earendil-works/pi-durable/package.json').version)"` prints `1.10.0`. Restart the host or the container to make the running process load the new packages.
- When the landing is pushed, the assist stack installs 1.10.0 at its next start, because its start script resets to `ulti-agent-main` and runs `pnpm install`. Check its installed `pi-durable` version after a start.

### Acceptance criteria

1. Every `@earendil-works` package dependency in the repository manifests names 1.10.0. Check: `grep -rn '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' --include=package.json --exclude-dir=node_modules .` prints 1.10.0 on every line and no 1.9.0.
2. The lock file resolves the Pi packages at 1.10.0 and a frozen install applies both patches. Check: `CI=true pnpm install --frozen-lockfile` exits 0, and `CI=true pnpm list --depth 0` lists the seven packages at 1.10.0.
3. Both versioned patches are renamed to `@1.10.0` and no `@1.9.0` patch remains. Check: `ls patches` lists `@earendil-works__chord@1.10.0.patch` and `@earendil-works__pi-durable@1.10.0.patch`, and no `@1.9.0.patch`.
4. The chord patch keeps numeric SGR colours in output. Check: `test/ansi-output.test.ts` passes on the 1.10.0 install with the renamed patch, and fails on a scratch 1.10.0 install without the chord patch.
5. The pi-durable patch keeps transactional input placement and the input provenance marker. Check: `test/pi-durable-input.test.ts` and the test `projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen` in `extensions/conversations/test/conversations.test.ts` pass with the patch, and fail on a scratch 1.10.0 install without those hunks.
6. The pi-durable patch keeps the compaction summary output limit. Check: `test/compaction-summary.test.ts` passes with the patch, and fails on a scratch 1.10.0 install without that patch hunk.
7. The pi-durable patch keeps `Harness.hold()` and `Harness.release()` for pause. Check: `extensions/pause/test/pause.test.ts` passes with the patch, and fails on a scratch 1.10.0 install without that patch hunk.
8. The pi-durable patch keeps the `NodeExecutionEnv` `spawn` option. Check: `test/node-execution-env-spawn.test.ts` passes with the patch, and fails on a scratch 1.10.0 install without that patch hunk.
9. Every `Pi upstream:` marker for the moved packages names 1.10.0, and the marker check passes. Check: `node scripts/pi-upstream.ts` prints its checkmark line and exits 0, and `grep -rn 'Pi upstream: @earendil-works/\(pi-durable\|pi-ai\|pi-coding-agent\|chord\|pi-codemode\|pi-mcp\|pi-schema\)@1\.9\.0' --exclude-dir=node_modules --exclude-dir=backlog .` prints nothing.
10. The upstream comparison is recorded. Check: read the Upstream comparison section in the task notes; it covers every file in `patches/` and every entry under **Borrowed from Pi** in `docs/pi-upstream.md`, names the upstream change between `v1.9.0` and `v1.10.0`, and gives each one's result: kept, regenerated, dropped because 1.10.0 ships it, or a new patch with the behavior it fixes. It records that upstream has no patch files, that both patches remain, and that the original `main` branch's `pi-ai` and `pi-coding-agent` patches were not added.
11. `docs/pi-upstream.md` names the `@1.10.0` patches, no `@1.9.0.patch` name remains, and it records that Pi Durable 1.10.0 changes no storage schema, so the `Pi Durable 1.9.0 storage check` remains the latest check. Check: read the file; the patch names read `@1.10.0`, no `@1.9.0.patch` name remains, and the storage check section says 1.10.0 keeps the schema at version 3 and the 1.9.0 check applies.
12. `pnpm check` exits 0 on the new packages. Check: run `pnpm check`; it exits 0. The branch runs the whole-repository check because the new package types are imported across `extensions/`, `lib/`, `server/`, `shared/`, `web/` and `test/`, and a file-level check misses a caller that the upgrade breaks.
13. The fast suite passes on the new packages. Check: run the fast-suite command from the lander settings in `/workspace/.ultimate/settings.json`; it exits 0. The branch needs the full fast suite because the upgrade changes shared harness types and behavior that tests across the repository exercise; use the worker and hook limits from that command so the host does not time out.
14. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

Refinement review, #317354 (Draft 1): findings resolved before approval.

- Evidence gap 1 (minor): fixed. Criterion 12 (storage check) records `diff -r` of `dist/storage/` between the 1.9.0 and 1.10.0 packages (no differences) and the `pi.tool` version (5); criterion 13 requires the `Pi Durable 1.10.0 storage check` section.
- Evidence gap 2 (minor): fixed. New criterion 4 greps for `1.9.0` and allows only the `Pi Durable 1.9.0 storage check` section; Approach step 3 updates the patch path in `test/layers.test.ts`; Choices name all `@earendil-works/*@1.9.0` entries of `minimumReleaseAgeExclude` as moving.
- Evidence gap 3 (minor): fixed. Approach step 2 and Choices use one scratch 1.10.0 install without the patches for criteria 5 to 9.
- Evidence gap 4 (minor): fixed. Criteria 14 and 15 record the command, exit code and test counts in the task notes and commit message.
- Evidence gap 5 (minor): fixed. Removed the Post-landing checks; Approach step 6 states the host restart after landing.
- Documentation gap 1 (user): fixed. The user agreed to add the patch rule sentence to `docs/pi-upstream.md`; committed in `aab95bf98` on this refinement branch, only `docs/pi-upstream.md`. `pnpm check` exits 0 on the commit.
- Documentation gap 2 (user): fixed. The user agreed to add the storage-check rule sentences to `docs/pi-upstream.md`; committed in `aab95bf98`.
- Gap 1 (user): resolved. The user chose option A: run a short storage and rollback check for the `pi.tool` version 5 records and record it in `docs/pi-upstream.md` and the task notes (criteria 12 and 13).
- Gap 2 (minor): fixed. All `@earendil-works/*@1.9.0` entries in `minimumReleaseAgeExclude` move to 1.10.0, including `pi-agent-core`, `pi-telemetry`, `pi-tui` and `pi-schema`; remove an entry only if the lock file no longer holds that package.
- Too much 1 to 3: fixed. Removed the offset detail and the unverified stack details from Choices; removed the marker grep from criterion 10.

Draft 2 (unapproved), #317354

### Problem

Ultimate pins the `@earendil-works` Pi packages at 1.9.0. `docs/pi-upstream.md` says to use the newest release of the Pi packages that was published more than seven days ago. The task's registry check on 2026-12-19T12:24Z finds 1.10.0 (published 2026-12-11T22:20Z) as the newest such release for all seven packages: `chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent`, `pi-durable`, `pi-mcp` and `pi-schema`.

The move from 1.9.0 to 1.10.0 carries one release, with these changes that touch this repository:

- Pending tool namespaces: `pi.tool` moves to version 5, with a `migrate` that reads older records; `ToolNamespace.pending`, `Extension.namespaces`, `NestedCallOptions.namespace` and `NestedToolExecutionResult.structured` are added. `CODEMODE_MODULE_VERSION` moves from 2 to 3, so a rerun of a code mode script that a restart interrupts ends with an error.
- `pi-coding-agent` adds the GPT-6.3 Astra models, a `model` section in its own system prompt, and its `codemode` tool's `reachesTools` returns no tools.
- `chord` changes its plugin build: lazy page modules, published API files, and a refusal of another path of a host package.
- `pi-mcp` fixes the stdio transport close path. `pi-schema` and `pi-telemetry` change version only.

Our fork line pins 1.9.0 in `package.json` and `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and the two `@1.9.0` patches in `patchedDependencies`). 18 files are listed under **Borrowed from Pi** in `docs/pi-upstream.md` and carry `Pi upstream:` markers. The patches and the document describe 1.9.0. The original `main` branch at origin (tracked as `upstream-check/main`) moved to 1.10.0 on 2026-12-12 (`a7b6688d8`), with two extra patches of its own for features that only that branch has.

**Why:** the user's rule: "I need to use a version that is more than seven days old... create a task to update all installations to use it. The task should contain that it should check the upstream repository to see how they have made the changes or what patches they have done, to see if they apply to our installations and what other patches we would need to add." Success: every installation runs the Pi packages at 1.10.0, with each patch and coupling rechecked against upstream and the checks current.

### Outcome

Ultimate runs on the seven `@earendil-works` Pi packages at 1.10.0. The two patches are renamed to `@1.10.0`, every marker and Borrowed entry is rechecked against 1.10.0, `docs/pi-upstream.md` is current with a recorded `Pi Durable 1.10.0 storage check`, and `pnpm check` and `pnpm test` pass. The manifests and the lock file carry the 1.10.0 pins.

### Approach

```mermaid
flowchart LR
  manifests["package.json, pnpm-workspace.yaml"] --> install["pnpm install (pnpm-lock.yaml)"]
  install --> packages["@earendil-works at 1.10.0"]
  upstream["upstream v1.9.0..v1.10.0"] --> compare["compare each patch and Borrowed entry"]
  compare --> kept["patches @1.10.0, markers, docs"]
  packages --> check["pnpm check and pnpm test"]
  packages --> storage["a 1.9.0 database opens under 1.10.0"]
```

1. Change the family version from 1.9.0 to 1.10.0 in `package.json` and in the Pi entries of `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and `patchedDependencies`). Run `pnpm install` to update `pnpm-lock.yaml`.
2. Compare upstream tag `v1.10.0` (release commit `23b38e60d`; 340 commits from `v1.9.0`) in `github.com/earendil-works/pi` with the two patches and every Borrowed entry in `docs/pi-upstream.md`. Upstream has no patch files in its full history. In 1.10.0, the source files both patches change are unchanged; the files our copied code names are unchanged except `coding-agent/src/core/system-prompt.ts` and `agent-session.ts`, whose changes add the `model` prompt section and name the current model to prompt extensions without changing our copied text or `_expandSkillCommand`. Rename the `chord` and `pi-durable` patches to `@1.10.0`. Regenerate the pi-durable patch with `pnpm patch` and `pnpm patch-commit` only if `pnpm install` reports that it no longer applies, keeping each hunk's behavior. Drop a patch or hunk only if 1.10.0 ships its behavior. Record the result in the task notes as an Upstream comparison section. Create one scratch install of the published 1.10.0 packages with neither patch applied; the five patch tests in criteria 5 to 9 must fail there.
3. Update every `Pi upstream:` marker for the moved packages to 1.10.0: the six comments in `pnpm-workspace.yaml` and the markers in the source files listed under **Borrowed from Pi** in `docs/pi-upstream.md`. Keep each marker's description accurate. `scripts/pi-upstream.ts`, part of `pnpm check`, checks that each marker names the installed version and that its file is listed. Update the `@1.9.0` patch path in `test/layers.test.ts`.
4. Update `docs/pi-upstream.md`: the `@1.10.0` patch names, the prose that names 1.9.0, and a new `Pi Durable 1.10.0 storage check` section with the recorded result. Keep the two rules added in `aab95bf98`. Run the storage check: Pi Durable 1.10.0 changes no storage file (`dist/storage/` is identical to 1.9.0; the SQLite schema stays at version 3) but moves `pi.tool` records to version 5. With a scratch patched 1.9.0 install, a patched 1.10.0 harness, a faux model and a disposable SQLite database, complete a turn, leave a `pi.tool` task pending, and close. Open the database under 1.10.0, compare the entries and task state, complete the pending work once, and close. Open a copy under patched 1.9.0 and record how it treats the version 5 `pi.tool` record (expect `task_too_old`). `PRAGMA quick_check` returns `ok` at each stage. Record the commands and results in the task notes.
5. Keep the 1.10.0 defaults. Do not adopt pending namespaces or other new features. Do not add the original `main` branch's `pi-ai` or `pi-coding-agent` patches: they serve four features that our line lacks (Pi Durable's grammar codemode tool, audio attachments to Codex Astra, pi-opentelemetry telemetry, and provider keys stored in Secrets). Do not change our own `codemode` tool.
6. Run the checks in the acceptance criteria. After the landing, restart the host so the running process loads the 1.10.0 packages.

### Scope

**Size:** one branch in `/repo/src`. Wide in the marker files and `pnpm-lock.yaml`; hand-written in a few files.

**Non-goals:**

- Do not move to another release. 1.10.0 is the newest release more than seven days old on 2026-12-19.
- Do not adopt new features of 1.10.0, such as pending tool namespaces, GPT-6.3 Astra or the MCP pending namespaces. Do not restore 1.9.0 behavior that 1.10.0 changes by default.
- Do not add the original `main` branch's `@earendil-works__pi-ai` or `@earendil-works__pi-coding-agent` patches for its grammar codemode, audio attachments, pi-opentelemetry or provider-keys-from-Secrets features.
- Do not change our own `codemode` tool to Pi Durable's `createCodemodeExtension`.
- Do not add a permanent test for the SQLite schema migration or the `pi.tool` version 5 migration. One-off migrations get no test; the storage check is a one-off procedure recorded in `docs/pi-upstream.md` and the task notes.
- Do not change `pi-claude-code`, which this line no longer depends on (removed with the Claude Code extension in ULT-151.1).

**Files:**

- `package.json`: the seven `@earendil-works` pins.
- `pnpm-workspace.yaml`: the Pi entries in `minimumReleaseAgeExclude`, the `patchedDependencies` keys, and the `Pi upstream:` comments.
- `pnpm-lock.yaml`: the 1.10.0 resolution and patch hashes.
- `patches/`: the `chord` and `pi-durable` patches renamed to `@1.10.0`, regenerated only if needed.
- `docs/pi-upstream.md`: the patch names, the prose that names 1.9.0, the markers, and the `Pi Durable 1.10.0 storage check` section.
- `extensions/`, `lib/`, `server/`, `shared/`, `web/src/`, `.ultimate/skills/measure-switch/copy-paused.ts`: the `Pi upstream:` markers, and any source or test that a 1.10.0 type or behavior change breaks.

**Related tasks:**

- ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old" (Done): the previous upgrade, whose scope, patch checks and checks this task follows.

### Decisions

1. The target release is 1.10.0, the newest `@earendil-works` Pi release published more than seven days ago on 2026-12-19: the task description and its registry check. [task]
2. The scope is the same as the last upgrade (ULT-148). [user]
3. Keep only our two patches, the `chord` and `pi-durable` patches, renamed to `@1.10.0`; do not add the original `main` branch's `pi-ai` and `pi-coding-agent` patches. [user]
4. Keep our own `codemode` tool and do not adopt the new 1.10.0 features. [user]
5. Run a short storage and rollback check for Pi Durable 1.10.0 and record a `Pi Durable 1.10.0 storage check` section in `docs/pi-upstream.md` and the task notes. [user]
6. Add the patch rule and the storage-check rule to `docs/pi-upstream.md`; landed from this refinement branch in `aab95bf98`. [user]

### Choices I made

- Move all seven `@earendil-works` packages together: the family releases on the same date, and `pi-durable` 1.10.0 depends on `chord`, `pi-ai`, `pi-codemode`, `pi-schema` and `pi-telemetry` at exactly 1.10.0.
- Update every `@earendil-works/*@1.9.0` entry in `minimumReleaseAgeExclude` to 1.10.0, including the transitive packages `pi-agent-core`, `pi-telemetry` and `pi-tui` and the `pi-schema` entry: they list the pinned versions like the other pinned packages. Remove an entry only if the lock file no longer holds that package.
- Keep each behavior that the two patches add, and regenerate a hunk only if it no longer applies: 1.10.0 ships none of those behaviors, and the patched upstream source files are unchanged.
- Use one scratch 1.10.0 install without the patches to prove that all five patch tests fail without them: one install covers criteria 5 to 9.
- Keep the 1.10.0 defaults for the prompt, `pi.tool` and code mode. Do not set anything to restore 1.9.0 behavior.
- Read "all installations" as the repository manifests and lock file from which every stack installs.
- Do not add a permanent test for the 1.10.0 shapes or the migration: the upgrade adds no Ultimate behavior of its own, `pnpm check` and the fast suite cover the shapes Ultimate reads, and one-off migrations get no test.
- Keep the upstream change for an in-flight code mode script: `CODEMODE_MODULE_VERSION` 2 to 3 makes a rerun end with an error. Add no workaround.
- The upstream comparison records that `github.com/earendil-works/pi` has no patch files in its history, and that the original `main` branch's extra patches were not added because our line has none of the features they serve.
- Restart the host after the landing so the running process loads 1.10.0: the upgrade changes the packages the process imports.

### Acceptance criteria

1. Every `@earendil-works` package dependency in the repository manifests names 1.10.0. Check: `grep -rn '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' --include=package.json --exclude-dir=node_modules .` prints 1.10.0 on every line and no 1.9.0.
2. The lock file resolves the Pi packages at 1.10.0 and a frozen install applies both patches. Check: `CI=true pnpm install --frozen-lockfile` exits 0, and `CI=true pnpm list --depth 0` lists the seven packages at 1.10.0.
3. Both versioned patches are renamed to `@1.10.0` and no `@1.9.0` patch remains. Check: `ls patches` lists `@earendil-works__chord@1.10.0.patch` and `@earendil-works__pi-durable@1.10.0.patch`, and no `@1.9.0.patch`.
4. No `1.9.0` version string remains except the history of the `Pi Durable 1.9.0 storage check` section. Check: `grep -rn "1\.9\.0" --exclude-dir=node_modules --exclude-dir=backlog --exclude=pnpm-lock.yaml .` prints only the lines of the `Pi Durable 1.9.0 storage check` section in `docs/pi-upstream.md`.
5. The chord patch keeps numeric SGR colours in output. Check: `test/ansi-output.test.ts` passes on the 1.10.0 install with the renamed patches, and fails on the scratch 1.10.0 install without the patches.
6. The pi-durable patch keeps transactional input placement and the input provenance marker. Check: `test/pi-durable-input.test.ts` and the test `projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen` in `extensions/conversations/test/conversations.test.ts` pass on the 1.10.0 install with the patches, and fail on the scratch 1.10.0 install without the patches.
7. The pi-durable patch keeps the compaction summary output limit. Check: `test/compaction-summary.test.ts` passes on the 1.10.0 install with the patches, and fails on the scratch 1.10.0 install without the patches.
8. The pi-durable patch keeps `Harness.hold()` and `Harness.release()` for pause. Check: `extensions/pause/test/pause.test.ts` passes on the 1.10.0 install with the patches, and fails on the scratch 1.10.0 install without the patches.
9. The pi-durable patch keeps the `NodeExecutionEnv` `spawn` option. Check: `test/node-execution-env-spawn.test.ts` passes on the 1.10.0 install with the patches, and fails on the scratch 1.10.0 install without the patches.
10. Every `Pi upstream:` marker names 1.10.0 and the marker check passes. Check: `node scripts/pi-upstream.ts` prints its checkmark line and exits 0.
11. The upstream comparison is recorded. Check: read the Upstream comparison section in the task notes; it covers every file in `patches/` and every entry under **Borrowed from Pi** in `docs/pi-upstream.md`, names the upstream change between `v1.9.0` and `v1.10.0`, and gives each one's result: kept, regenerated, dropped because 1.10.0 ships it, or a new patch with the behavior it fixes. It records that upstream has no patch files, that both patches remain, and that the original `main` branch's `pi-ai` and `pi-coding-agent` patches were not added.
12. A database written by patched 1.9.0 with a pending `pi.tool` task opens under patched 1.10.0 with its entries and task state intact, and the result under 1.9.0 is recorded. Check: with a scratch patched 1.9.0 install, the patched 1.10.0 harness, a faux model and a disposable SQLite database: complete a turn, leave a `pi.tool` task pending, and close; open under 1.10.0, compare the entries and task state, complete the pending work once, and close; open a copy under patched 1.9.0 and record the observed result for the version 5 `pi.tool` record (expect `task_too_old`). `PRAGMA quick_check` returns `ok` at each stage. Record the commands and results in the task notes, with `diff -r` of `dist/storage/` between the 1.9.0 and 1.10.0 packages (no differences) and the `pi.tool` version in `dist/harness/tool.js` (5).
13. `docs/pi-upstream.md` is current. Check: read the file; the patch names read `@1.10.0`, no `@1.9.0.patch` name remains, the upgrade instructions hold the two rule sentences from `aab95bf98`, and the file holds a `Pi Durable 1.10.0 storage check` section with the recorded result of criterion 12.
14. `pnpm check` exits 0 on the new packages. Check: run `pnpm check`; it exits 0; record the command and exit code in the task notes and the commit message. The branch runs the whole-repository check because the new package types are imported across `extensions/`, `lib/`, `server/`, `shared/`, `web/` and `test/`, and a file-level check misses a caller that the upgrade breaks.
15. The fast suite passes on the new packages. Check: run the fast-suite command from the lander settings in `/workspace/.ultimate/settings.json`; it exits 0; record the command, exit code and test counts in the task notes and the commit message. The branch needs the full fast suite because the upgrade changes shared harness types and behavior that tests across the repository exercise; use the worker and hook limits from that command so the host does not time out.
16. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review report (Draft 1 review, #317354)

Independent review of Draft 1 by the refinement-review agent. Findings and their results:

Evidence gaps (all minor, all fixed):

1. The claim that 1.10.0 changes no storage schema had no recorded comparison. Fixed: criterion 12 now requires the notes to record `diff -r` of `dist/storage/` between the 1.9.0 and 1.10.0 packages (no differences) and the `pi.tool` version (5); the `Pi Durable 1.10.0 storage check` section and criterion 13 record the result.
2. Criteria 1, 2, 3 and 10 did not cover the other `1.9.0` strings: `minimumReleaseAgeExclude` for `pi-agent-core`, `pi-telemetry`, `pi-tui` and `pi-schema`, the patch comment in `pnpm-workspace.yaml`, and `test/layers.test.ts`. Fixed: criterion 4 now greps the tree for `1.9.0` and allows only the `Pi Durable 1.9.0 storage check` history section; the patch marker grep in criterion 10 is removed because `scripts/pi-upstream.ts` checks marker versions. Choices now name all `@earendil-works/*@1.9.0` entries as moving.
3. Criteria 5 to 9 did not say the five tests share one scratch install. Fixed: Approach step 2 and Choices specify one scratch 1.10.0 install with neither patch, where all five tests fail; criteria 5 to 9 point to it.
4. Criteria 14 and 15 did not say where the command result is recorded. Fixed: they now require the command, exit code and test counts in the task notes and the commit message.
5. Post-landing checks could not be proved before submission and no criterion held them. Fixed: removed. Approach step 6 says to restart the host after the landing.

Documentation gaps (both fixed by user decision):

1. The rule for which patches this line carries was only in the task notes. The user chose the sentence "Keep only the patches and copies that this repository's code uses; do not add a patch that serves a feature it does not have." in `docs/pi-upstream.md`; committed in `aab95bf98` on this refinement branch; criterion 13 checks it stays.
2. The rule for when a Pi Durable storage check is required was missing. The user chose "Run a Pi Durable storage check when a release changes the SQLite schema or the stored version of a task, document or entry. Record it in a section named with the release version. When neither changes, keep the latest check." in `docs/pi-upstream.md`; committed in `aab95bf98`; criterion 13 checks it stays and criterion 12 follows it.

Gaps:

1. Whether a storage and rollback check is needed for `pi.tool` version 5 records (the user). Resolved by user decision: run a short storage and rollback check and record it (criterion 12 and the `Pi Durable 1.10.0 storage check` section in criterion 13).
2. Which `minimumReleaseAgeExclude` entries move (minor). Fixed: all `@earendil-works/*@1.9.0` entries move to 1.10.0, including the transitive packages, as recorded in Choices.

Too much (all fixed):

1. Removed "with 26-line offsets in `dist/harness/types.d.ts`" from Choices.
2. Shortened the "all installations" choice to the manifests and lock file and removed the unverified stack details.
3. Removed the marker grep from criterion 10.

**Final criteria check:** all 16 criteria name one check: a command's printed value, a fast test with its failing run on the unpatched 1.10.0 install, a recorded observation with the value or state to inspect, or the standard review criterion. Criteria 5 to 9 name fast tests at the smallest boundary that proves each patch behavior and their failing run on one scratch unpatched install. Criteria 12 and 13 are observations with the values to inspect. Criteria 14 and 15 record whole-repository checks with the reason they are needed. Criterion 16 is the standard review criterion, word for word. No criterion requires or includes a post-landing check; the restart is in the plan. Every check can be obtained before submission.

**Documentation check:** the two lasting rules are landed in `docs/pi-upstream.md` (aab95bf98). `docs/pi-upstream.md` is in the Files list with criterion 13 for the patch names, prose and `Pi Durable 1.10.0 storage check` section. No other document is made false by the change.

Approved by the user on 2026-12-19 in #317354 (Approve and request implementation), for the draft labeled 'Draft 2 (unapproved), #317354'. The approved plan and criteria are the task fields, not the draft notes.

Rejected: add the original main branch's pi-ai and pi-coding-agent patches, because our line lacks the four features they serve (Pi Durable grammar codemode, audio attachments, pi-opentelemetry telemetry, provider keys from Secrets).
Rejected: adopt Pi Durable's codemode tool and the new 1.10.0 features (pending namespaces, GPT-6.3 Astra, MCP pending namespaces).
Rejected: skip the storage check (options B and C of the review question); the user chose the short storage and rollback check.
Rejected: leave the two docs/pi-upstream.md rules out; the user agreed to both.

Refinement review outcome (Draft 1 review, resolved in Draft 2): 5 evidence-gap findings, all minor and fixed: (1) criterion 12 records diff -r of dist/storage between the 1.9.0 and 1.10.0 packages and the pi.tool version 5; (2) criterion 4 greps for 1.9.0 and allows only the Pi Durable 1.9.0 storage check section, and Choices name all @earendil-works/*@1.9.0 minimumReleaseAgeExclude entries; (3) Approach step 2 and Choices use one scratch unpatched 1.10.0 install for criteria 5 to 9; (4) criteria 14 and 15 record the command, exit code and test counts in the notes and commit message; (5) the Post-landing checks were removed and Approach step 6 states the host restart. Documentation gaps, both resolved by user decision: the patch rule and the storage-check rule were added to docs/pi-upstream.md. Gap 1, the storage and rollback check, resolved by user decision for a short check (criteria 12 and 13). Gap 2, which minimumReleaseAgeExclude entries move, settled in Choices: all @earendil-works/*@1.9.0 entries move to 1.10.0. Three too-much findings fixed: removed the patch offset detail, the unverified stack details and the duplicate marker grep.

Documentation landed from this refinement branch: docs/pi-upstream.md, commit aab95bf98 (only that file), recording the patch rule and the Pi Durable storage-check rule agreed in #317354. pnpm check exits 0 on that commit.

Implementation evidence, #320597 — commit 9e878251e681ddac6334281c8d65580e771d2749 on `ultimate/2d418b-320597`.

### Upstream comparison

Compared `github.com/earendil-works/pi` tags `v1.9.0..v1.10.0` (release commit `23b38e60d`; 340 commits; includes 1.9.1 on 2026-12-10 and 1.10.0 on 2026-12-11) against every file in `patches/` and every entry under **Borrowed from Pi** in `docs/pi-upstream.md`, and against the installed 1.9.0 and 1.10.0 packages.

Upstream has no patch files: neither tag has a `patches/` folder or a `.patch` file, and `package.json` has no `patchedDependencies` (the refinement check also found none in the repository's full history of 341 tags). Both our patches remain. The original `main` branch's `@earendil-works__pi-ai` and `@earendil-works__pi-coding-agent` patches were not added because our line lacks the four features they serve (Pi Durable's grammar codemode tool, audio attachments to Codex Astra, pi-opentelemetry telemetry, and provider keys stored in Secrets).

Upstream changes in this range:
- pi-durable 1.9.1: optional `FileSystem.openFileSearch` (`FileSearch`); a tool may declare its own `ToolRegistration.namespace`; untagged prompt section keys may be any non-empty text.
- pi-durable 1.10.0: pending tool namespaces (`ToolNamespace.pending`, `Extension.namespaces`, `NestedCallOptions.namespace`, `NestedToolExecutionResult.structured`); `pi.tool` moves to version 5 and its `migrate` reads older records; `CODEMODE_MODULE_VERSION` moves from 2 to 3; no storage file changes (`dist/storage/` is identical and the SQLite schema stays version 3).
- pi-coding-agent 1.9.1: the system prompt adds a `model` section naming the current model; Radius memberships; fixes (export header usage, resize/redraw cost on long transcripts, `pi update` Bun shebang, stdio MCP hang on exit, Windows MCP process-tree cleanup).
- pi-coding-agent 1.10.0: GPT-6.3 Astra; llama.cpp thinking levels from the chat template; faster long-transcript rendering; the `codemode` tool's `reachesTools` returns no tools; `pi.registerPendingNamespace()` / `pi.getPendingNamespaces()` and MCP pending namespaces; the Pi to Radius intro no longer plays; fixes (model section after a model switch, llama.cpp thinking levels, cache miss notice, duplicate `AGENTS.md`, Qwen Token Plan thinking toggle).
- chord 1.9.1: page base bundle is an ES module, lazy page modules, dynamic `import()` build errors and `BaseBundle.preload`; 1.10.0: a build refuses another path of a host package than the kind lists, and adds published API files (`AppApi.files`); `src/output.ts` is unchanged.
- pi-ai 1.10.0: `claudeCodeToolNames` option, GPT-6.3 Astra, Qwen Token Plan thinking fix; 1.9.1 changes version only; `src/utils/retry.ts` is unchanged.
- pi-codemode 1.10.0: pending namespaces (`CodemodeExecuteOptions.pendingNamespaces`, `findToolNamed()`, `pendingNamespaceOf()`, `toCodemodeIdentifier()`, the `names` entry) and comparable `__`-separated member names.
- pi-mcp 1.9.1: `StdioTransport.close()` finishes at its deadline when a process holds output open, and on Windows kills server process trees on exit; pi-schema and pi-telemetry change version only; pi-tui has rendering performance fixes only.

Patches:
- `patches/@earendil-works__chord@1.10.0.patch` (renamed from `@1.9.0`): **kept**. Upstream did not change `packages/chord/src/output.ts` (`dist/output.js`) between `v1.9.0` and `v1.10.0`, and 1.10.0 does not keep numeric SGR colours. The patch content is unchanged and applies to the published chord 1.10.0 package (`git apply --check` exits 0).
- `patches/@earendil-works__pi-durable@1.10.0.patch` (renamed from `@1.9.0`): **regenerated for the new line numbers only**. Upstream changed none of the source files that the patch's hunks change (`packages/durable/src/env/node.ts`, `harness/compaction.ts`, `harness/generation.ts`, `harness/harness.ts`, `harness/inbox.ts`, `harness/scheduler.ts`, `harness/submissions.ts`, `session/session.ts`, `session/transaction.ts`, `types.ts` are identical between tags); `packages/durable/src/harness/types.ts` changed for the pending-namespace types, which shifts two hunks in `dist/harness/types.d.ts` by 26 lines. Running `pnpm install` with the renamed patch failed because pnpm's patcher refused the offset, so those two hunk headers changed to `@@ -949,6 +949,9 @@` and `@@ -1030,6 +1033,8 @@`; the hunk content is unchanged. Every hunk's behavior remains ours: 1.10.0 ships none of transactional input-placement hooks, input provenance, `Harness.hold()/release()`, the `NodeExecutionEnv` `spawn` option, or the model output limit for compaction summaries.

Borrowed entries:
- `server/http.ts`: upstream `pi-coding-agent/src/core/http-dispatcher.ts` is unchanged; **kept**, marker 1.10.0.
- `pnpm-workspace.yaml`: **kept**, with patch names, keys, two comment paths and six markers updated to 1.10.0, and the pi-durable patch rebased as above; upstream has no patches.
- `extensions/messages/server.ts`: beforeInput hook from the pi-durable patch; 1.9.1 and 1.10.0 changes (`openFileSearch`, namespaces, `pi.tool` version 5) do not add transactional input-placement hooks; **kept**, marker 1.10.0.
- `extensions/prompt/server.ts` (hook): same; **kept**, marker 1.10.0.
- `extensions/conversations/server.ts`: same; **kept**, marker 1.10.0.
- `extensions/setup/server.ts`: same; **kept**, marker 1.10.0.
- `extensions/models/server.ts`: same; `packages/durable/src/harness/generation.ts` is unchanged, so the failed-run "continue" boundary still needs the patched hook; **kept**, marker 1.10.0.
- `extensions/pause/server.ts`: `packages/durable/src/harness/scheduler.ts` and `harness.ts` are unchanged, and 1.10.0 ships no scheduler hold; **kept**, marker 1.10.0.
- `extensions/coding-tools/diff.tsx`: upstream `pi-durable/src/tools/edit.ts` and `edit-diff.ts` are unchanged; **kept**, marker 1.10.0.
- `extensions/prompt/server.ts` (tool guidance): upstream `pi-coding-agent/src/core/system-prompt.ts` adds the `model` section and `SystemPromptModel` handling after the copied tool-guidance sections; `src/core/tools/*.ts` changes only `file-mutation-queue.ts` (Windows casing queue), not the copied guidance; the copied guidance text and per-tool prompt contributions remain unexported; **kept**, marker 1.10.0.
- `web/src/app/model.ts`: `pi-durable/src/harness/tool.ts` changes for pending namespaces, `NestedToolExecutionResult.structured` and `pi.tool` version 5; the trailing `<harness>` text block and tool-result content shape are unchanged; **kept**, marker 1.10.0.
- `web/src/sdk/format.ts`: upstream `pi-coding-agent/src/modes/interactive/components/footer.ts` is unchanged and `formatTokens` is still not exported; **kept**, marker 1.10.0.
- `web/src/sdk/events.ts`: upstream `pi-coding-agent/src/core/event-bus.ts` is unchanged and no browser-safe bus is exported; **kept**, marker 1.10.0.
- `extensions/coding-tools/web.tsx`: upstream `pi-durable/src/tools/bash.ts` and `edit.ts` are unchanged; **kept**, marker 1.10.0.
- `server/tool-arguments.ts`: upstream `pi-ai/src/utils/retry.ts` is unchanged, so `RETRYABLE_PROVIDER_ERROR_PATTERN` wording and retry behavior are unchanged; **kept**, marker 1.10.0.
- `.ultimate/skills/measure-switch/copy-paused.ts`: `pi-durable/src/storage/sqlite/migrations.ts` is unchanged and `packages/durable/src/storage/` is identical between tags; the SQLite schema stays version 3, so the `pause.state` delta and `document_revisions` / `durable_metadata.next_seq` format still applies; **kept**, marker 1.10.0.
- `extensions/subagents/server.ts`: the `pi-durable/src/harness/tool.ts` changes do not alter `ToolTaskInput.assistant` (input `kind: "model"`, `assistant: EntryId`); **kept**, marker 1.10.0.
- `extensions/automations/providers/codemode.ts`: same `src/harness/tool.ts` change; starting a `ToolTask` with a code-written `kind: "model"` assistant entry still works, and 1.10.0 adds no public API for it; **kept**, marker 1.10.0.
- `lib/skills.ts`: upstream `pi-coding-agent/src/core/agent-session.ts` changes the system-prompt model handling and `getSystemPromptOptions()`; `_expandSkillCommand` and its block format are unchanged and still unexported; **kept**, marker 1.10.0.

### Storage check (criterion 12)

Scratch installs: `/home/node/tmpx/ult172/scratch-1.9-patched` (seven packages at 1.9.0 with `patches/@earendil-works__chord@1.9.0.patch` and `patches/@earendil-works__pi-durable@1.9.0.patch`) and `/home/node/tmpx/ult172/scratch-1.10-patched` (seven packages at 1.10.0 with the renamed `@1.10.0` patches). `pnpm install` exited 0 in both and the patches applied (`private spawn` present in `dist/env/node.d.ts`). `diff -r` of `dist/storage/` between the 1.9.0 and 1.10.0 packages printed nothing and exited 0. `dist/harness/tool.js` declares `name: "pi.tool", version: 5` in 1.10.0 (version 4 in 1.9.0); `CODEMODE_MODULE_VERSION` is 3 in 1.10.0 (2 in 1.9.0).

Commands and results:
- Stage 1 `cd /home/node/tmpx/ult172/scratch-1.9-patched && node step1-write.mjs`: completed one turn (entry `pi.assistant` "first answer"), then submitted a second input whose faux tool call `wait_for_reply` parked on the `check.reply` signal. Closed with submission 13 pending; 5 entries; `pi.generation` task 14 was `waiting` and `pi.tool` task 16 was `sleeping` with record `version: 4`; live tool slot was `{status:"sleeping",taskId:16}`; `PRAGMA quick_check` returned `ok`; `durable_schema` version 3.
- Stage 2 `cd /home/node/tmpx/ult172/scratch-1.10-patched && node step2-upgrade.mjs`: opened the same database with patched 1.10.0. On open, all 5 entries matched (`entriesMatch: true`), task 14 `waiting` and task 16 `sleeping` matched. Delivering signal `{text:"resumed"}` returned `"delivered"`; pending submission 13 settled `"done"`; the pending work completed once: one new `pi.tool-result` entry (id 17, "got resumed"), one new `pi.assistant` entry (id 19, "second answer"), one faux model call, and no live tasks remained. The completed `pi.tool` record is now `version: 5` and `terminal`. `PRAGMA quick_check` returned `ok`; schema stayed version 3. Then submitted a third input under 1.10.0; a new `pi.tool` task 24 parked as `sleeping` with record `version: 5`. Closed and wrote `upgraded-copy.sqlite`.
- Stage 3 `cd /home/node/tmpx/ult172/scratch-1.9-patched && node step3-rollback.mjs`: opened `upgraded-copy.sqlite` with patched 1.9.0. The copy has pi.tool record 16 (terminal, version 5) and record 24 (sleeping, version 5). The 1.9.0 task graph reported task 24 `{status:"sleeping", blocked:"task_too_old"}`; `task_too_old` is the observed result for the version 5 record. `PRAGMA quick_check` returned `ok`.

### Acceptance evidence

1. Manifests: `grep -rn '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' --include=package.json --exclude-dir=node_modules .` prints 7 lines, all `package.json` with 1.10.0; no 1.9.0.
2. Lock/patches: `CI=true pnpm install --frozen-lockfile` exited 0; `CI=true pnpm list --depth 0` lists the seven packages at 1.10.0.
3. Patches: `ls patches` lists `@earendil-works__chord@1.10.0.patch` and `@earendil-works__pi-durable@1.10.0.patch`; no `@1.9.0.patch`.
4. No 1.9.0 outside the history: `grep -rn "1\.9\.0" --exclude-dir=node_modules --exclude-dir=backlog --exclude=pnpm-lock.yaml .` prints only the three lines of the `Pi Durable 1.9.0 storage check` section in `docs/pi-upstream.md`.
5. Chord patch: `test/ansi-output.test.ts` passes (13 tests) on the patched 1.10.0 install; on the scratch unpatched 1.10.0 install it fails 7 tests, e.g. `expected 'Heading\n\t[brackets] reset' to be '\u001b[1m\u001b[94mHeading\u001b[22;3…'`.
6. Pi-durable input placement/provenance: `test/pi-durable-input.test.ts` passes (4 tests) and the test `projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen` in `extensions/conversations/test/conversations.test.ts` passes on patched 1.10.0 (all 16 conversations tests pass). On scratch unpatched 1.10.0, `test/pi-durable-input.test.ts` fails 2 tests (`expected +0 to be 1`) and the conversations test fails at its title assertion (`expected undefined to be ' Typed request '`).
7. Compaction summary limit: `test/compaction-summary.test.ts` passes (1 test) on patched 1.10.0; on scratch unpatched 1.10.0 it fails `expected 13107 to be 16384`.
8. Pause hold: `extensions/pause/test/pause.test.ts` passes (19 tests) on patched 1.10.0; on scratch unpatched 1.10.0 it fails 14 of 19 tests, with `TypeError: harness.hold is not a function`.
9. NodeExecutionEnv spawn: `test/node-execution-env-spawn.test.ts` passes (1 test) on patched 1.10.0; on scratch unpatched 1.10.0 it fails `expected [] to have a length of 1 but got +0`.
10. Markers: `node scripts/pi-upstream.ts` prints `✓ 18 Pi couplings listed in docs/pi-upstream.md, each present and marked.` and exits 0; grep for `Pi upstream: @earendil-works/<pkg>@1.9.0` prints nothing.
11. Upstream comparison: the section above covers both patch files and every Borrowed entry, names upstream changes in `v1.9.0..v1.10.0`, records no upstream patch files, both patches kept, and no `main` pi-ai/pi-coding-agent patches added.
12. Storage check: the section above records `diff -r dist/storage/` (no differences), the `pi.tool` version (5), and the commands and results of stages 1 to 3, including `PRAGMA quick_check` `ok` at each stage and `task_too_old` under patched 1.9.0.
13. Docs: `docs/pi-upstream.md` names `@1.10.0` patches, has no `@1.9.0.patch` name, keeps the two rule sentences from `aab95bf98` (lines 24 and 26), and holds the `Pi Durable 1.10.0 storage check` section with the recorded result.
14. `pnpm check` exited 0 (whole-repository lint/type/format check, dependency graph, and 18 Pi couplings); log at `/home/node/tmpx/ult172/check.log`.
15. Fast suite `pnpm test --maxWorkers 2 --hookTimeout 15000` exited 0: 364 files, 2524 tests passed in 338.12s; log at `/home/node/tmpx/ult172/full-test.log`.
16. Code review: see the Review section below.

Mutation: `pnpm test:mutation:ranges 86de82de05614b1841f7901c60297780c1adb920 HEAD` printed 18 comment-only ranges; `pnpm test:mutation --mutate ... --testFiles test/layers.test.ts,test/skills.test.ts,test/ansi-output.test.ts,test/pi-durable-input.test.ts,test/compaction-summary.test.ts,test/node-execution-env-spawn.test.ts,extensions/conversations/test/conversations.test.ts,extensions/pause/test/pause.test.ts --force` instrumented 17 files with 0 mutants (0 killed, 0 survived, 0 no coverage; 80-test dry run passed).

Drift/divergence: None from the approved plan. The pi-durable patch is rebased for the two shifted hunks because pnpm refused the offset; no hunk was dropped or changed.

Review, #321514, range 86de82de05614b1841f7901c60297780c1adb920..9e878251e681ddac6334281c8d65580e771d2749: APPROVED
- [P3] Pause test failure on the unpatched install is overstated in the notes and commit message, task notes criterion 8: no change: the log has one `TypeError: harness.hold is not a function` and the other failures are timeouts and assertions that follow from the missing hold; 14 of 19 tests fail without the patch, so the criterion holds.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T14:05:16Z

---

Landing audit #321618 checked 9e87825: passed.
- Criterion 1: met. A grep of package.json in the worktree prints 1.10.0 on all seven @earendil-works lines, and no other package.json names these packages.
- Criterion 2: met. pnpm-lock.yaml resolves the packages at 1.10.0 with the patch hashes for chord and pi-durable. The notes and the commit message record that CI=true pnpm install --frozen-lockfile exited 0 and CI=true pnpm list --depth 0 lists the seven packages at 1.10.0.
- Criterion 3: met. ls patches prints @earendil-works__chord@1.10.0.patch and @earendil-works__pi-durable@1.10.0.patch, and no @1.9.0 patch.
- Criterion 4: met. A grep for 1\.9\.0 outside node_modules, backlog and pnpm-lock.yaml prints only lines 45, 48 and 51 of docs/pi-upstream.md, all in the Pi Durable 1.9.0 storage check section.
- Criterion 5: met. The notes and the commit message record that test/ansi-output.test.ts passes (13 tests) on the patched 1.10.0 install and fails 7 tests on the scratch unpatched 1.10.0 install.
- Criterion 6: met. The notes record that test/pi-durable-input.test.ts (4 tests) and the named conversations test pass on patched 1.10.0, and both fail on the scratch unpatched 1.10.0 install (2 failures and a title assertion failure).
- Criterion 7: met. The notes record that test/compaction-summary.test.ts passes on patched 1.10.0 and fails on the scratch unpatched 1.10.0 install with 13107 against 16384.
- Criterion 8: met. The notes record that extensions/pause/test/pause.test.ts passes (19 tests) on patched 1.10.0 and fails 14 of 19 on the scratch unpatched 1.10.0 install with harness.hold is not a function. The P3 finding of review #321514 on the wording needs no result.
- Criterion 9: met. The notes record that test/node-execution-env-spawn.test.ts passes on patched 1.10.0 and fails on the scratch unpatched 1.10.0 install with an empty array of length 0.
- Criterion 10: met. A grep of the worktree shows every Pi upstream marker names 1.10.0. The notes record that node scripts/pi-upstream.ts prints its checkmark line for 18 couplings and exits 0.
- Criterion 11: met. The Upstream comparison section covers both patch files and all 19 Borrowed from Pi entries for the 18 files that the marker check lists. It names the v1.9.0..v1.10.0 changes, gives each result (chord kept, pi-durable rebased for line numbers only, each entry kept), and records no upstream patch files, both patches kept, and no main pi-ai or pi-coding-agent patches added.
- Criterion 12: met. The Storage check section of the notes records the scratch 1.9.0 and 1.10.0 installs, diff -r of dist/storage/ with no differences, the pi.tool version 5 in dist/harness/tool.js, the three stages with their commands, entries and task state matching, the single completion of the pending work, PRAGMA quick_check ok at each stage, and task_too_old under patched 1.9.0.
- Criterion 13: met. docs/pi-upstream.md names the @1.10.0 patches, holds no @1.9.0.patch name, holds the two rule sentences from aab95bf98, and holds a Pi Durable 1.10.0 storage check section that records the schema at version 3 and the three-stage result.
- Criterion 14: met. The task notes and the commit message record pnpm check with exit 0. The command is the one in the lander checks of /workspace/.ultimate/settings.json.
- Criterion 15: met. The task notes and the commit message record pnpm test --maxWorkers 2 --hookTimeout 15000 with exit 0, 364 files and 2524 tests passed. This is the fast-suite command in /workspace/.ultimate/settings.json.
- Criterion 16: met. Review #321514 covers range 86de82de05614b1841f7901c60297780c1adb920..9e878251e681ddac6334281c8d65580e771d2749, which ends at the submitted tip. It holds one P3 finding with a no change result and no P0 to P2 finding.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as ca20851e038546447d19ae4c3101fb03b1b769bf on ulti-agent-main (#24069), 2 commits.

The branch moves the seven @earendil-works Pi packages from 1.9.0 to 1.10.0 in package.json, pnpm-workspace.yaml and pnpm-lock.yaml, renames both patches to @1.10.0, and rebases two hunk headers of the pi-durable patch for the new line numbers in dist/harness/types.d.ts. Every Pi upstream marker and every Borrowed from Pi entry is updated to 1.10.0, docs/pi-upstream.md records the upstream comparison and a Pi Durable 1.10.0 storage check, and the notes record the storage check commands and results, including task_too_old under patched 1.9.0. The commit message records the failing run on a scratch unpatched 1.10.0 install, the passing fast suite (364 files, 2524 tests), pnpm check exit 0 and the mutation run. The recorded code review covers the submitted tip and holds one P3 finding with no change. The host still needs a restart after the landing to load the new packages.
<!-- SECTION:FINAL_SUMMARY:END -->

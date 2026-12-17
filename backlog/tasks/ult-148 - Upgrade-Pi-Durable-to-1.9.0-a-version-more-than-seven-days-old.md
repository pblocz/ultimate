---
id: ULT-148
title: Upgrade Pi Durable to 1.9.0, a version more than seven days old
status: Done
assignee: []
created_date: '2026-12-17T11:44:52Z'
updated_date: '2026-12-17T15:06:49Z'
labels:
  - dependencies
  - pi
dependencies: []
type: chore
ordinal: 181000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "list the number of Pi durable versions that are out there... I need to use a version that is more than seven days old. So if the latest is newer than that, I cannot use it. So why don't you give me the latest version of Pi Durable that would be usable that is more than seven days old and create a task to update all installations to use it. The task should contain that it should check the upstream repository to see how they have made the changes or what patches they have done, to see if they apply to our installations and what other patches we would need to add."

Registry check on 2026-12-17T11:44Z from npm for `@earendil-works/pi-durable`:

- 27 versions exist, from `0.0.1` (2026-09-19) to `1.10.0` (2026-12-11T22:20Z).
- `1.10.0` is 5.6 days old and `1.9.1` (2026-12-10T21:45Z) is 6.6 days old, so neither is more than seven days old.
- The newest version more than seven days old is `1.9.0`, published 2026-12-09T21:06Z (7.6 days old).
- The checkout pins every `@earendil-works/*` package to `1.7.0` in `package.json` and `pnpm-workspace.yaml` (`@earendil-works/pi-durable`, `pi-ai`, `pi-coding-agent`, `chord`, `pi-codemode`, `pi-mcp`, `pi-schema`, `pi-telemetry`, `pi-tui`, `pi-agent-core`). The registry reports `1.10.0` as the newest for the family.
- `patches/@earendil-works__pi-durable@1.7.0.patch` and `patches/@earendil-works__chord@1.7.0.patch` exist, `pnpm-workspace.yaml` registers them, `docs/pi-upstream.md` describes the couplings and the `Pi upstream:` markers, and `scripts/pi-upstream.ts` (part of `pnpm check`) checks that every marker names the installed version.
- The upstream repository is `github.com/earendil-works/pi`, package folder `packages/durable`.

The task must compare the upstream changes between the installed version and `1.9.0` with our patches: see how upstream made each change and whether our patches still apply, need a rewrite, or are now upstream, and which new patches our installations need. It must then update all installations to `1.9.0` and keep the checks (`pnpm check`, `pnpm test`, the upstream marker check) and the storage check in `docs/pi-upstream.md` current.

Related record: ULT-68 "Upgrade Pi Durable to the newest version" is open in `To refine` and names the older `1.6.0` pin.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every `@earendil-works` package dependency in the manifests names 1.9.0. Check: `grep -rn '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' package.json extensions/claude-code/package.json` prints 1.9.0 on every line and no 1.7.0.
- [x] #2 The lock file resolves the Pi packages at 1.9.0 and a frozen install applies both `@1.9.0` patches. Check: `CI=true pnpm install --frozen-lockfile` exits 0, and `CI=true pnpm list --depth 0` lists the seven packages at 1.9.0 and `@earendil-works/pi-claude-code@0.1.0`.
- [x] #3 Both versioned patches are renamed to `@1.9.0` and no `@1.7.0` patch remains. Check: `ls patches` lists `@earendil-works__chord@1.9.0.patch`, `@earendil-works__pi-durable@1.9.0.patch` and `@earendil-works__pi-claude-code@0.1.0.patch`, and no `@1.7.0.patch`.
- [x] #4 The chord patch keeps numeric SGR colours in output. Check: `test/ansi-output.test.ts` passes on the 1.9.0 install with the regenerated patch, and fails on a scratch 1.9.0 install without the chord patch.
- [x] #5 The pi-durable patch keeps transactional input placement and the input provenance marker. Check: `test/pi-durable-input.test.ts` and the test `projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen` in `extensions/conversations/test/conversations.test.ts` pass with the regenerated patch, and fail on a scratch 1.9.0 install without those patch hunks.
- [x] #6 The pi-durable patch keeps the compaction summary output limit. Check: `test/compaction-summary.test.ts` passes with the regenerated patch, and fails on a scratch 1.9.0 install without that patch hunk.
- [x] #7 The pi-durable patch keeps `Harness.hold()` and `Harness.release()` for pause. Check: `extensions/pause/test/pause.test.ts` passes with the regenerated patch, and fails on a scratch 1.9.0 install without that patch hunk.
- [x] #8 The pi-durable patch keeps the `NodeExecutionEnv` `spawn` option. Check: one new fast test in `test/` passes a fake `spawn` function to `new NodeExecutionEnv({ cwd, spawn })`, runs a command, and asserts that the fake function started it; the test passes with the regenerated patch and fails on a scratch 1.9.0 install without that patch hunk.
- [x] #9 Every `Pi upstream:` marker for the moved packages names 1.9.0, and the marker check passes. Check: `node scripts/pi-upstream.ts` prints its checkmark line and exits 0, and `grep -rn 'Pi upstream: @earendil-works/\(pi-durable\|pi-ai\|pi-coding-agent\|chord\|pi-codemode\|pi-mcp\|pi-schema\)@1\.7\.0' --exclude-dir=node_modules --exclude-dir=backlog .` prints nothing.
- [x] #10 The upstream comparison is recorded. Check: read the Upstream comparison section in the task notes; it covers every file in `patches/` and every entry under "Borrowed from Pi" in `docs/pi-upstream.md`, names the upstream change between `v1.7.0` and `v1.9.0`, and gives each one's result: kept, regenerated, dropped because 1.9.0 ships it, or a new patch with the behavior it fixes.
- [x] #11 `docs/pi-upstream.md` names the 1.9.0 patches and holds a `Pi Durable 1.9.0 storage check` section with the recorded result. Check: read the file; the patch names read `@1.9.0`, no `@1.7.0.patch` name remains, and the section states the schema moves from version 2 to 3, `PRAGMA quick_check` returns `ok` at each stage, the state comparisons match, and rollback restores the pre-upgrade backup because 1.7.0 refuses schema version 3.
- [x] #12 A database written by patched 1.7.0 opens under patched 1.9.0 with its state intact. Check: run the procedure in the `Pi Durable 1.9.0 storage check` section with a scratch install of patched 1.7.0, the patched 1.9.0 harness, a faux model and a disposable SQLite database: complete a turn, set a Telegram chat binding and a polling offset, close with an input placed but not run, open under 1.9.0, compare the entries and Telegram state, complete the pending input once, advance the polling offset, and close; `PRAGMA quick_check` returns `ok` at each stage and the schema moves to version 3. Open a copy of the upgraded database under patched 1.7.0 and record the refusal text. Record the commands and results in the task notes.
- [x] #13 `.ultimate/skills/measure-switch/copy-paused.ts` finds the `pause.state` document in a schema-version-3 database and pauses the copy. Check: run the script on a scratch copy of a 1.9.0 database that holds a `pause.state` document; it exits 0, the copy holds one new delta revision in `document_revisions` with `next_seq` advanced by one, and opening the copy under 1.9.0 reads `pause.state` with `paused: true`.
- [x] #14 `pnpm check` exits 0 on the new packages. Check: run `pnpm check`; it exits 0. The branch runs the whole-repository check because the new package types are imported across `extensions/`, `lib/`, `server/`, `shared/`, `web/` and `test/`, and a file-level check misses a caller that the upgrade breaks.
- [x] #15 The fast suite passes on the new packages. Check: run the fast-suite command from the active workspace lander settings in `/workspace/.ultimate/settings.json`; it exits 0. The branch needs the full fast suite because the upgrade changes shared Harness behavior that tests across the repository exercise; use the worker and hook limits from that command so the host does not time out.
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

Ultimate pins the `@earendil-works` Pi packages at 1.7.0, published 2026-11-27. The user requires a release that was published more than seven days ago. On 2026-12-17 the newest such release is 1.9.0 (published 2026-12-09 21:06 UTC). 1.9.1 and 1.10.0 are younger than seven days.

The move from 1.7.0 to 1.9.0 carries releases 1.8.0 and 1.9.0. They add breaking changes and behavior changes that touch this repository:

- Indexed strings are stored as plain text, and `SqliteStorage` migrates rows to schema version 3. `.ultimate/skills/measure-switch/copy-paused.ts` queries `documents.kind = '"pause.state"'`, so it finds no document after the migration.
- Only the prompt sections and tools that changed are sent, in one `pi.system` entry. `extensions/context/breakdown.ts` folds an older remove-all entry into its re-add, and these entries change shape.
- `pi.live` is version 4, with a `from` field on a retry backoff.
- Code mode gets `api()` and an `inlineBudget` default of 0, so the `codemode` section and tool description change.
- Chord 1.8.0 has breaking API changes. Ultimate imports only `context`, `json`, `delta` and `output`.

The repository's three patches, its `Pi upstream:` markers, `docs/pi-upstream.md` and its storage check all describe 1.7.0. The patches for chord and pi-durable must be renamed and rechecked against 1.9.0.

**Why:** "I need to use a version that is more than seven days old... create a task to update all installations to use it. The task should contain that it should check the upstream repository to see how they have made the changes or what patches they have done, to see if they apply to our installations and what other patches we would need to add." Success: every installation runs the Pi packages at 1.9.0, with each patch and coupling rechecked against upstream and the checks and the storage check current.

### Outcome

Ultimate runs on the `@earendil-works` Pi packages at 1.9.0. Its patches are regenerated or dropped by the upstream comparison, its couplings and `docs/pi-upstream.md` are current, and `pnpm check` and `pnpm test` pass. The manifests and the lock file carry the 1.9.0 pins.

### Approach

```mermaid
flowchart LR
  manifests["package.json, extensions/claude-code/package.json"] --> install["pnpm install (pnpm-lock.yaml)"]
  install --> packages["@earendil-works at 1.9.0"]
  upstream["upstream v1.7.0..v1.9.0"] --> compare["compare each patch and coupling"]
  compare --> kept["patches @1.9.0, markers, docs"]
  packages --> check["pnpm check and pnpm test"]
  packages --> storage["a 1.7.0 database opens under 1.9.0"]
```

1. Change the family version from 1.7.0 to 1.9.0 in `package.json`, `extensions/claude-code/package.json`, and the Pi entries in `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and `patchedDependencies`). Run `pnpm install` to update `pnpm-lock.yaml`. It adds `@earendil-works/pi-images@0.1.1` and `@silvia-odwyer/photon@0.3.3` as transitive packages.
2. Compare upstream tags `v1.7.0` and `v1.9.0` of `github.com/earendil-works/pi` with our three patches and the couplings in `docs/pi-upstream.md`. For each patch hunk, each copied code and each marker, find the upstream change to the same code and whether 1.9.0 ships that behavior now. Rename the chord and pi-durable patches to `@1.9.0`. When the new code around a hunk changed, regenerate the hunk with `pnpm patch` and `pnpm patch-commit`, and keep its behavior. Drop a patch or a coupling when 1.9.0 ships it. Add a new patch only when a check or a required behavior fails on 1.9.0 without one. Record the result in the task notes.
3. Migrate the code and the tests to the 1.8.0 and 1.9.0 shapes: the plain-text indexed strings, the changed chord API where an imported entry point changed, the new `pi.system` entries, `pi.live` version 4, and the code mode changes. Change `copy-paused.ts` to query `kind = 'pause.state'`. Update the 1.7.0 markers for the moved packages to 1.9.0. Keep the `pi-claude-code` pin, its `@0.1.0` patch and its markers.
4. Update `docs/pi-upstream.md`: the patch names, the prose that names 1.7.0, and a new `Pi Durable 1.9.0 storage check` section with the recorded result. Run the check: a database written by patched 1.7.0 must open under patched 1.9.0 with its state. Record that 1.7.0 refuses schema version 3, so rollback restores the pre-upgrade backup.
5. Keep the 1.9.0 defaults. Do not configure `inlineBudget` or another setting to restore 1.7.0 behavior.
6. Run the checks in the acceptance criteria.

### Scope

**Size:** one branch in `/repo/src`. Wide in the marker files and the tests; hand-written in a few source files.

**Non-goals:**
- Do not move to 1.9.1 or 1.10.0. They are younger than seven days.
- Do not adopt new features of 1.8.0 or 1.9.0, and do not restore 1.7.0 behavior that 1.9.0 changes by default.
- Do not change the `pi-claude-code` pin, its `@0.1.0` patch, or its markers.
- Do not add a permanent test for the SQLite migration. The storage check is a one-off procedure recorded in `docs/pi-upstream.md` and the task notes.
- Do not update the stale `1.3.0` patch name in `extensions/pause/README.md`. It is prose, and it does not belong to this upgrade.
- Do not weaken or remove a patch to make it apply. Keep every behavior that a patch adds, unless 1.9.0 now ships it.

**Files:**
- `package.json`: the seven `@earendil-works` pins.
- `extensions/`: the `pi-ai` and `pi-coding-agent` pins in `extensions/claude-code/package.json`, the `Pi upstream:` markers, and the source and tests that the 1.9.0 shapes and behavior change.
- `lib/`: the `Pi upstream:` markers and the copied code that the upgrade changes.
- `server/`: the `Pi upstream:` markers and any Pi shape that the upgrade changes.
- `shared/`: any Pi shape that the upgrade changes.
- `web/src/`: the `Pi upstream:` markers and any Pi shape that the upgrade changes.
- `pnpm-workspace.yaml`: the Pi entries in `minimumReleaseAgeExclude`, the `patchedDependencies` keys, and the patch markers in its comments.
- `pnpm-lock.yaml`: the 1.9.0 resolution, the new transitive packages, and the patch hashes.
- `patches/`: the chord and pi-durable patches renamed to `@1.9.0` and regenerated where the 1.9.0 code changed.
- `docs/pi-upstream.md`: the patch names, the prose, the markers, and the `Pi Durable 1.9.0 storage check` section.
- `.ultimate/skills/measure-switch/copy-paused.ts`: the plain-text `pause.state` query and its marker.

**Related tasks:**
- ULT-68 "Upgrade Pi Durable to the newest version": the user chose to close it as replaced by this task.
- ULT-62 "Track the dependencies the project builds on": it will track the Pi versions. It has no order requirement against this work.

### Decisions

1. The target release is 1.9.0, the newest `@earendil-works/pi-durable` release published more than seven days ago on 2026-12-17. 1.9.1 and 1.10.0 are younger. [user: the task description and its registry check]
2. ULT-68 "Upgrade Pi Durable to the newest version" is closed as replaced by this task. [user]
3. The seven-day rule is recorded in `docs/pi-upstream.md`. [user]

### Choices I made

- Move all seven `@earendil-works` packages together: `pi-durable` 1.9.0 requires `chord`, `pi-ai`, `pi-codemode`, `pi-schema` and `pi-telemetry` at exactly 1.9.0, and the family releases on the same dates.
- Keep the `pi-claude-code` pin, its `@0.1.0` patch and its markers: it is a GitHub dependency with `*` peers, and ULT-69 left it unchanged.
- Update the Pi entries in `minimumReleaseAgeExclude` to 1.9.0 instead of removing them: this follows ULT-69 and keeps the pinned versions listed like the other pinned packages.
- Keep each behavior that a patch adds and regenerate a hunk that no longer applies: 1.9.0 still does not ship transactional `beforeInput` placement, input provenance, `Harness.hold()`/`release()`, the `NodeExecutionEnv` spawn option, the compaction summary limit, or numeric SGR colours in `sanitizeOutput`.
- Keep the 1.9.0 defaults for `pi.system`, `pi.live` and code mode. Do not set `inlineBudget` to restore 1.7.0 behavior.
- Read "all installations" as the repository manifests and lock file from which every stack installs: the server stack mounts `./src` at `/opt/ultimate` and runs `pnpm install` at start; the assist stack resets to `ulti-agent-main` and installs at start.
- Add one fast test for the `NodeExecutionEnv` spawn option: it is the patch hunk that fails to apply, and no fast test covers it today.
- Record the storage check as a one-off procedure in `docs/pi-upstream.md` and the task notes, with no permanent test: the project gives one-off migrations no test.

**Post-landing checks:**
- After the landing, the main checkout `/repo/src` (mounted at `/opt/ultimate`) holds `@earendil-works/pi-durable` 1.9.0. The lander setup runs `pnpm install --frozen-lockfile --prefer-offline`. Check that `node -e "console.log(require('/repo/src/node_modules/@earendil-works/pi-durable/package.json').version)"` prints `1.9.0`. Restart the host or the container to make the running process load the new packages.
- When the landing is pushed, the assist stack installs 1.9.0 at its next start, because its start script resets to `ulti-agent-main` and runs `pnpm install`. Check its installed `pi-durable` version after a start.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #275048: The user chose to close ULT-68 "Upgrade Pi Durable to the newest version" as replaced by ULT-148. Apply this at approval: move ULT-68 to Done with a summary that points to ULT-148 as its replacement. Reason: ULT-68 describes the same upgrade to then-newest 1.8.0; ULT-148 sets the target to 1.9.0, the newest release that was published more than seven days ago.

Refinement in progress, #275048: The user agreed to record the seven-day Pi release rule in docs/pi-upstream.md. Added one sentence before the "On a Pi upgrade" instruction: "Choose the newest release of the Pi packages that was published more than seven days ago; a newer release is not usable yet." Committed as 74dbdbae9 on this refinement branch, only docs/pi-upstream.md. It lands when this refinement branch lands, before the implementation starts.

Refinement review, #275048 — findings resolved before approval (independent review by the refinement-review agent):

1. Post-landing checks and the Outcome claim ("the user"): Fixed in Outcome. It names the manifests and lock file and no longer claims every installation installs the pins. The post-landing checks stay in the plan, not in a criterion, as refine-task requires for evidence the branch cannot obtain before submission. The approval card names the reading of "all installations".
2. Criteria 4 to 8 said each patch test passes on the base revision ("minor"): Fixed. Each now says the test fails on a scratch 1.9.0 install without the patch hunk and passes with the regenerated patch.
3. Criterion 5 did not prove the input provenance marker ("the user"): Fixed. It now names the existing fast test `projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen` in `extensions/conversations/test/conversations.test.ts`, which asserts `entry.input === true` (line 525).
4. Criterion 13 proved only an insert ("minor"): Fixed. It now also opens the copy under 1.9.0 and reads `pause.state` with `paused: true`.
5. No proof for the new `pi.system`, `pi.live` and code mode shapes ("the user"): No change. `extensions/context/test/context-breakdown.test.ts` already has `replays patches in order: a value replaces in place, null removes, a re-added section goes last`, which covers the 1.9.0 `pi.system` delta shape. The upgrade adds no Ultimate behavior of its own; `pnpm check` and the fast suite cover the migrated shapes.
6. Criterion 12 omitted the rollback claim ("minor"): Fixed. It now opens a copy of the upgraded database under patched 1.7.0 and records the refusal, and names the scratch 1.7.0 install.
7. Criterion 2 `pnpm list` command ("minor"): No change. `CI=true pnpm list --depth 0` in this checkout lists all workspace projects (58 packages in 11 projects) and prints `@earendil-works/pi-claude-code@0.1.0`; checked in #275048.
8. Criterion 16 review gate ("the user"): No change. The refine-task skill requires this criterion word for word for a task that changes source, and the landing audit checks it.

Documentation gap: none. The seven-day rule is landed in `docs/pi-upstream.md` (74dbdbae9). The Files list holds `docs/pi-upstream.md`, whose patch names, prose and storage check the upgrade makes false.

Gaps: Fixed by adding `shared/` to Files and by adding each marker's path and description to the upstream comparison step. `test/` is not in Files because the template says tests need no entry.

Too much: Fixed. Removed the file count from criterion 14; removed "the lander runs the same command" from criterion 15 and pointed its check at the workspace lander settings; removed the `FileSystem.flushDir` bullet from Problem.

Approved by the user on 2026-12-17 in #275048 (Approve and request implementation).

Rejected: update only `pi-durable` and keep the other Pi packages at 1.7.0, because `pi-durable` 1.9.0 requires `chord`, `pi-ai`, `pi-codemode`, `pi-schema` and `pi-telemetry` at exactly 1.9.0.
Rejected: target 1.9.1 or 1.10.0, because both are younger than seven days.
Rejected: make ULT-68 depend on ULT-148 or leave ULT-68 unchanged; the user chose to close ULT-68 as replaced by ULT-148.
Rejected: leave the seven-day rule out of `docs/pi-upstream.md`; the user agreed to add it and land it from this refinement branch.
Rejected: set `codemode.inlineBudget` to keep the 1.7.0 prompt; the upgrade keeps the 1.9.0 defaults.

Refinement review report (from the refinement-review agent, approved with the draft):
1. Post-landing checks and the Outcome claim (evidence gap, the user): Fixed. The Outcome names the manifests and lock file; the post-landing checks stay in the plan, as refine-task requires for evidence the branch cannot obtain before submission. The approval card named the reading of "all installations" (the repository manifests and lock file) and the user approved.
2. Criteria 4 to 8 "passed on the base revision" (evidence gap, minor): Fixed. They now require failure on a scratch 1.9.0 install without the patch hunk and success with the regenerated patch.
3. Criterion 5 did not prove the input provenance marker (evidence gap, the user): Fixed. It names the existing fast test in `extensions/conversations/test/conversations.test.ts` that asserts `entry.input === true` (line 525).
4. Criterion 13 proved only an insert (evidence gap, minor): Fixed. It now reads `pause.state` as `paused: true` when it opens the copy under 1.9.0.
5. No proof for the new `pi.system`, `pi.live` and code mode shapes (evidence gap, the user): No change. `extensions/context/test/context-breakdown.test.ts` covers the 1.9.0 `pi.system` delta shape; the upgrade adds no Ultimate behavior of its own.
6. Criterion 12 omitted the rollback claim (evidence gap, minor): Fixed. It now opens a copy under patched 1.7.0 and records the refusal, and names the scratch 1.7.0 install.
7. Criterion 2 `pnpm list` (evidence gap, minor): No change. `CI=true pnpm list --depth 0` lists all workspace projects in this checkout and prints `@earendil-works/pi-claude-code@0.1.0`; verified in #275048.
8. Criterion 16 review gate (evidence gap, the user): No change. The refine-task skill requires this criterion word for word for a source change, and the landing audit checks it.

Documentation gap: none. The seven-day rule is in `docs/pi-upstream.md` (commit 74dbdbae9 on this branch). `docs/pi-upstream.md` is in the Files list with criteria 10 and 11 for the patch names, prose and storage check it holds.

Gaps: Fixed by adding `shared/` to the Files list (tests need no entry) and adding each marker's path and description to the upstream comparison step.

Too much: Fixed. Removed the file count from criterion 14, removed the lander-runs clause from criterion 15 and pointed its check at the workspace lander settings, and removed the `FileSystem.flushDir` bullet from the Problem.

Ledger: ULT-68 is closed as replaced by ULT-148, as the user chose. The seven-day rule lands from this refinement branch in commit 74dbdbae9.

Implementation evidence, #276605 — commit 83bc55f96a2596e32d0f274fdf3f881127ba5e1a on `ultimate/2d418b-276605`.

### Upstream comparison

Compared `github.com/earendil-works/pi` tags `v1.7.0..v1.9.0` against every file in `patches/` and every entry under **Borrowed from Pi** in `docs/pi-upstream.md`, and against the installed 1.9.0 packages.

Upstream changes in this range:
- pi-durable 1.8.0: plain-text indexed strings with SQLite schema version 3; `FileSystem.flushDir` required; Windows env command transport; images processor changes.
- pi-durable 1.9.0: `planSystemEntries` becomes `planSystemEntry`, sending only changed sections and tools in one `pi.system` entry (no remove-all/reordered re-add pair); `pi.live` version 4 adds `retry.from`; code mode `api()` and `inlineBudget` default 0 (not used by Ultimate, which defines its own codemode extension); `pi.` task-kind reservation changes.
- pi-ai 1.8.0: OpenRouter image API renamed (`openrouter-chat-images`); Vertex/OpenAI fixes. 1.9.0: ranked/labelled models, Google AI Ultra provider, Bedrock custom fetch fix.
- pi-coding-agent 1.8.0: MCP 2026-07-28, `getShellConfig().commandTransport: "env"` and `SHELL_COMMAND_ENV_VAR` for Git Bash/Windows, `/model` llama.cpp changes. 1.9.0: codemode `api()` and prompt changes, ranked/labelled models, MCP fixes.
- chord 1.8.0/1.9.0: cached table lists/indexes and internal contract changes; `dist/output.js` unchanged.
- pi-codemode 1.8.0/1.9.0: `api()` discovery exports and matching changes; `pi-schema`, `pi-mcp`, `pi-agent-core`, `pi-telemetry`, `pi-tui` changes do not touch our couplings.
- pi-claude-code: pin unchanged at commit `70abb65186592ca788b29b3db22c3160d629c41f`.

Patches:
- `patches/@earendil-works__chord@1.9.0.patch` (from `@1.7.0`): **kept**. Upstream did not change `dist/output.js`; the patch applied without edits and still keeps numeric SGR colours.
- `patches/@earendil-works__pi-durable@1.9.0.patch` (from `@1.7.0`): **regenerated**. All hunks accepted with offsets except `dist/env/node.js` hunk 3, where 1.9.0's new env-command `getShellEnv(...)` expression changed the context; that hunk was rebased to call `this.spawn(program, args, ...)` with the new env expression. The other 1.9.0 changes (`generation.js` prompt planning, retry `from`, submissions kind check, session identity checks, migrations) do not ship our patched behaviours; all patched hunks still add them.
- `patches/@earendil-works__pi-claude-code@0.1.0.patch`: **kept** unchanged (pin unchanged).

Borrowed entries:
- `server/http.ts`: upstream `pi-coding-agent/src/core/http-dispatcher.ts` unchanged; **kept**, marker 1.9.0.
- `pnpm-workspace.yaml`: **kept** (patch paths and markers updated to 1.9.0; pi-durable patch regenerated for `env/node.js` as above).
- `extensions/claude-code/test/claude-code-cache.test.ts`: pi-claude-code pin unchanged; **kept**.
- `extensions/claude-code/test/claude-code-inline-tools.test.ts`: **kept**.
- `extensions/claude-code/test/claude-code-incomplete.test.ts`: **kept**.
- `extensions/claude-code/test/claude-code-native-tool.test.ts`: **kept**.
- `extensions/claude-code/test/claude-code-tool-ids.test.ts`: **kept**.
- `extensions/claude-code/test/claude-code-slash-replay.test.ts`: **kept**.
- `extensions/claude-code/test/claude-code-leading-users.test.ts`: **kept**.
- `extensions/claude-code/test/claude-code-discovery.test.ts`: **kept**.
- `extensions/claude-code/test/claude-code-turn-relay.test.ts`: **kept**.
- `extensions/claude-code/test/process-group.test.ts`: **kept**.
- `extensions/wire/test/wire.test.ts`: **kept** (pi-claude-code pin unchanged).
- `lib/compaction.ts`: **kept**; upstream `src/harness/compaction.ts` changed only retry `from`; `CompactionTask`/`LiveDoc.compactions` admission shape unchanged and `createCompaction` still not root-exported; marker 1.9.0.
- `extensions/claude-code/server.ts`: **kept** (pi-claude-code pin unchanged).
- `extensions/messages/server.ts`: beforeInput hook; 1.9.0 does not ship transactional input-placement hooks; **kept**, marker 1.9.0.
- `extensions/prompt/server.ts` (beforeInput): **kept**, marker 1.9.0.
- `extensions/conversations/server.ts`: **kept**, marker 1.9.0.
- `extensions/setup/server.ts`: **kept**, marker 1.9.0.
- `extensions/models/server.ts`: **kept**, marker 1.9.0.
- `extensions/pause/server.ts`: `Harness.hold()/release()` absent in 1.9.0 and scheduler unchanged; **kept**, marker 1.9.0.
- `extensions/coding-tools/diff.tsx`: upstream `src/tools/edit.ts`, `edit-diff.ts` unchanged; **kept**, marker 1.9.0.
- `extensions/prompt/server.ts` (tool guidance): upstream `src/core/system-prompt.ts` unchanged; `src/core/tools/bash.ts` changed Windows command transport only, not the copied tool guidance wording; **kept**, marker 1.9.0.
- `web/src/app/model.ts`: upstream `pi-durable/src/harness/tool.ts` unchanged; **kept**, marker 1.9.0.
- `web/src/sdk/format.ts`: upstream `pi-coding-agent/src/modes/interactive/components/footer.ts` unchanged; **kept**, marker 1.9.0.
- `web/src/sdk/events.ts`: upstream `pi-coding-agent/src/core/event-bus.ts` unchanged; **kept**, marker 1.9.0.
- `extensions/coding-tools/web.tsx`: upstream `pi-durable/src/tools/bash.ts`, `edit.ts` unchanged; **kept**, marker 1.9.0.
- `extensions/fast/server.ts`: upstream `pi-ai/src/api/simple-options.ts` unchanged; **kept**, marker 1.9.0.
- `server/tool-arguments.ts`: upstream `pi-ai/src/utils/retry.ts` added patterns but kept `RETRYABLE_PROVIDER_ERROR_PATTERN`'s existing wording and behaviour; fast test passes; **kept**, marker 1.9.0.
- `.ultimate/skills/measure-switch/copy-paused.ts`: upstream `src/storage/sqlite/migrations.ts` adds schema v3 plain-text indexed strings; **regenerated** (`kind = 'pause.state'`), marker 1.9.0; verified below.
- `extensions/subagents/server.ts`: upstream `pi-durable/src/harness/tool.ts` unchanged; **kept**, marker 1.9.0.
- `lib/skills.ts`: upstream `src/core/agent-session.ts` changed but `_expandSkillCommand` block format unchanged; **kept**, marker 1.9.0.
- `extensions/context/breakdown.ts`: **dropped**. 1.9.0's `planSystemEntry` no longer emits a remove-all entry before a reordered re-add, so the folding special case and its test fixtures were removed from `breakdown.ts`, `web.tsx`, `extensions/context/README.md` and `context-breakdown.test.ts`; the docs entry and marker were removed. The `pi.system` delta replay and new-shape tests remain.

### Storage check (criterion 12)

Scratch installs were created under `/home/node/tmpx/scratch-1.7` (7 packages at 1.7.0 with `patches/@earendil-works__chord@1.7.0.patch` and `patches/@earendil-works__pi-durable@1.7.0.patch`) and `/home/node/tmpx/scratch-1.9` (7 packages at 1.9.0 with the regenerated `@1.9.0` patches); `pnpm install` reported 1.7.0 / 1.9.0 and both patch sets applied.

Commands and results:
- `cd /home/node/tmpx/scratch-1.7 && node step1-write.mjs`: wrote `/home/node/tmpx/storage-check/state.sqlite` with 3 entries, Telegram docs `telegram.bots` (chat `'chat-42'` bound to conversation 1), `telegram.polls` (`telegram:polling:bot-1` offset 100), root `pause.state` (`paused: false`), a held pending input submitted as submission 15 and one pending `pi.generation` task; `PRAGMA quick_check` returned `ok`, `durable_schema` version 2, `documents.kind` stored as JSON literals (`"pause.state"`, `"telegram.bots"`, ...), and the pre-upgrade backup `backup-1.7.0.sqlite` was written.
- `cd /home/node/tmpx/scratch-1.9 && node step2-upgrade.mjs`: opened `state.sqlite` with the patched 1.9.0 harness. `PRAGMA quick_check` returned `ok`, `durable_schema` version moved from 2 to 3, `documents.kind` and `key_value` became plain text (`pause.state`, empty keys). Entry records matched the 1.7.0 snapshot (`entries: true`), both Telegram docs matched (`telegramBots: true`, `telegramPolls: true`), `pause.state` read `{"paused":false}`, pending task 16 was still pending. After `faux` was given one `'pending answer'` response and `resume()`/`waitForIdle()`, the pending input completed once: exactly one new `pi.assistant` entry (`id 17`, text `'pending answer'`) and 1 faux model call; tasks ended empty; quick_check `ok`. Advancing the polling offset stored `{"telegram:polling:bot-1":{"offset":101}}`; pause state remained readable; after close quick_check `ok`, schema version 3, and `upgraded-copy.sqlite` was written.
- `cd /home/node/tmpx/scratch-1.7 && node step3-rollback.mjs`: opening the upgraded copy under patched 1.7.0 failed with `Error: SQLite schema version 3 is newer than supported version 2`; the pre-upgrade `backup-1.7.0.sqlite` opened under patched 1.7.0 with schema version 2 and 3 entries / 2 tasks / 8 documents intact. Rollback therefore restores the pre-upgrade backup.

### Copy-paused check (criterion 13)

Ran `node .ultimate/skills/measure-switch/copy-paused.ts /home/node/tmpx/storage-check/state.sqlite /home/node/tmpx/storage-check/copy-home` (1.9.0 upgraded database holding `pause.state`). It exited 0, copied the database, and left the source unchanged (`next_seq` 13, one base revision for document 13). The copy had two `document_revisions` for `pause.state` (`base` seq 6 and one new `delta` seq 13 with ops `[["s",["paused"],true],["s",["since"],...],["s",["runs"],{}],["s",["manual"],true]]`) and `durable_metadata.next_seq` advanced from 13 to 14; `PRAGMA quick_check` returned `ok`. Opening the copy under the scratch 1.9.0 harness (`node step4-read-copy.mjs`) read `pause.state` as `{"paused":true,"since":...,"runs":{},"manual":true}` and exited 0.

### Acceptance evidence

1. Manifests: `grep -rn '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' package.json extensions/claude-code/package.json` prints 1.9.0 on all lines; no 1.7.0 remains.
2. Lock/patch install: `CI=true pnpm install --frozen-lockfile` exits 0; `CI=true pnpm list --depth 0` lists seven direct packages at 1.9.0 and `@earendil-works/pi-claude-code@0.1.0`.
3. Patches: `ls patches` lists `@earendil-works__chord@1.9.0.patch`, `@earendil-works__pi-durable@1.9.0.patch`, `@earendil-works__pi-claude-code@0.1.0.patch`; no `@1.7.0.patch` remains.
4. `test/ansi-output.test.ts` passes (13 tests) on patched 1.9.0; fails on scratch unpatched 1.9.0 (7 failed, e.g. `expected 'Heading\n\t[brackets] reset' to be ...`).
5. `test/pi-durable-input.test.ts` passes (4 tests) and `extensions/conversations/test/conversations.test.ts -t 'projects arbitrary typed inputs, ignores user-role writes, and preserves activity across heads and reopen'` passes (1 test) on patched 1.9.0; scratch unpatched 1.9.0 fails 2 input tests and the conversations test at its title assertion (line 522).
6. `test/compaction-summary.test.ts` passes (1 test); scratch unpatched 1.9.0 fails `expected 13107 to be 16384`.
7. `extensions/pause/test/pause.test.ts` passes (19 tests) on patched 1.9.0; scratch unpatched 1.9.0 fails 14 of 19, including `TypeError: harness.hold is not a function` at `extensions/pause/server.ts:147`.
8. New `test/node-execution-env-spawn.test.ts` passes (1 test) on patched 1.9.0; scratch unpatched 1.9.0 fails `expected [] to have a length of 1 but got +0`.
9. `node scripts/pi-upstream.ts` prints `✓ 31 Pi couplings listed in docs/pi-upstream.md, each present and marked.`; grep for `Pi upstream: @earendil-works/<pkg>@1.7.0` across the repo (excluding node_modules/backlog) prints nothing.
10. This Upstream comparison section covers every patch file and Borrowed entry.
11. `docs/pi-upstream.md` names `@1.9.0` patches, no `@1.7.0.patch` remains, and holds `Pi Durable 1.9.0 storage check` with the recorded result (schema 2→3, quick_check ok at each stage, state matched, rollback restores backup because 1.7.0 refuses schema 3).
12. Storage check commands and results recorded above.
13. copy-paused check recorded above.
14. `pnpm check` exits 0 (format, lint/type check, deps, 31 Pi couplings).
15. Full fast suite `pnpm test --maxWorkers 2 --hookTimeout 15000` exits 0: 357 files, 2401 tests passed in 376.85s (also targeted 11 files/197 tests and conversations case passed).
16. Code review recorded below after the commit range is reviewed.

Drift/divergence: None from the approved plan. The dropped `extensions/context/breakdown.ts` coupling and its docs/test updates follow the plan's instruction to recheck every entry and drop one when 1.9.0 ships the behaviour; no new files outside `extensions/`, `test/` and the planned areas.

Review, #279309, range b73ef791e2fb8959cf36071df2d0ae6ae16c7253..83bc55f96a2596e32d0f274fdf3f881127ba5e1a: APPROVED
- [P2] Old stored histories lose the remove-all fold, extensions/context/breakdown.ts:116-126: no change: the approved plan drops this coupling because 1.9.0 no longer emits remove-all/reordered re-add pairs; the effect on histories written before the upgrade is reported to the user.
- [P3] No test for the new fork-start baseline shape, extensions/context/breakdown.ts:36-44: no change: 1.9.0 baseline `omit` edits target system entries before the head marker; chronological `promptAt` starts after that marker and skips them, so the replay matches. No additional code change.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T14:59:58Z

---

Landing audit #279500 checked 83bc55f: passed.
- Criterion 1: met. grep on package.json and extensions/claude-code/package.json prints 1.9.0 on every line and no 1.7.0; the notes record the same command.
- Criterion 2: met. The notes record `CI=true pnpm install --frozen-lockfile` exiting 0 and `CI=true pnpm list --depth 0` listing the seven packages at 1.9.0 and `@earendil-works/pi-claude-code@0.1.0`. pnpm-lock.yaml and pnpm-workspace.yaml register the two @1.9.0 patch hashes and the @0.1.0 patch.
- Criterion 3: met. `ls patches` prints `@earendil-works__chord@1.9.0.patch`, `@earendil-works__pi-durable@1.9.0.patch` and `@earendil-works__pi-claude-code@0.1.0.patch`; no `@1.7.0.patch` remains.
- Criterion 4: met. The notes record test/ansi-output.test.ts passing (13 tests) on the patched 1.9.0 install and 7 tests failing on a scratch unpatched 1.9.0 install.
- Criterion 5: met. The notes record test/pi-durable-input.test.ts and the named conversations test passing on the patched install, and failing on the scratch unpatched install. The regenerated patch still adds the beforeInput and input-provenance hunks.
- Criterion 6: met. The notes record test/compaction-summary.test.ts passing on the patched install and failing `expected 13107 to be 16384` on the scratch unpatched install; the patch keeps the maxTokens hunk in dist/harness/compaction.js.
- Criterion 7: met. The notes record extensions/pause/test/pause.test.ts passing (19 tests) on the patched install and failing 14 of 19 on the scratch unpatched install with `harness.hold is not a function`.
- Criterion 8: met. test/node-execution-env-spawn.test.ts passes a fake spawn to `new NodeExecutionEnv({ cwd, spawn })`, runs a command and asserts the fake started it. The notes record it passing on the patched install and failing on the scratch unpatched install.
- Criterion 9: met. The notes record `node scripts/pi-upstream.ts` printing `✓ 31 Pi couplings listed in docs/pi-upstream.md, each present and marked.`; my grep for `Pi upstream: @earendil-works/<pkg>@1.7.0` prints nothing.
- Criterion 10: met. The Upstream comparison section in the notes covers all three patch files and every entry under Borrowed from Pi in docs/pi-upstream.md, names the v1.7.0..v1.9.0 changes and gives each result: kept, regenerated, or dropped.
- Criterion 11: met. docs/pi-upstream.md names the @1.9.0 patches, holds no @1.7.0.patch name, and its `Pi Durable 1.9.0 storage check` section records schema version 2 to 3, quick_check ok at each stage, matching state, and rollback to the backup because 1.7.0 refuses schema version 3.
- Criterion 12: met. The notes record the scratch 1.7.0 and 1.9.0 installs, the step commands, the matching entries and Telegram documents, the one pending input completed, the offset 100 to 101, and the refusal text `Error: SQLite schema version 3 is newer than supported version 2`.
- Criterion 13: met. The notes record `copy-paused.ts` exiting 0 on the schema-version-3 database, one new delta revision with next_seq 13 to 14, and reading `pause.state` as `paused: true` under 1.9.0.
- Criterion 14: met. The notes record `pnpm check` exiting 0 for commit 83bc55f9. The mutation run on the changed source ranges has 3 mutants, all killed.
- Criterion 15: met. The notes record the lander command `pnpm test --maxWorkers 2 --hookTimeout 15000` from /workspace/.ultimate/settings.json exiting 0 with 357 files and 2401 tests passed.
- Criterion 16: met. The `Review, #279309, range b73ef791..83bc55f9: APPROVED` section ends at the submitted tip. The P2 finding has a `no change:` reason and the P3 finding needs no result.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 65fd3d510dccf5a0e3bc69454250d292c4497996 on ulti-agent-main (#24069), 2 commits.

The branch moves every @earendil-works package pin from 1.7.0 to 1.9.0, renames both versioned patches to @1.9.0, regenerates the pi-durable spawn hunk for the new env transport, and keeps the chord patch unchanged. It updates the Pi upstream markers and docs/pi-upstream.md, records the 1.9.0 storage check and the copy-paused check, and drops the remove-all fold in extensions/context/breakdown.ts because 1.9.0 no longer sends that shape. The notes record pnpm check, the full fast suite (357 files, 2401 tests), the frozen install and the targeted failing runs on an unpatched 1.9.0 install. The change is not landed or pushed yet.
<!-- SECTION:FINAL_SUMMARY:END -->

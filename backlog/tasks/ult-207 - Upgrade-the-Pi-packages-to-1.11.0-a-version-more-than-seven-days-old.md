---
id: ULT-207
title: Upgrade the Pi packages to 1.11.0, a version more than seven days old
status: Done
assignee: []
created_date: '2026-12-29T09:00:03Z'
updated_date: '2026-12-29T10:56:00Z'
labels:
  - dependencies
  - pi
dependencies: []
type: chore
ordinal: 256000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Created by the automation "Pi release check" on 2026-12-29T09:00Z, from the rule in `docs/pi-upstream.md`: use the newest release of the Pi packages that was published more than seven days ago.

Registry check on 2026-12-29T09:00Z from npm:

| Package | Pinned | Newest usable (published) | Newest (published) |
| --- | --- | --- | --- |
| `@earendil-works/chord` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-ai` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-codemode` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-coding-agent` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-durable` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-mcp` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-schema` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |

The task must compare the upstream changes between the pinned version and `1.11.0` with our patches (`patches/`, `pnpm-workspace.yaml`): see how upstream made each change and whether our patches still apply, need a rewrite, or are now upstream, and which new patches our installations need. It must then update all installations to `1.11.0`, recheck each `Pi upstream:` marker (`rg "Pi upstream:"`), and keep the checks (`pnpm check`, `pnpm test`, `scripts/pi-upstream.ts`) and the storage check in `docs/pi-upstream.md` current. The upstream repository is `github.com/earendil-works/pi`.

Earlier upgrade: ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old".
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every `@earendil-works` package dependency in the repository manifests names 1.11.0. Check: `grep -rn '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' --include=package.json --exclude-dir=node_modules .` prints 1.11.0 on every line and no 1.10.0.
- [x] #2 The lock file resolves the Pi packages at 1.11.0 and a frozen install applies both patches. Check: `CI=true pnpm install --frozen-lockfile` exits 0, and `CI=true pnpm list --depth 0` lists the seven packages at 1.11.0.
- [x] #3 Both versioned patches are renamed to `@1.11.0` and no `@1.10.0` patch remains. Check: `ls patches` lists `@earendil-works__chord@1.11.0.patch` and `@earendil-works__pi-durable@1.11.0.patch`, and no `@1.10.0.patch`.
- [x] #4 No `1.10.0` version string remains except in the history of the `Pi Durable 1.10.0 storage check` section. Check: `git grep -n "1\.10\.0" -- . ':!pnpm-lock.yaml' ':!backlog'` prints only lines inside the `## Pi Durable 1.10.0 storage check` section of `docs/pi-upstream.md`.
- [x] #5 The chord patch keeps numeric SGR colours in output. Check: `test/ansi-output.test.ts` passes on the 1.11.0 install with the renamed patches, and fails on the unpatched scratch copy; record the command and the failing assertion in the task notes.
- [x] #6 The pi-durable patch keeps transactional input placement and the input provenance marker. Check: one fast test in `test/pi-durable-input.test.ts` asserts that a hook entry is placed before the input and that the input entry has `input: true`; it passes on the 1.11.0 install with the patches, and fails on the unpatched scratch copy. Record the command and the failing assertion in the task notes.
- [x] #7 The pi-durable patch keeps the compaction summary output limit. Check: `test/compaction-summary.test.ts` passes on the 1.11.0 install with the patches, and fails on the unpatched scratch copy; record the command and the failing assertion in the task notes.
- [x] #8 The pi-durable patch keeps `Harness.hold()` and `Harness.release()` for pause. Check: `extensions/pause/test/pause.test.ts` passes on the 1.11.0 install with the patches, and fails on the unpatched scratch copy; record the command and the failing assertion in the task notes.
- [x] #9 The pi-durable patch keeps the `NodeExecutionEnv` `spawn` option. Check: `test/node-execution-env-spawn.test.ts` passes on the 1.11.0 install with the patches, and fails on the unpatched scratch copy; record the command and the failing assertion in the task notes.
- [x] #10 Every `Pi upstream:` marker names 1.11.0 and the marker check passes. Check: `node scripts/pi-upstream.ts` prints its checkmark line and exits 0.
- [x] #11 The upstream comparison is recorded. Check: read the Upstream comparison section in the task notes; it covers every file in `patches/` and every entry under **Borrowed from Pi** in `docs/pi-upstream.md`, names the upstream change between `v1.10.0` and `v1.11.0`, and gives each one's result: kept, regenerated, dropped because 1.11.0 ships it, or a new patch with the behavior it fixes. It records that upstream has no patch files, that both patches remain, and that the original `main` branch's `pi-ai` and `pi-coding-agent` patches were not added.
- [x] #12 The recorded storage comparison shows no SQLite schema or stored task or document version change between 1.10.0 and 1.11.0. Check: the Upstream comparison section in the task notes records `diff -r --exclude='*.map'` of `dist/storage` between the 1.10.0 and 1.11.0 packages (no differences), the stored versions of `pi.generation` (3), `pi.live` (4), `pi.tool` (5) and `CODEMODE_MODULE_VERSION` (3), and the SQLite schema version (3).
- [x] #13 `docs/pi-upstream.md` is current. Check: read the file and its diff against the base revision; the patch names read `@1.11.0`, no `@1.10.0.patch` name remains, the sentences added in `aab95bf98` and the storage-comparison sentence are unchanged, and `Pi Durable 1.10.0 storage check` remains the latest storage check section with no `Pi Durable 1.11.0 storage check`.
- [x] #14 `pnpm check` exits 0 on the new packages. Check: run `pnpm check`; it exits 0; record the command and exit code in the task notes and the commit message. The branch runs the whole-repository check because the new package types are imported across `extensions/`, `lib/`, `server/`, `shared/`, `web/` and `test/`, and a file-level check misses a caller that the upgrade breaks.
- [x] #15 The fast suite passes on the new packages. Check: run the fast-suite command from the lander settings in `/workspace/.ultimate/settings.json` (with its 900-second window); it exits 0; record the command, exit code and test counts in the task notes and the commit message. The branch needs the full fast suite because the upgrade changes shared harness types and behavior that tests across the repository exercise; use the worker and hook limits from that command so the host does not time out.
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

Ultimate pins the seven `@earendil-works` Pi packages at 1.10.0. `docs/pi-upstream.md` says to use the newest release of the Pi packages that was published more than seven days ago. The task's registry check on 2026-12-29T09:00Z finds 1.11.0 (published 2026-12-21) as the newest such release for all seven packages: `chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent`, `pi-durable`, `pi-mcp` and `pi-schema`. Version 1.12.0 (published 2026-12-25) is too new.

The move from 1.10.0 to 1.11.0 has these changes that touch this repository:

- `agentHooks()` in pi-durable takes the selected extensions instead of the agent, and the end of an answered run (`endAnsweredRun`) changed shape.
- `Conversation.abort()` in pi-durable resolves with `{ withdrawn }` instead of nothing; a type that declares `abort` as `Promise<void>` no longer matches.
- No SQLite schema or stored task or document version moved: the JavaScript and type declaration files in `dist/storage` are unchanged (the `.map` files differ), and `pi.tool`, `pi.live` and `pi.generation` keep their versions.
- The upstream Ultimate app's `main` branch upgraded to 1.11.0 and made code changes only in its Claude Code extension, which our line removed in ULT-151.1.

Our fork line pins 1.10.0 in `package.json` and `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and the two `@1.10.0` patches in `patchedDependencies`). The patches and `docs/pi-upstream.md` describe 1.10.0.

**Why:** the user's rule: "I need to use a version that is more than seven days old... create a task to update all installations to use it. The task should contain that it should check the upstream repository to see how they have made the changes or what patches they have done, to see if they apply to our installations and what other patches we would need to add." Success: the branch lands with the 1.11.0 pins in the manifests and the lock file, with each patch and coupling rechecked against upstream and the checks current.

### Outcome

Ultimate runs on the seven `@earendil-works` Pi packages at 1.11.0. The two patches are renamed to `@1.11.0`, and the pi-durable patch is regenerated where 1.11.0 moved its context or changed the signature it calls. Every marker and Borrowed entry is rechecked against 1.11.0, `docs/pi-upstream.md` is current and keeps the `Pi Durable 1.10.0 storage check` as the latest, and `pnpm check` and `pnpm test` pass. The manifests and the lock file carry the 1.11.0 pins.

### Approach

1. Change the family version from 1.10.0 to 1.11.0 in `package.json` and in the Pi entries of `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and `patchedDependencies`). Run `pnpm install` to update `pnpm-lock.yaml`.
2. Compare upstream tag `v1.11.0` (commit `968e93846`) in `github.com/earendil-works/pi` with the two patches and every Borrowed entry in `docs/pi-upstream.md`. Upstream has no patch files in this range. Rename the `chord` and `pi-durable` patches to `@1.11.0`. The chord patch applies unchanged. Regenerate the pi-durable hunks that no longer apply, keeping each hunk's behavior; drop a patch or hunk only if 1.11.0 ships its behavior. Create the unpatched scratch copy by copying the branch worktree, removing its `patchedDependencies` entries and running `pnpm install`; the five patch tests in criteria 5 to 9 must fail there. Record the upstream comparison, including the storage comparison in criterion 12, in the task notes as an Upstream comparison section.
3. Update every `Pi upstream:` marker for the moved packages to 1.11.0: the comments in `pnpm-workspace.yaml` and the markers in the source files listed under **Borrowed from Pi** in `docs/pi-upstream.md`. Keep each marker's description accurate. `scripts/pi-upstream.ts`, part of `pnpm check`, checks that each marker names the installed version and that its file is listed. Update the `@1.10.0` patch path in `test/layers.test.ts`.
4. Update `docs/pi-upstream.md`: the `@1.11.0` patch names and the prose that names 1.10.0. Do not add a `Pi Durable 1.11.0 storage check`: 1.11.0 changes no SQLite schema and moves no stored task or document version, and the document's rule says to keep the latest check when neither changes. Keep the `Pi Durable 1.10.0 storage check` and the earlier sections.
5. Keep the 1.11.0 defaults, and make only the changes to our own code and tests that the new types or checks require.
6. Run the checks in the acceptance criteria. Post-landing check: after the landing, restart the host so the running process loads the 1.11.0 packages.

### Scope

**Size:** one branch in `/repo/src`. Wide in the marker files and `pnpm-lock.yaml`; hand-written in a few files.

**Non-goals:**

- Do not move to another release. 1.11.0 is the newest release more than seven days old on 2026-12-29; 1.12.0 (2026-12-25) is too new.
- Do not adopt new features of 1.11.0, such as the withdrawn inputs from `Conversation.abort()`, `ToolRegistration.subject`, `HookApi.agent`, `onRunEnd` hooks, code mode parking, model types in `models.json` or `ModelRuntime.dispose()`.
- Do not restore 1.10.0 behavior that 1.11.0 changes by default.
- Do not add the original `main` branch's `@earendil-works__pi-ai` or `@earendil-works__pi-coding-agent` patches, or its Claude Code extension or Claude Opus 5.6 and Sonnet 5.6 cache test.
- Do not change our own `codemode` tool to Pi Durable's `createCodemodeExtension`.
- Do not add a storage check section for 1.11.0.
- Do not change `pi-claude-code`; this line no longer depends on it (removed with the Claude Code extension in ULT-151.1).

**Files:**

- `package.json`: the seven `@earendil-works` pins.
- `pnpm-workspace.yaml`: the Pi entries in `minimumReleaseAgeExclude`, the `patchedDependencies` keys, and the `Pi upstream:` comments.
- `pnpm-lock.yaml`: the 1.11.0 resolution and patch hashes.
- `patches/`: the `chord` and `pi-durable` patches renamed to `@1.11.0`; the pi-durable patch regenerated.
- `docs/pi-upstream.md`: the patch names, the prose that names 1.10.0, and the Borrowed entries.
- `extensions/`, `lib/`, `server/`, `shared/`, `web/src/`, `.ultimate/skills/measure-switch/copy-paused.ts`: the `Pi upstream:` markers, and any source or test that a 1.11.0 type or behavior change breaks.

**Related tasks:**

- ULT-172 "Upgrade the Pi packages to 1.10.0, a version more than seven days old" (Done): the previous upgrade, whose scope and patch checks this task follows.

### Decisions

1. The target release is 1.11.0, the newest `@earendil-works` Pi release published more than seven days ago on 2026-12-29: the task description and its registry check. [task]
2. The scope is the same as the previous upgrade (ULT-172): all seven packages, only our chord and pi-durable patches, our own codemode tool, no original `main` branch patches, no new 1.11.0 features, and the 1.10.0 storage check stays the latest. [user]
3. Add the storage-comparison sentence to `docs/pi-upstream.md` and land it from this refinement branch. The document now says to record `diff -r` of `dist/storage` without `*.map`, the stored versions of tasks, documents and entries, and the SQLite schema version in the task notes to show that neither changed. [user]

### Choices I made

- Move all seven `@earendil-works` packages together: the family releases on the same date, and `pi-durable` 1.11.0 depends on them at exactly 1.11.0.
- Update every `@earendil-works/*@1.10.0` entry in `minimumReleaseAgeExclude` to 1.11.0, including the transitive packages `pi-agent-core`, `pi-telemetry` and `pi-tui` and the `pi-schema` entry; remove an entry only if the lock file no longer holds that package.
- Keep each behavior that the two patches add, and regenerate a hunk only where 1.11.0 moved its context or changed the signature it calls.
- Use one unpatched scratch copy of the branch worktree to prove that all five patch tests fail without the patches.
- Keep the 1.11.0 defaults for code mode: our `codemode` tool does not use `createCodemodeExtension()`, so parking does not apply; a parked nested call still fails with `Tool <name> parked; code mode cannot wait for it`.
- Do not change the call sites that ignore `Conversation.abort()`'s result: `stopTree` in `extensions/conversations/server.ts` and `extensions/backlog/audit.ts` keep their current behavior.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #389433: The user approved the scope (option 1a): same as ULT-172. Move all seven `@earendil-works` packages to 1.11.0, keep only our chord and pi-durable patches, keep our own codemode tool, add no original `main` branch patches, do not adopt the new 1.11.0 features, and keep the 1.10.0 storage check because no SQLite schema or stored task/document version changed.

Upstream check of `github.com/earendil-works/pi` tags `v1.10.0` (`23b38e60d`) to `v1.11.0` (`968e93846`, 3,329 commits): no patch files. The chord patch applies unchanged (`packages/chord/src/output.ts` unchanged). The pi-durable patch needs two rebases: `beforeInput` in `dist/harness/harness.js` must call `agentHooks(agent.extensions, "pi.generation")` because `agentHooks()` now takes the selected extensions instead of the agent, and the `endAnsweredRun` hunk in `dist/harness/generation.js` must move to 1.11.0's rewritten end path (`endAnsweredRun(runtime, run, context)`, with `onRunEnd`). All five patched behaviors remain absent from 1.11.0. No copied item became exported at the package root; the copied `http-dispatcher.ts`, `system-prompt.ts`, `event-bus.ts`, `formatTokens` and `_expandSkillCommand` are unchanged. `pi-ai/src/utils/retry.ts` adds `schema_enforcement_failed` to the retryable pattern; our quota wording and non-retryable rule do not change. `dist/storage` is unchanged and `pi.tool` stays 5, `pi.live` stays 4 and `pi.generation` stays 3.

Upstream Ultimate app check (`HazAT/ultimate` main, commit `c065874cd` on 2026-12-22, still current at 1.11.0): moved all seven packages to 1.11.0, rebased its patches (including the same `agentHooks()` change in pi-durable), updated markers and docs, added no storage check section, and made code changes only in its Claude Code extension (cache test for Opus 5.6 and Sonnet 5.6, price fallback). Our line removed the Claude Code extension and `pi-claude-code` in ULT-151.1, so those changes do not apply.

Refinement in progress, #389433: The user chose (1a) to add the storage-comparison sentence to `docs/pi-upstream.md` and land it from this refinement branch. Added after the storage-check rule: "To show that neither changed, record `diff -r` of `dist/storage` between the releases (without `*.map`), the stored versions of tasks, documents and entries, and the SQLite schema version in the task notes." Committed as `d99b4679f` on this refinement branch, only `docs/pi-upstream.md`; it lands when this refinement branch submits.

Draft 1 (unapproved), #389433

### Problem

Ultimate pins the seven `@earendil-works` Pi packages at 1.10.0. `docs/pi-upstream.md` says to use the newest release of the Pi packages that was published more than seven days ago. The task's registry check on 2026-12-29T09:00Z finds 1.11.0 (published 2026-12-21) as the newest such release for all seven packages: `chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent`, `pi-durable`, `pi-mcp` and `pi-schema`. Version 1.12.0 (published 2026-12-25) is too new.

The move from 1.10.0 to 1.11.0 has these changes that touch this repository:

- `agentHooks()` in pi-durable takes the selected extensions instead of the agent, and the end of an answered run (`endAnsweredRun`) changed shape.
- `Conversation.abort()` in pi-durable resolves with `{ withdrawn }` instead of nothing; a type that declares `abort` as `Promise<void>` no longer matches.
- No SQLite schema or stored task or document version moved: the JavaScript and type declaration files in `dist/storage` are unchanged (the `.map` files differ), and `pi.tool`, `pi.live` and `pi.generation` keep their versions.
- The upstream Ultimate app's `main` branch upgraded to 1.11.0 and made code changes only in its Claude Code extension, which our line removed in ULT-151.1.

Our fork line pins 1.10.0 in `package.json` and `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and the two `@1.10.0` patches in `patchedDependencies`). The patches and `docs/pi-upstream.md` describe 1.10.0.

**Why:** the user's rule: "I need to use a version that is more than seven days old... create a task to update all installations to use it. The task should contain that it should check the upstream repository to see how they have made the changes or what patches they have done, to see if they apply to our installations and what other patches we would need to add." Success: the branch lands with the 1.11.0 pins in the manifests and the lock file, with each patch and coupling rechecked against upstream and the checks current.

### Outcome

Ultimate runs on the seven `@earendil-works` Pi packages at 1.11.0. The two patches are renamed to `@1.11.0`, and the pi-durable patch is regenerated where 1.11.0 moved its context or changed the signature it calls. Every marker and Borrowed entry is rechecked against 1.11.0, `docs/pi-upstream.md` is current and keeps the `Pi Durable 1.10.0 storage check` as the latest, and `pnpm check` and `pnpm test` pass. The manifests and the lock file carry the 1.11.0 pins.

### Approach

1. Change the family version from 1.10.0 to 1.11.0 in `package.json` and in the Pi entries of `pnpm-workspace.yaml` (`minimumReleaseAgeExclude` and `patchedDependencies`). Run `pnpm install` to update `pnpm-lock.yaml`.
2. Compare upstream tag `v1.11.0` (commit `968e93846`) in `github.com/earendil-works/pi` with the two patches and every Borrowed entry in `docs/pi-upstream.md`. Upstream has no patch files in this range. Rename the `chord` and `pi-durable` patches to `@1.11.0`. The chord patch applies unchanged. Regenerate the pi-durable hunks that no longer apply, keeping each hunk's behavior; drop a patch or hunk only if 1.11.0 ships its behavior. Create the unpatched scratch copy by copying the branch worktree, removing its `patchedDependencies` entries and running `pnpm install`; the five patch tests in criteria 5 to 9 must fail there. Record the upstream comparison, including the storage comparison in criterion 12, in the task notes as an Upstream comparison section.
3. Update every `Pi upstream:` marker for the moved packages to 1.11.0: the comments in `pnpm-workspace.yaml` and the markers in the source files listed under **Borrowed from Pi** in `docs/pi-upstream.md`. Keep each marker's description accurate. `scripts/pi-upstream.ts`, part of `pnpm check`, checks that each marker names the installed version and that its file is listed. Update the `@1.10.0` patch path in `test/layers.test.ts`.
4. Update `docs/pi-upstream.md`: the `@1.11.0` patch names and the prose that names 1.10.0. Do not add a `Pi Durable 1.11.0 storage check`: 1.11.0 changes no SQLite schema and moves no stored task or document version, and the document's rule says to keep the latest check when neither changes. Keep the `Pi Durable 1.10.0 storage check` and the earlier sections.
5. Keep the 1.11.0 defaults, and make only the changes to our own code and tests that the new types or checks require.
6. Run the checks in the acceptance criteria. Post-landing check: after the landing, restart the host so the running process loads the 1.11.0 packages.

### Scope

**Size:** one branch in `/repo/src`. Wide in the marker files and `pnpm-lock.yaml`; hand-written in a few files.

**Non-goals:**

- Do not move to another release. 1.11.0 is the newest release more than seven days old on 2026-12-29; 1.12.0 (2026-12-25) is too new.
- Do not adopt new features of 1.11.0, such as the withdrawn inputs from `Conversation.abort()`, `ToolRegistration.subject`, `HookApi.agent`, `onRunEnd` hooks, code mode parking, model types in `models.json` or `ModelRuntime.dispose()`.
- Do not restore 1.10.0 behavior that 1.11.0 changes by default.
- Do not add the original `main` branch's `@earendil-works__pi-ai` or `@earendil-works__pi-coding-agent` patches, or its Claude Code extension or Claude Opus 5.6 and Sonnet 5.6 cache test.
- Do not change our own `codemode` tool to Pi Durable's `createCodemodeExtension`.
- Do not add a storage check section for 1.11.0.
- Do not change `pi-claude-code`; this line no longer depends on it (removed with the Claude Code extension in ULT-151.1).

**Files:**

- `package.json`: the seven `@earendil-works` pins.
- `pnpm-workspace.yaml`: the Pi entries in `minimumReleaseAgeExclude`, the `patchedDependencies` keys, and the `Pi upstream:` comments.
- `pnpm-lock.yaml`: the 1.11.0 resolution and patch hashes.
- `patches/`: the `chord` and `pi-durable` patches renamed to `@1.11.0`; the pi-durable patch regenerated.
- `docs/pi-upstream.md`: the patch names, the prose that names 1.10.0, and the Borrowed entries.
- `extensions/`, `lib/`, `server/`, `shared/`, `web/src/`, `.ultimate/skills/measure-switch/copy-paused.ts`: the `Pi upstream:` markers, and any source or test that a 1.11.0 type or behavior change breaks.

**Related tasks:**

- ULT-172 "Upgrade the Pi packages to 1.10.0, a version more than seven days old" (Done): the previous upgrade, whose scope and patch checks this task follows.

### Decisions

1. The target release is 1.11.0, the newest `@earendil-works` Pi release published more than seven days ago on 2026-12-29: the task description and its registry check. [task]
2. The scope is the same as the previous upgrade (ULT-172): all seven packages, only our chord and pi-durable patches, our own codemode tool, no original `main` branch patches, no new 1.11.0 features, and the 1.10.0 storage check stays the latest. [user]
3. Add the storage-comparison sentence to `docs/pi-upstream.md` and land it from this refinement branch. The document now says to record `diff -r` of `dist/storage` without `*.map`, the stored versions of tasks, documents and entries, and the SQLite schema version in the task notes to show that neither changed. [user]

### Choices I made

- Move all seven `@earendil-works` packages together: the family releases on the same date, and `pi-durable` 1.11.0 depends on them at exactly 1.11.0.
- Update every `@earendil-works/*@1.10.0` entry in `minimumReleaseAgeExclude` to 1.11.0, including the transitive packages `pi-agent-core`, `pi-telemetry` and `pi-tui` and the `pi-schema` entry; remove an entry only if the lock file no longer holds that package.
- Keep each behavior that the two patches add, and regenerate a hunk only where 1.11.0 moved its context or changed the signature it calls.
- Use one unpatched scratch copy of the branch worktree to prove that all five patch tests fail without the patches.
- Keep the 1.11.0 defaults for code mode: our `codemode` tool does not use `createCodemodeExtension()`, so parking does not apply; a parked nested call still fails with `Tool <name> parked; code mode cannot wait for it`.
- Do not change the call sites that ignore `Conversation.abort()`'s result: `stopTree` in `extensions/conversations/server.ts` and `extensions/backlog/audit.ts` keep their current behavior.

### Acceptance criteria

1. Every `@earendil-works` package dependency in the repository manifests names 1.11.0. Check: `grep -rn '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' --include=package.json --exclude-dir=node_modules .` prints 1.11.0 on every line and no 1.10.0.
2. The lock file resolves the Pi packages at 1.11.0 and a frozen install applies both patches. Check: `CI=true pnpm install --frozen-lockfile` exits 0, and `CI=true pnpm list --depth 0` lists the seven packages at 1.11.0.
3. Both versioned patches are renamed to `@1.11.0` and no `@1.10.0` patch remains. Check: `ls patches` lists `@earendil-works__chord@1.11.0.patch` and `@earendil-works__pi-durable@1.11.0.patch`, and no `@1.10.0.patch`.
4. No `1.10.0` version string remains except in the history of the `Pi Durable 1.10.0 storage check` section. Check: `git grep -n "1\.10\.0" -- . ':!pnpm-lock.yaml' ':!backlog'` prints only lines inside the `## Pi Durable 1.10.0 storage check` section of `docs/pi-upstream.md`.
5. The chord patch keeps numeric SGR colours in output. Check: `test/ansi-output.test.ts` passes on the 1.11.0 install with the renamed patches, and fails on the unpatched scratch copy; record the command and the failing assertion in the task notes.
6. The pi-durable patch keeps transactional input placement and the input provenance marker. Check: one fast test in `test/pi-durable-input.test.ts` asserts that a hook entry is placed before the input and that the input entry has `input: true`; it passes on the 1.11.0 install with the patches, and fails on the unpatched scratch copy. Record the command and the failing assertion in the task notes.
7. The pi-durable patch keeps the compaction summary output limit. Check: `test/compaction-summary.test.ts` passes on the 1.11.0 install with the patches, and fails on the unpatched scratch copy; record the command and the failing assertion in the task notes.
8. The pi-durable patch keeps `Harness.hold()` and `Harness.release()` for pause. Check: `extensions/pause/test/pause.test.ts` passes on the 1.11.0 install with the patches, and fails on the unpatched scratch copy; record the command and the failing assertion in the task notes.
9. The pi-durable patch keeps the `NodeExecutionEnv` `spawn` option. Check: `test/node-execution-env-spawn.test.ts` passes on the 1.11.0 install with the patches, and fails on the unpatched scratch copy; record the command and the failing assertion in the task notes.
10. Every `Pi upstream:` marker names 1.11.0 and the marker check passes. Check: `node scripts/pi-upstream.ts` prints its checkmark line and exits 0.
11. The upstream comparison is recorded. Check: read the Upstream comparison section in the task notes; it covers every file in `patches/` and every entry under **Borrowed from Pi** in `docs/pi-upstream.md`, names the upstream change between `v1.10.0` and `v1.11.0`, and gives each one's result: kept, regenerated, dropped because 1.11.0 ships it, or a new patch with the behavior it fixes. It records that upstream has no patch files, that both patches remain, and that the original `main` branch's `pi-ai` and `pi-coding-agent` patches were not added.
12. The recorded storage comparison shows no SQLite schema or stored task or document version change between 1.10.0 and 1.11.0. Check: the Upstream comparison section in the task notes records `diff -r --exclude='*.map'` of `dist/storage` between the 1.10.0 and 1.11.0 packages (no differences), the stored versions of `pi.generation` (3), `pi.live` (4), `pi.tool` (5) and `CODEMODE_MODULE_VERSION` (3), and the SQLite schema version (3).
13. `docs/pi-upstream.md` is current. Check: read the file and its diff against the base revision; the patch names read `@1.11.0`, no `@1.10.0.patch` name remains, the sentences added in `aab95bf98` and the storage-comparison sentence are unchanged, and `Pi Durable 1.10.0 storage check` remains the latest storage check section with no `Pi Durable 1.11.0 storage check`.
14. `pnpm check` exits 0 on the new packages. Check: run `pnpm check`; it exits 0; record the command and exit code in the task notes and the commit message. The branch runs the whole-repository check because the new package types are imported across `extensions/`, `lib/`, `server/`, `shared/`, `web/` and `test/`, and a file-level check misses a caller that the upgrade breaks.
15. The fast suite passes on the new packages. Check: run the fast-suite command from the lander settings in `/workspace/.ultimate/settings.json` (with its 900-second window); it exits 0; record the command, exit code and test counts in the task notes and the commit message. The branch needs the full fast suite because the upgrade changes shared harness types and behavior that tests across the repository exercise; use the worker and hook limits from that command so the host does not time out.
16. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review by the `refinement-review` subagent (#389433):

1. Evidence gap, criteria 11 and 12: "no SQLite schema or stored version moved" had no check (minor). Fixed: added criterion 12, which requires the task notes to record `diff -r --exclude='*.map'` of `dist/storage` between 1.10.0 and 1.11.0 (no differences) and the stored versions `pi.generation` 3, `pi.live` 4, `pi.tool` 5, `CODEMODE_MODULE_VERSION` 3 and SQLite schema 3. Problem now says the `.map` files differ.
2. Evidence gap, criterion 6: provenance was proved at the full-server conversations test instead of the harness boundary (minor). Fixed: criterion 6 now requires one fast test in `test/pi-durable-input.test.ts` that asserts placement and `input: true`, passing with the patches and failing on the unpatched copy.
3. Evidence gap, criteria 5 to 9: the scratch install had no method and no place to record its failing run (minor). Fixed: Approach step 2 defines the unpatched scratch copy (copy the branch worktree, remove `patchedDependencies`, run `pnpm install`); criteria 5 to 9 require recording the command and failing assertion in the task notes.
4. Evidence gap, criterion 4: `grep -rn` scans `.git` and the allowed lines were hard to read (minor). Fixed: it uses `git grep -n "1\.10\.0" -- . ':!pnpm-lock.yaml' ':!backlog'` and names the `## Pi Durable 1.10.0 storage check` section as the only allowed lines.
5. Evidence gap, criterion 12: "rules unchanged" had no observation (minor). Fixed: criterion 13 reads the file and its diff against the base revision, checking the sentences from `aab95bf98`, the new storage-comparison sentence, and the absence of a 1.11.0 section.
6. Evidence gap, criteria 13 and 14: they run the whole tree in the branch (minor). No change: the project instructions allow full checks when the task requires it, the reason is stated, and criterion 15 names the 900-second window from the lander settings.
7. Evidence gap, criterion 2: the frozen install exits 0 on the base revision too (minor). No change: `pnpm list --depth 0` listing the packages at 1.11.0 makes the criterion tell the change from its absence.
8. Documentation gap: the storage-check rule did not say how to prove that neither changed (the user). User decision: add the sentence "To show that neither changed, record `diff -r` of `dist/storage` between the releases (without `*.map`), the stored versions of tasks, documents and entries, and the SQLite schema version in the task notes." Landed from this refinement branch in commit `d99b4679f` on `docs/pi-upstream.md`. Criterion 12 proves the comparison; criterion 13 checks the sentence stays.
9. Gap, Files list: it lacked `test/` for `test/layers.test.ts` (minor). No change: refine-task Step 5 says tests that serve the task need no entry in the Files list; ULT-172 followed the same rule.
10. Gap, Approach step 3: it said "the six comments" though `pnpm-workspace.yaml` has a seventh comment with the patch names (minor). Fixed: it now says "the comments".
11. Gap, Success line: it claimed every installation runs 1.11.0 (minor). Fixed: Problem now says the branch lands with the 1.11.0 pins in the manifests and the lock file.
12. Too much, Approach and Choices: commit counts, hashes and internal call names (minor). Fixed: removed `3,329 commits`, the commit hashes, `agentHooks(agent.extensions, ...)` and `endAnsweredRun(runtime, run, context)` from Approach and Choices; Approach step 2 says to regenerate the hunks that no longer apply, keeping each hunk's behavior.
13. Too much, repeated non-adoption list: it appeared in Approach 5, Non-goals and Choices (minor). Fixed: it stays in Non-goals; removed the duplicate Approach step and the repeated Choices bullets (storage section and restart). The restart is a post-landing check in Approach step 6.
14. Too much, Problem: changelog items that change no decision (minor). Fixed: Problem keeps `agentHooks()`, `endAnsweredRun`, storage and versions, and the `abort()` result, plus one line on the upstream Ultimate app's Claude Code-only changes. Removed model names, `ModelRuntime.dispose()`, `minimatch`, chord plugin and store details, and file tool path behavior.
15. Too much, Approach 1 and Choices: the `minimatch` release-age hedge (minor). Fixed: removed; `minimatch` 11.0.13 was published 2026-12-12, more than seven days before 2026-12-29.
16. Too much, the mermaid diagram: it repeated the steps (minor). Fixed: removed.

Documentation check: the lasting decisions are the seven-day release rule, the patch rule and the storage-check rule in `docs/pi-upstream.md`. This refinement branch lands the new storage-comparison sentence in `d99b4679f`. `docs/pi-upstream.md` is in Files with criteria 11 and 13. No other document becomes false.

Approved by the user on 2026-12-29 in #389433 (Approve and request implementation). The approved draft is "Draft 1 (unapproved), #389433"; the approved plan and criteria are the task fields.

Rejected: target 1.12.0, because it was published 2026-12-25 and is younger than seven days on 2026-12-29.
Rejected: adopt the new 1.11.0 features or add the original main branch's pi-ai and pi-coding-agent patches, because the approved scope keeps the 1.11.0 defaults and our line lacks the features those patches serve.
Rejected: leave the storage-comparison sentence out of docs/pi-upstream.md; the user chose to add it and land it from this refinement branch in commit d99b4679f.

Refinement review outcome (full findings and results are in the Draft 1 note): all 7 evidence gaps resolved (criterion 12 added for the storage comparison; criterion 6 is now a fast harness test; the scratch-copy method is in Approach step 2 and criteria 5 to 9; criterion 4 uses git grep; criterion 13 checks the docs diff; criterion 15 names the 900-second window), 2 findings with no change (criteria 13 and 14 run the full checks as the task requires; criterion 2 keeps the pnpm list check), 1 documentation gap decided by the user and landed in d99b4679f, 2 minor gaps fixed ("the comments"; the Success line), and 5 detail cuts made (hashes and internal names, the repeated non-adoption list, Problem changelog items, the minimatch hedge, the diagram). No finding remains open.

Implementation, #391133

Commit: 2ca08dc71 (before review; the Review section and any follow-up commit are added below).

### Upstream comparison (v1.10.0 23b38e60d to v1.11.0 968e93846)

Upstream has no patch files: `git ls-tree -r --name-only v1.11.0 | grep -E '\.patch$'` and the same at v1.10.0 print nothing. Both patches remain. The original `main` branch's `pi-ai` and `pi-coding-agent` patches were not added.

Patches:
- `patches/@earendil-works__chord@1.11.0.patch`: `packages/chord/src/output.ts` (and `dist/output.js`) is unchanged between v1.10.0 and v1.11.0. The hunk applies unchanged; result: kept, only renamed to 1.11.0.
- `patches/@earendil-works__pi-durable@1.11.0.patch`: no upstream patch files; all five patched behaviors remain absent from 1.11.0. Upstream `agentHooks()` in `packages/durable/src/harness/agent.ts` now takes the selected extensions instead of the agent, so the harness `beforeInput` hunk calls `agentHooks(agent.extensions, "pi.generation")`. Upstream rewrote the end of an answered run around `endAnsweredRun(runtime, fallback, context)` and `answerOf()` in `generation.ts`, so the `prepareBoundary(..., "final", runtime.now())` hunk moved to the new call site. The other hunks (inbox, submissions, scheduler, env/node, compaction, session, transaction and types) still apply with their behavior; result: regenerated and kept.

Borrowed from Pi entries in `docs/pi-upstream.md`:
- `server/http.ts`: `packages/coding-agent/src/core/http-dispatcher.ts` is unchanged between v1.10.0 and v1.11.0, and `@earendil-works/pi-coding-agent` still does not export `configureHttpDispatcher` or `applyHttpProxySettings` at its package root; result: kept.
- `pnpm-workspace.yaml`: covered under Patches: chord `output.ts` unchanged and every pi-durable patched behavior absent from 1.11.0; both patch registrations renamed to 1.11.0; result: kept.
- `extensions/messages/server.ts`: upstream 1.11.0 changes generation end handling (`onRunEnd`, `endAnsweredRun`) but adds no `beforeInput` hook; result: kept.
- `extensions/prompt/server.ts` (beforeInput use): no `beforeInput` hook in 1.11.0; result: kept.
- `extensions/conversations/server.ts`: no `beforeInput` hook in 1.11.0; result: kept.
- `extensions/setup/server.ts`: no `beforeInput` hook in 1.11.0; result: kept.
- `extensions/models/server.ts`: no `beforeInput` hook in 1.11.0; the generation end rewrite changed `endRun` to async and added run-end notes, but the patched boundary arguments still apply at every changed boundary; result: kept.
- `extensions/pause/server.ts`: upstream `scheduler.ts` changed abort withdrawal to return withdrawn inputs and `agentHooks()` callers, but still has no scheduler `hold()`/`release()`; result: kept.
- `extensions/coding-tools/diff.tsx`: durable `packages/durable/src/tools/edit.ts` changed path resolution and added `subject`, `edit-diff.ts` is unchanged; the internal untyped `details.patch` and `details.diff` results remain; result: kept.
- `extensions/prompt/server.ts` (copied tool guidance): `packages/coding-agent/src/core/system-prompt.ts` is unchanged between v1.10.0 and v1.11.0; the coding-agent `src/core/tools/*.ts` files changed path resolution, image diagnostic text, output limits and PowerShell telemetry, but the root still exports neither `buildSystemPromptSections` nor the per-tool prompt contributions, and the adapted guidance remains accurate; result: kept.
- `web/src/app/model.ts`: durable `harness/tool.ts` changed for `subject`, park arguments and abort settlement, but `renderDiagnostics()` still appends the trailing `<harness>` block; result: kept.
- `web/src/sdk/format.ts`: coding-agent `footer.ts` changed billing label rendering, but `formatTokens` is unchanged and still not exported at the package root; result: kept.
- `web/src/sdk/events.ts`: `packages/coding-agent/src/core/event-bus.ts` is unchanged between v1.10.0 and v1.11.0; result: kept.
- `extensions/coding-tools/web.tsx`: durable `tools/bash.ts` changed shell output limit options and PowerShell telemetry, `tools/edit.ts` changed path lookup and added `subject`, but the `exit_code` diagnostic and untyped `details.patch`/`details.diff` remain; result: kept.
- `server/tool-arguments.ts`: `packages/ai/src/utils/retry.ts` adds `schema_enforcement_failed` to `RETRYABLE_PROVIDER_ERROR_PATTERN`; our quota wording and non-retryable rule do not change; result: kept.
- `.ultimate/skills/measure-switch/copy-paused.ts`: `packages/durable/src/storage/sqlite/migrations.ts` is unchanged and `dist/storage` is identical; chord document transaction changes do not change the stored document operation format, and no offline document-update API is exposed; result: kept.
- `extensions/subagents/server.ts`: durable `harness/tool.ts` changes around `subject` and settling leave `ToolTaskInput.assistant` for kind `"model"` unchanged; result: kept.
- `extensions/automations/providers/codemode.ts`: durable `ToolTask` with a code-written assistant entry (`kind: "model"`) is still supported by `harness/tool.ts`; result: kept.
- `lib/skills.ts`: coding-agent `agent-session.ts` changed direct-call error loading and tool loadout, but `_expandSkillCommand` is unchanged and still not exported; result: kept.

### Storage comparison (1.10.0 to 1.11.0)

- `diff -r --exclude='*.map' pi-durable-1.10.0/package/dist/storage pi-durable-1.11.0/package/dist/storage` prints nothing, exit 0.
- Stored versions in both releases: `pi.generation` 3 (`dist/harness/generation.js`), `pi.live` 4 (`dist/harness/live.js`), `pi.tool` 5 (`dist/harness/tool.js`), `CODEMODE_MODULE_VERSION` 3 (`dist/codemode/codemode.js`), SQLite schema version 3 (`CURRENT_SQLITE_SCHEMA_VERSION`, last migration version 3 in `dist/storage/sqlite/migrations.js`).
- No `Pi Durable 1.11.0 storage check` section is added; `## Pi Durable 1.10.0 storage check` remains the latest storage check in `docs/pi-upstream.md`.

### Acceptance criteria evidence

1. Met. `grep -rn '"@earendil-works/\(chord\|pi-ai\|pi-codemode\|pi-coding-agent\|pi-durable\|pi-mcp\|pi-schema\)":' --include=package.json --exclude-dir=node_modules .` prints the seven lines of `package.json:27-33` all at `1.11.0`, no 1.10.0.
2. Met. `CI=true pnpm install --frozen-lockfile` exited 0. `CI=true pnpm list --depth 0` lists `@earendil-works/chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent`, `pi-durable`, `pi-mcp` and `pi-schema` at 1.11.0.
3. Met. `ls patches` prints only `@earendil-works__chord@1.11.0.patch` and `@earendil-works__pi-durable@1.11.0.patch`.
4. Met. `git grep -n "1\.10\.0" -- . ':!pnpm-lock.yaml' ':!backlog'` prints only lines 53-59 inside the `## Pi Durable 1.10.0 storage check` section of `docs/pi-upstream.md`.
5. Met. Branch: `pnpm test test/ansi-output.test.ts` passed 13 tests. Scratch unpatched 1.11.0 install at `/tmp/ult-207-unpatched` (copy of the worktree without `patchedDependencies`, then `pnpm install --prefer-offline`): `pnpm test test/ansi-output.test.ts` exited 1, 7 failed and 6 passed; failing assertions include `AssertionError: expected 'Heading\n\t[brackets] reset' to be '\u001b[1m\u001b[94mHeading\u001b[22;3…'`, `expected '\u007f\u0085text' to be 'text'`, and `expected { text: 'Heading\nlast\n', …(2) } to deeply equal { …(3) }`.
6. Met. `test/pi-durable-input.test.ts`, test "places hook entries transactionally before initial and queued run inputs, not steering", now asserts `view.entries` of kinds note/`pi.user` are ordered `input-test.note`, `pi.user`, `pi.user`, `input-test.note`, `pi.user` (hook entry before its input), and all three `pi.user` entries have `entry.input === true`. Branch: `pnpm test test/pi-durable-input.test.ts` passed 4 tests. Scratch unpatched: exited 1, 2 failed and 2 passed, with `AssertionError: expected +0 to be 1` (beforeInput hook never called) and `expected [ 'first', 'next' ] to deeply equal [ 'before', 'first', 'before', 'next' ]`.
7. Met. Branch: `pnpm test test/compaction-summary.test.ts` passed 1 test. Scratch unpatched: exited 1, 1 failed, `AssertionError: expected 13107 to be 16384`.
8. Met. Branch: `pnpm test extensions/pause/test/pause.test.ts` passed 23 tests. Scratch unpatched: exited 1, 16 failed and 7 passed, with `TypeError: harness.hold is not a function`.
9. Met. Branch: `pnpm test test/node-execution-env-spawn.test.ts` passed 1 test. Scratch unpatched: exited 1, 1 failed, `AssertionError: expected [] to have a length of 1 but got +0`.
10. Met. `node scripts/pi-upstream.ts` prints `✓ 18 Pi couplings listed in docs/pi-upstream.md, each present and marked.` and exits 0.
11. Met. The Upstream comparison section above covers both files in `patches/` and every entry under Borrowed from Pi, names each upstream change and each result, and records that upstream has no patch files, both patches remain, and the original `main` branch's `pi-ai` and `pi-coding-agent` patches were not added.
12. Met. The Storage comparison section above records the empty `diff -r --exclude='*.map'` of `dist/storage` between 1.10.0 and 1.11.0, the stored versions `pi.generation` 3, `pi.live` 4, `pi.tool` 5, `CODEMODE_MODULE_VERSION` 3, and SQLite schema version 3.
13. Met. `git diff 888cea14a8d525846ad56b792b423e2917389507 -- docs/pi-upstream.md` changes only line 4 (patch names and the prose version to 1.11.0). The sentences added in `aab95bf98` and the storage-comparison sentence from `d99b4679f` are unchanged; `Pi Durable 1.10.0 storage check` remains the latest section and there is no `Pi Durable 1.11.0 storage check`.
14. Met. `pnpm check` exited 0: `vp check` reported all 1270 files formatted and no warnings, lint errors or type errors in 1151 files; `node scripts/deps.ts` reported 57 extensions and no cycles; `node scripts/pi-upstream.ts` printed its checkmark.
15. Met. `pnpm test --maxWorkers 2 --hookTimeout 15000` (the fast-suite command from `/workspace/.ultimate/settings.json`, 900-second window) exited 0: 417 test files, 2989 tests passed in 362.92s. Targeted five-file run passed 42 tests exit 0.
16. Pending. Review section is appended after the reviewer round; this note is updated then.

Review, #391595, range 888cea14a8d525846ad56b792b423e2917389507..2ca08dc71feccdb2d330a4734254544f4daa5c15: APPROVED
- [P3] Criterion 6 failing evidence does not name the new assertions, test/pi-durable-input.test.ts:94-108: no change to the committed test. The unpatched copy stops earlier at `expect(calls).toBe(1)`; a one-off scratch run with only that line bypassed shows the new placement assertion failing with `expected [ 'pi.user', 'pi.user', 'pi.user' ] to deeply equal [ 'input-test.note', 'pi.user', …(3) ]`. The new assertions pass on the patched 1.11.0 run (4 tests).
Decisions: none

Criterion 16 is met: the Review section above covers the submitted tip 2ca08dc71 and there are no P0 to P2 findings.

Post-landing check (Approach step 6): after the landing, restart the host so the running process loads the 1.11.0 packages. A landing concludes this branch, so this remains for the starter or user.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-29T10:49:34Z

---

Landing audit #391670 checked 2ca08dc: passed.
- Criterion 1: met. git grep at the tip shows package.json lines 27-33 name 1.11.0 for all seven @earendil-works packages and no 1.10.0 remains.
- Criterion 2: met. pnpm-lock.yaml resolves the seven packages at 1.11.0 with both patch hashes, and the notes and commit message record CI=true pnpm install --frozen-lockfile exit 0 and pnpm list --depth 0 listing them at 1.11.0.
- Criterion 3: met. patches/ holds only @earendil-works__chord@1.11.0.patch and @earendil-works__pi-durable@1.11.0.patch.
- Criterion 4: met. git grep for 1.10.0 at the tip prints only docs/pi-upstream.md lines 53-59, inside the Pi Durable 1.10.0 storage check section.
- Criterion 5: met. The notes record pnpm test test/ansi-output.test.ts passing on the patched 1.11.0 install and the unpatched scratch run failing 7 tests with the recorded assertion.
- Criterion 6: met. test/pi-durable-input.test.ts adds assertions that the hook entry comes before its inputs and that each pi.user entry has input: true; the notes record 4 passing tests on the patched install and 2 failures with assertions on the unpatched copy.
- Criterion 7: met. The notes record pnpm test test/compaction-summary.test.ts passing on the patched install and failing on the unpatched copy with expected 13107 to be 16384.
- Criterion 8: met. The notes record extensions/pause/test/pause.test.ts passing 23 tests on the patched install and 16 failures on the unpatched copy with TypeError: harness.hold is not a function.
- Criterion 9: met. The notes record test/node-execution-env-spawn.test.ts passing on the patched install and failing on the unpatched copy with expected [] to have a length of 1.
- Criterion 10: met. Every Pi upstream marker at the tip names 1.11.0, and the notes record node scripts/pi-upstream.ts printing its checkmark and exiting 0.
- Criterion 11: met. The Upstream comparison section covers both patch files and all 19 Borrowed from Pi entries with the upstream change and result for each, and records no upstream patch files, both patches kept, and no pi-ai or pi-coding-agent patch added.
- Criterion 12: met. The Storage comparison section records the empty diff -r --exclude='*.map' of dist/storage, pi.generation 3, pi.live 4, pi.tool 5, CODEMODE_MODULE_VERSION 3 and SQLite schema 3.
- Criterion 13: met. The diff of docs/pi-upstream.md changes only line 4 to the @1.11.0 names; the storage-comparison sentence stays, Pi Durable 1.10.0 storage check remains the latest section, and no 1.11.0 section exists.
- Criterion 14: met. The notes and commit message record pnpm check exit 0 with the vp check, deps and pi-upstream results.
- Criterion 15: met. The notes and commit message record pnpm test --maxWorkers 2 --hookTimeout 15000 exit 0 with 417 test files and 2989 tests passed in 362.92s.
- Criterion 16: met. The Review section by #391595 covers the range ending at tip 2ca08dc71 and holds one P3 finding, with no P0 to P2 findings.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as f5f39dc7aa1a0fcfcebffd18c2a40cab9f78206d on ulti-agent-main (#24069), 2 commits.

Ultimate moves the seven @earendil-works Pi packages from 1.10.0 to 1.11.0 in package.json, pnpm-workspace.yaml and pnpm-lock.yaml. Both patches are renamed to @1.11.0, the pi-durable patch is regenerated for the 1.11.0 end-of-run and agentHooks changes, all Pi upstream markers and docs/pi-upstream.md are current, and test/layers.test.ts and test/pi-durable-input.test.ts are updated. The notes record the upstream comparison, the storage comparison, pnpm check exit 0, the fast suite at 417 files and 2989 tests, and the failing unpatched scratch runs for the five patch tests. A recorded code review covers the tip with one P3 finding only. The host restart after the landing remains a post-landing step.
<!-- SECTION:FINAL_SUMMARY:END -->

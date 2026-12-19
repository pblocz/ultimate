---
id: ULT-172
title: Upgrade the Pi packages to 1.10.0, a version more than seven days old
status: To refine
assignee: []
created_date: '2026-12-19T12:24:40Z'
updated_date: '2026-12-19T13:27:21Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->

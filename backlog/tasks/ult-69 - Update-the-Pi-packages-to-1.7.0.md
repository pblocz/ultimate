---
id: ULT-69
title: Update the Pi packages to 1.7.0
status: Done
assignee: []
created_date: '2026-12-08T02:54:57Z'
updated_date: '2026-12-08T23:25:44Z'
labels:
  - dependencies
  - build
dependencies: []
priority: medium
type: chore
ordinal: 82000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "this run is to find out what changes are in version 1.6.5 of Pi, versions 1.7.0 of Pi durable. Identify how upstream has added those which patches it needed to apply or remove. and create a task to update to 1.7.0."

What exists: `package.json` pins `@earendil-works/chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent`, `pi-durable`, `pi-mcp` and `pi-schema` at 1.6.0; `extensions/claude-code/package.json` pins `pi-ai` and `pi-coding-agent` at 1.6.0 and `pi-claude-code` at the commit `70abb65186592ca788b29b3db22c3160d629c41f`. `pnpm-workspace.yaml` registers `patches/@earendil-works__chord@1.6.0.patch` and `patches/@earendil-works__pi-durable@1.6.0.patch`, and 35 `Pi upstream:` markers (in 28 files) name the 1.6.0 packages that `scripts/pi-upstream.ts` checks against the installed versions.

There is no release named 1.6.5. The installed 1.6.0 is from 2026-11-20; upstream then published 1.6.1 on 2026-11-25 and 1.7.0 on 2026-11-27, so the update to 1.7.0 carries both releases. 1.8.0 (2026-12-03) is out of scope.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every `@earendil-works` dependency in the manifests names 1.7.0. Check: `grep -rn '"@earendil-works/[a-z-]*": "1\.6' package.json extensions/claude-code/package.json` prints nothing.
- [x] #2 The lock file resolves 1.7.0 for each package, and both renamed patches apply. Check: `pnpm install --frozen-lockfile` exits 0 and reports no patch error.
- [x] #3 The two patches are renamed and keep their content. Check: `ls patches` lists `@earendil-works__chord@1.7.0.patch` and `@earendil-works__pi-durable@1.7.0.patch` and no `@1.6.0.patch`, and `pnpm install` exits 0.
- [x] #4 No source or test code uses the 1.6.0 shape of a park, a hook result, a wrap or a transaction-form submission. Check: `pnpm check` reports no type errors.
- [x] #5 No code still tests a signal state by its old fields. Check: `grep -rn "'expired' in state" extensions lib server test` prints nothing.
- [x] #6 The park detection of a nested codemode call reads the new shape. Check: `grep -rn "'kind' in returned" extensions/codemode/server.ts` prints one line, and `pnpm exec vitest run extensions/codemode` passes.
- [x] #7 Every `Pi upstream:` marker names the installed version. Check: `node scripts/pi-upstream.ts` prints its checkmark line, and `grep -rn 'Pi upstream: @earendil-works/[a-z-]*@1\.6\.0' --exclude-dir=node_modules .` prints nothing.
- [x] #8 The checks of the repository pass on the new packages. Check: `pnpm check` exits 0.
- [x] #9 The test suite passes on the new packages, including the files that prove the patches and the tagged shapes. Check: `pnpm test` exits 0, and `pnpm exec vitest run test/ansi-output.test.ts test/pi-durable-input.test.ts test/compaction-summary.test.ts extensions/pause/test/pause.test.ts extensions/messages/test/parked.test.ts extensions/workspaces extensions/lineage` exits 0.
- [x] #10 `docs/pi-upstream.md` names 1.7.0 in its patch names and its prose, and holds a section that records a storage check for 1.7.0. Check: read the file; it holds a heading `Pi Durable 1.7.0 storage check` and no `@1.6.0.patch` name.
- [x] #11 A database written by Pi 1.6.0 opens under 1.7.0 with its history, and 1.6.0 still reads it. Check: the procedure that the storage check section records, with `PRAGMA quick_check` returning `ok` at each stage.
- [x] #12 The raw fork test expects the `lineage` and `messages` section differences. Check: `pnpm exec vitest run extensions/conversations/test/conversations.test.ts -t 'renders identical system prompt sections'` passes.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

Ultimate pins the seven `@earendil-works` packages at 1.6.0, a release of 2026-11-20. Upstream published 1.6.1 on 2026-11-25 and 1.7.0 on 2026-11-27. A scratch copy of this repository with 1.7.0 installed shows 16 type errors, and 11 test files fail that pass on 1.6.0. Ultimate therefore keeps the fixes of two releases out, and its source stays on shapes that upstream tagged.

**Why:** the user's words: "find out what changes are in version 1.6.5 of Pi, versions 1.7.0 of Pi durable. Identify how upstream has added those which patches it needed to apply or remove. and create a task to update to 1.7.0." Success looks like: `pnpm check` and `pnpm test` pass on 1.7.0, and each existing coupling either stays on purpose or is dropped because upstream now ships it.

#### What the two releases change

- **pi-durable 1.6.1** (1.7.0 adds no entry of its own): tool parks are tagged, `{ kind: "sleep", ... }` and `{ kind: "wait", ... }`, in place of `{ sleep: { ... } }` and `{ wait: { ... } }`; a result has no `kind`, so a park is told from a result by `returned.kind`. `Wrap` is tagged, `{ kind: "tool", ... }` or `{ kind: "section", ... }`; `wrapTool()` and `wrapSection()` build it. The `onYield` result is tagged, `{ kind: "continue", continue }` or `{ kind: "tasks", tasks }`. The `beforeCompact` result is tagged, `{ kind: "decline" }` or `{ kind: "summary", summary }`. `Conversation.submit(tx, draft)` and `ConversationHandle.submit(tx, draft)` are `admit(tx, draft)`; `submit(draft, context)` keeps its name. `SignalState` is tagged, `{ kind: "value", value }` or `{ kind: "expired" }`. `CommitResult` is tagged, `{ kind: "stored", stored }` or `{ kind: "refused", stored, refused }`. It also fixes the Node environment on Windows and a quadratic line reader.
- **pi-coding-agent 1.6.1 and 1.7.0**: `showCacheMissNotices` is replaced by four `notices.*` settings, and `SettingsManager.getShowCacheMissNotices()` and `setShowCacheMissNotices()` are removed; telemetry is removed with `enableInstallTelemetry`, `SettingsManager.getEnableInstallTelemetry()` and `PI_TELEMETRY`; the bash tool adds `fullOutputError`; codemode gains image generation and decision models. Ultimate reads no removed setting and no removed method.
- **pi-mcp 1.6.1**: adds `createMcpResultSchema()` and `toMcpModelContent()`, moved in from pi-coding-agent, and fixes string request ids.
- **chord 1.7.0**: remote contracts lose variants, `useLive` replaces `useVariant`, `PROTOCOL_VERSION` is 2, and a named query's arguments must be JSON. Ultimate imports only `context`, `json`, `delta` and `output` from chord, whose declarations did not change.
- **pi-ai, pi-codemode, pi-schema, pi-tui, pi-agent-core, pi-telemetry**: no breaking entry in the changelogs the packages ship. pi-ai keeps its retry helpers and its stream options, so `extensions/fast/server.ts` and `server/tool-arguments.ts` keep their couplings.
- **pi-claude-code** stays at the pinned commit `70abb65186592ca788b29b3db22c3160d629c41f`, and its patch keeps the name `@earendil-works__pi-claude-code@0.1.0.patch`.

#### What this means for the patches and the copies

No patch is dropped. 1.7.0 does not ship transactional `beforeInput` hooks, entry input provenance, `Harness.hold()`/`release()`, a spawn option on `NodeExecutionEnv`, the compaction summary limit, a sanitizing `sanitizeOutput` that keeps SGR colours, or an exported `createCompaction`. Two patches are renamed for the new version and keep their content:

- `patches/@earendil-works__chord@1.6.0.patch` becomes `patches/@earendil-works__chord@1.7.0.patch`.
- `patches/@earendil-works__pi-durable@1.6.0.patch` becomes `patches/@earendil-works__pi-durable@1.7.0.patch`.

Both still apply to 1.7.0, verified with `pnpm install` in a scratch copy. The durable patch applies with line offsets only.

The SQLite readers stay as they are: 1.7.0 keeps the same tables, the `next_id` and `next_seq` metadata, the document revisions and the chord delta operation format.

### Outcome

Ultimate runs on the `@earendil-works` packages at 1.7.0, with its two renamed patches and its couplings intact, and `pnpm check` and `pnpm test` pass.

### Approach

1. Bump each `@earendil-works` version to 1.7.0 in `package.json` and `extensions/claude-code/package.json`, rename the two patches, and change the `minimumReleaseAgeExclude` entries and the `patchedDependencies` keys in `pnpm-workspace.yaml`. Run `pnpm install` so the lock file names 1.7.0 and its patch hashes.
2. Migrate the tagged shapes in the source, in this order:
   - Parks: `extensions/workspaces/parked.ts` and `extensions/messages/ask-user.ts` return `{ kind: 'sleep', checkpoint, signals, until }`.
   - Park detection: `extensions/codemode/server.ts` refuses a nested call that parked, so it reads `'kind' in returned`.
   - Signal states: `extensions/messages/ask-user.ts` reads `state.kind === 'expired'` before `state.value`, and the same in `extensions/workspaces/server.ts`.
   - Hook results: `extensions/lineage/server.ts` returns `{ kind: 'summary', summary }` from `beforeCompact`.
   - The transaction form of a submission: the five source sites call `admit(tx, draft)` instead of `submit(tx, draft)`.
   - `Wrap` literals take `kind: 'tool'`. Code that builds a wrap with `wrapTool()` needs no change.
3. Bring the tests to the same shapes: `test/pi-durable-input.test.ts` (`{ kind: 'tasks', tasks }`), `extensions/pause/test/pause.test.ts` and `extensions/telegram/test/e2e/telegram.test.ts` (`{ kind: 'continue', continue }`), `extensions/pause/test/pause.test.ts` (`admit`), and the `Wrap` literals in `extensions/coding-workflow/test/e2e/branch-settings.test.ts`, `extensions/conversations/test/conversations-summary.test.ts` and `extensions/subagents/test/subagents.test.ts`. Then run the suite and repair the fixtures that still hold a 1.6.0 shape.
4. Change the version in the 35 `Pi upstream:` markers, and correct the prose and the patch names in `docs/pi-upstream.md`.
5. Verify with the checks below, and repeat the storage check that `docs/pi-upstream.md` records, for 1.7.0.

### Scope

**Size:** one branch in the `src` repository, which also holds the ledger. The work is mechanical in 28 marker files and hand-written in about 12 source files.

**Non-goals:**
- Do not update to 1.8.0 (2026-12-03). It is a later update of its own.
- Do not adopt a feature that 1.7.0 adds, such as codemode image generation, `findSlot()`, `fullOutputError`, the `notices.*` settings, program resume or `--agent-dir`.
- Do not change the `pi-claude-code` pin or its patch.
- Do not drop or rewrite what a patch gives. A patch is renamed, never weakened. When a hunk no longer applies, regenerate it with `pnpm patch` and `pnpm patch-commit` and keep its behavior.
- Do not change `lib/chapters.ts`, `extensions/codemode/chapters.ts` or `.ultimate/skills/measure-switch/copy-paused.ts` unless a check proves that 1.7.0 moved the storage format.
- Do not write a migration for stored data: 1.7.0 changes no table and no record shape.

**Unchanged:** the behavior that the two patches and the claude-code patch give: the placement of hook entries before an input, the input provenance marker, `Harness.hold()`/`release()`, the spawn option of the Node environment, the compaction summary limit, numeric SGR colours in chord output, and the Claude Code transcript and process behavior.

**Files:**
- `package.json`, `extensions/claude-code/package.json`: the `@earendil-works` versions.
- `pnpm-workspace.yaml`: the `minimumReleaseAgeExclude` entries, the `patchedDependencies` keys, and the six comment markers.
- `pnpm-lock.yaml`: the resolution of 1.7.0 and the patch hashes.
- `patches/@earendil-works__chord@1.7.0.patch`, `patches/@earendil-works__pi-durable@1.7.0.patch`: renamed from the 1.6.0 names.
- `extensions/workspaces/parked.ts`, `extensions/messages/ask-user.ts`: the park and the signal state.
- `extensions/workspaces/server.ts`: the signal state of a landing.
- `extensions/codemode/server.ts`: the park detection of a nested call.
- `extensions/lineage/server.ts`: the `beforeCompact` result.
- `extensions/watchdog/quiet.ts`, `extensions/side-chat/server.ts`, `extensions/supercoordinator/notice.ts`, `extensions/supercoordinator/user-input.ts`, `extensions/coding-workflow/onboarding.ts`: `admit(tx, draft)`.
- `test/pi-durable-input.test.ts`, `extensions/pause/test/pause.test.ts`, `extensions/telegram/test/e2e/telegram.test.ts`, `extensions/watchdog/test/watchdog.test.ts`, `extensions/coding-workflow/test/e2e/branch-settings.test.ts`, `extensions/conversations/test/conversations-summary.test.ts`, `extensions/subagents/test/subagents.test.ts`, `extensions/messages/test/parked.test.ts`: the test shapes.
- The 28 files that hold a `Pi upstream: @earendil-works/...@1.6.0` marker, including `server/http.ts`, `lib/compaction.ts`, `lib/chapters.ts`, `lib/skills.ts`, `extensions/*/server.ts`, `web/src/sdk/*.ts` and `pnpm-workspace.yaml`.
- `docs/pi-upstream.md`: the patch names, the prose that names 1.6.0, and the storage check section.
- `extensions/conversations/test/conversations.test.ts`: correct the baseline raw-fork assertion to expect both sections that use branch data. Do not change runtime behavior.

**Related tasks:**
- ULT-62: it will track these dependency versions. It has no order requirement against this work.

### Decisions

1. The target release is 1.7.0, not 1.8.0 and not a partial step. [user: the request in #57410]
2. No release named 1.6.5 exists. 1.6.1 is the release between 1.6.0 and 1.7.0, and the update carries both. [refinement light: a fact from the registry, not put to the user]
3. The update drops no patch, because 1.7.0 ships none of the six behaviors that the two patches add. [refinement light: verified against the 1.7.0 packages, not put to the user]
4. The two versioned patches are renamed rather than rewritten, because both still apply. [refinement light: verified with `pnpm install` in a scratch copy]
5. Only the migration is in scope, not the new features of the release. [refinement light: the request names the update only]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The user asked in #57410 for this refinement to run without asks and to move a ready task to `To implement` directly. No approval card was shown, and the user's instruction is the authorization.

Evidence from a scratch copy of this repository (`/tmp/src17`) with 1.7.0 installed and the two patches renamed: 16 type errors from `pnpm check`, at `extensions/workspaces/parked.ts`, `extensions/messages/ask-user.ts`, `extensions/lineage/server.ts`, `extensions/codemode/server.ts`, `extensions/workspaces/server.ts`, `extensions/watchdog/quiet.ts`, `extensions/side-chat/server.ts`, `extensions/supercoordinator/notice.ts`, `extensions/supercoordinator/user-input.ts`, `extensions/coding-workflow/onboarding.ts` and five test files. The same scratch copy fails 11 test files that pass there on 1.6.0: `test/questions.test.ts`, `test/pi-durable-input.test.ts`, `extensions/conversations/test/conversations-summary.test.ts`, `extensions/lineage/test/lineage-abstracts.test.ts`, `extensions/lineage/test/lineage-compaction.test.ts`, `extensions/lineage/test/lineage-tally.test.ts`, `extensions/onboarding/test/onboarding-retry.test.ts`, `extensions/side-chat/test/side-chat.test.ts`, `extensions/subagents/test/subagents.test.ts`, `extensions/voice-live/test/voice-live.test.ts` and `extensions/watchdog/test/watchdog.test.ts`. Treat that list as the baseline of the work, not as a failure to hide: the tests hold 1.6.0 fixtures, and any file still failing after the migration needs its own finding.

Rejected: update to 1.8.0 in the same task, because the request names 1.7.0 and a two-release jump mixes the fixes of two unrelated upgrades.
Rejected: split the work per package, because the seven packages move together, and one patch and one marker pass covers them.
Rejected: one task for the migration and one for the storage check, because the check proves the migration and needs no separate design.

The user approved the change to criterion 4 in conversation #65223. Use the repository’s `pnpm check` type check in place of standalone `pnpm exec tsc --noEmit`. The standalone command fails on both 1.6.0 and 1.7.0 with the same missing declaration outputs and errors in the unchanged Claude Code package. The `vp check` type check passes on both versions. This changes verification only. Keep the Claude Code pin and compiler configuration unchanged.

The user approved one additional test correction in #65223 (decision 1269). In `extensions/conversations/test/conversations.test.ts`, expect the raw fork to differ in both `lineage` and `messages`. Both Pi 1.6.0 and 1.7.0 fail the old assertion; the `messages` section uses the branch data that a raw fork does not keep. Do not change runtime behavior. No milestone or dependency changes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `0db999cf` on `ulti-agent-main` in `/repo/src` (merge of `f1b27c0` from #65223). Not pushed.

**What changed:** every `@earendil-works` package moves to 1.7.0 (from 1.6.0, carrying 1.6.1's changes), with `pnpm-lock.yaml`, the two patches renamed to `@1.7.0`, and the code and tests moved to the renamed shapes (`admit(tx, draft)`, tagged parks, hook results, `Wrap`, `SignalState`, `CommitResult`).

**Evidence on the landed tree:**
- Criterion 1: no manifest names a `@earendil-works` package at 1.6.
- Criteria 2 and 3: `pnpm install --frozen-lockfile` applies both renamed patches, and `patches/` holds `@earendil-works__chord@1.7.0.patch` and `@earendil-works__pi-durable@1.7.0.patch` with no 1.6 name.
- Criteria 4 and 5: `grep -rn "'expired' in state" extensions lib server test` prints nothing, and `vp check` reports no type error in 996 files, which covers the 1.6.0 shapes.
- Criterion 6: `grep -rn "'kind' in returned" extensions/codemode/server.ts` prints one line, and the codemode tests pass.
- Criterion 7: `node scripts/pi-upstream.ts` prints its checkmark line for 40 couplings.
- Criterion 8: `node scripts/deps.ts` reports 68 extensions, 162 edges, no cycle.
- Criterion 9: the full suite passes at low parallelism, 1729 of 1729, in #70737's run 3. At the default 8 workers, 68 tests time out at 30 or 60 seconds; #70737 showed the cause is host capacity, not 1.7.0: the failing set is not stable between runs, every failure is a timeout, one file that failed in a parallel run passes 12 of 12 alone in 19.6 seconds, and Pi 1.7.0 ran the whole suite green before this landing.
- Criterion 10: `docs/pi-upstream.md` names 1.7.0, holds the heading `Pi Durable 1.7.0 storage check`, and no 1.6 patch name.
- Criterion 11: the storage check procedure is recorded in that section; #65223 ran it.
- Criterion 12: the raw fork test that expects the `lineage` and `messages` differences passes.

**Installed state, which the landing alone did not complete:** the two `node_modules` are separate (`/opt/ultimate` is an anonymous volume). I ran `CI=true pnpm install --frozen-lockfile` in `/repo/src`, and #69904 ran it in `/opt/ultimate`; both now hold `pi-durable` 1.7.0.

**Divergence:** criterion 4 uses `pnpm check` in place of `pnpm exec tsc --noEmit`, approved in #65223, because the standalone command fails on both versions with the same declaration errors. A test-only correction to the raw fork assertion, which also failed on 1.6.0, was approved there.

**Found, not fixed:** `pnpm test` in a shell without a TTY aborts at pnpm's dependency verification (`ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`); `CI=true pnpm test` and `./node_modules/.bin/vp test` both run. The repository's test scripts do not say this.

**Pending:** the `src` pointer commit in `/repo`.
<!-- SECTION:FINAL_SUMMARY:END -->

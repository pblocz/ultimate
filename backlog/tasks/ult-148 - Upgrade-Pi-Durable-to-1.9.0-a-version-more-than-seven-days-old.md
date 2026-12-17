---
id: ULT-148
title: Upgrade Pi Durable to 1.9.0, a version more than seven days old
status: To refine
assignee: []
created_date: '2026-12-17T11:44:52Z'
updated_date: '2026-12-17T12:56:45Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->

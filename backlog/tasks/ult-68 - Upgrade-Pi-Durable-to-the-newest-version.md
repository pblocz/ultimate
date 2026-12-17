---
id: ULT-68
title: Upgrade Pi Durable to the newest version
status: Done
assignee: []
created_date: '2026-12-08T01:16:18Z'
updated_date: '2026-12-17T13:09:24Z'
labels: []
dependencies: []
ordinal: 81000
complexity: 4
effort: 4
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task to upgrade pi-durable." Asked in conversation #45452 on 2026-12-08.

## What exists

- `package.json` pins `@earendil-works/pi-durable` to `1.6.0`. The installed copy is 1.6.0. The registry reports `1.8.0` as the newest version.
- `patches/` holds `@earendil-works__pi-durable@1.6.0.patch`, and `pnpm-workspace.yaml` registers it. `docs/pi-upstream.md` describes what the patch adds.
- About 17 tracked files carry a Pi upstream marker that names `@earendil-works/pi-durable@1.6.0`.
- `scripts/pi-upstream.ts`, part of `pnpm check`, fails when a marker does not name the installed version, and when a coupling in `docs/pi-upstream.md` has no marker. It scans every tracked file, so a ledger task must not carry the marker text itself.
- `extensions/pause/README.md` names `patches/@earendil-works__pi-durable@1.3.0.patch`, which no longer exists. That line is prose, so the check ignores it.
- The patch may not apply to a newer version without a rewrite, and the patched behaviour (transactional input-placement hooks, `Harness.hold()`/`release()`, the compaction output limit) may now be upstream.

## Related records

- ULT-62 "Track the dependencies the project builds on" is in `To refine`. It asks for a way to track dependencies, pi-durable included.
- ULT-69 "Update the Pi packages to 1.7.0" is in `To implement`. It moves every Pi package, pi-durable included, to 1.7.0. This task then covers the step from 1.7.0 to 1.8.0.
- No milestone fits this upgrade today.

Refine this task before implementation.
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
## Triage 2026-12-09, checked at d3e5c0f

Origin: #45452, "Create a task to upgrade pi-durable", and "Do we have a task in the backlog to check or update by durable version?". Created in 6fe60f6e. Siblings: none.

Record: type none; no criteria and no plan; no open points.

Estimate: complexity 4, effort 4, uncertainty 4; likely split.
- The change touches the build root (`package.json`, `pnpm-workspace.yaml`, `patches/`), `docs/`, `scripts/` and the extension folders that carry the markers, which is four or more owner folders. ULT-69 records 16 type errors in 10 source files and 11 failing test files for one such step.
- Two points need the user: the hunk that no longer applies, and the scope left after ULT-69 landed.

Claims tested:
- "`package.json` pins `@earendil-works/pi-durable` to `1.6.0`. The installed copy is 1.6.0.": false. Evidence: `grep -n 'pi-durable' package.json` returns `"@earendil-works/pi-durable": "1.7.0"` at line 29, and `node -e` on the installed `package.json` prints 1.7.0 in `/repo/src` and in `/opt/ultimate`.
- "`patches/` holds `@earendil-works__pi-durable@1.6.0.patch`, and `pnpm-workspace.yaml` registers it.": false. Evidence: `ls patches/` lists `@earendil-works__pi-durable@1.7.0.patch` and no 1.6.0 patch, and line 62 of `pnpm-workspace.yaml` registers the 1.7.0 patch.
- "About 17 tracked files carry a Pi upstream marker that names `@earendil-works/pi-durable@1.6.0`.": false. Evidence: `git grep` of the marker form returns 27 marker lines in 22 files, and every one names 1.7.0.
- "ULT-69 ... is in `To implement`.": false. Evidence: `task-context.mjs ULT-69` prints `status: Done` and `criteria 12/12 checked; Definition of Done 4/4 checked`.
- "The registry reports `1.8.0` as the newest version.": holds. Evidence: `npm view @earendil-works/pi-durable version` prints 1.8.0.
- "`docs/pi-upstream.md` describes what the patch adds.": holds. Evidence: `grep -n pi-durable docs/pi-upstream.md` line 4 names the 1.7.0 patch and each behaviour it adds.
- "`scripts/pi-upstream.ts` ... fails when a marker does not name the installed version, and when a coupling in `docs/pi-upstream.md` has no marker. It scans every tracked file": holds. Evidence: lines 44 to 70 of the script, and `node scripts/pi-upstream.ts` prints `✓ 40 Pi couplings listed in docs/pi-upstream.md, each present and marked.` and exits 0.
- "`extensions/pause/README.md` names `patches/@earendil-works__pi-durable@1.3.0.patch`, which no longer exists. That line is prose, so the check ignores it.": holds. Evidence: line 5 of the README names it, `ls patches/` lists no 1.3.0 patch, and the marker regex at line 32 of the script matches only the marker form.
- "The patch may not apply to a newer version without a rewrite": holds. Evidence: `git apply --check` of the 1.7.0 patch in an unpacked 1.8.0 tarball, taken with `npm pack` into `/tmp`, exits 1 with `error: patch failed: dist/env/node.js:739`; the other seven files apply, some with an offset.
- "the patched behaviour (the input-placement hooks, `Harness.hold()`/`release()`, the compaction output limit) may now be upstream": false. Evidence: in the 1.8.0 tarball, `grep -rln beforeInput package/dist` prints nothing, `grep hold package/dist/harness/harness.d.ts` prints nothing, and `package/dist/harness/compaction.js:97` still caps the summary at 0.8 × reserveTokens.
- "ULT-62 ... is in `To refine`": holds. Evidence: `task-context.mjs ULT-62` prints `status: To refine`.
- "No milestone fits this upgrade today.": holds. Evidence: no milestone file names this task, and ULT-69 and ULT-62, which share its subject, carry no milestone.
- Title: the title and the description agree, because both say the newest version; only the version facts in the description are out of date.

Paths checked: `package.json`, `patches/@earendil-works__pi-durable@1.7.0.patch`, `pnpm-workspace.yaml`, `docs/pi-upstream.md`, `scripts/pi-upstream.ts`, `extensions/pause/README.md`.

Context:
- Today: pi-durable 1.7.0 is pinned in `package.json` and installed in `/repo/src` and `/opt/ultimate`; its patch in `patches/` is registered and described in `docs/pi-upstream.md`, 27 markers in 22 files name 1.7.0, and `scripts/pi-upstream.ts` passes. The registry has 1.8.0, so the step from 1.7.0 to 1.8.0 is what remains.
- ULT-69 (Done) leaves this step to this task: the description says "This task then covers the step from 1.7.0 to 1.8.0", and ULT-69 is Done with all its criteria checked.
- ULT-62 (To refine) "leaves no work to this task" (its triage note, line 58).
- ULT-34.10 (Done) records that the ledger file of this task once carried the marker text and made the `pi-upstream` step fail; the check passes today, so a note must not write that text.
- related: ULT-69, the same subject, the Pi package versions in `package.json` and `patches/`, but a different outcome (all Pi packages at 1.7.0, done).
- related: ULT-62, the shared files `patches/`, `docs/pi-upstream.md` and `scripts/pi-upstream.ts`, but tracking versions instead of upgrading one.
- related: ULT-23, the shared folder `extensions/pause/` and its README line that names the 1.3.0 patch, but the outcome is pausing one model.
- Milestone: none; no milestone fits, because ULT-69 and ULT-62, the tasks with this owner folder and subject, carry no milestone either.

Suggestions:
- type: chore, because ULT-69, the same kind of dependency update, is type `chore` and this task has no type.

Questions for the user:
- Does this task now cover only the step from 1.7.0 to 1.8.0, or also the stale 1.3.0 patch name in `extensions/pause/README.md`, because the description lists that line but no record says whether it belongs here?
- Should the upgrade rewrite the `dist/env/node.js` hunk that no longer applies to 1.8.0, or drop the spawn helper with the patch, because the hunk fails and 1.8.0 offers no spawn option of its own?
- Is 1.8.0 the target version, or the newest version at the time the work starts, because the title and the description say the newest and the registry moves?

Not checked: whether the 1.8.0 API breaks the repository, because that needs a scratch copy with 1.8.0 installed and the patch rewritten, and no such copy was made; the marker file list was counted by version only, not checked file by file.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed as replaced by ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old". The user chose this in #275048 on 2026-12-17. ULT-148 upgrades the Pi packages to 1.9.0, the newest release published more than seven days ago, so this task does not run the step to then-newest 1.8.0. No code was changed for this task.
<!-- SECTION:FINAL_SUMMARY:END -->

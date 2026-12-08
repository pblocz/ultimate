---
id: ULT-68
title: Upgrade Pi Durable to the newest version
status: To refine
assignee: []
created_date: '2026-12-08T01:16:18Z'
updated_date: '2026-12-08T03:39:46Z'
labels: []
dependencies: []
ordinal: 81000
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

---
id: ULT-148
title: Upgrade Pi Durable to 1.9.0, a version more than seven days old
status: To refine
assignee: []
created_date: '2026-12-17T11:44:52Z'
updated_date: '2026-12-17T12:49:12Z'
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
<!-- SECTION:NOTES:END -->

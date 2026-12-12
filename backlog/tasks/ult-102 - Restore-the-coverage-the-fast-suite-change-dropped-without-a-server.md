---
id: ULT-102
title: Restore the coverage the fast-suite change dropped, without a server
status: To refine
assignee: []
created_date: '2026-12-12T17:56:29Z'
updated_date: '2026-12-12T17:56:56Z'
labels: []
dependencies: []
type: task
ordinal: 128000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The fast-suite work in ULT-101 dropped coverage while it removed server starts. I do not care so much about preserving the previous coverage or the previous test behavior. I want the tests made correctly, without opening a server.

Two checks left the landing gate when they moved to `test/e2e/`: `test/e2e/extension-styles.test.ts` and `extensions/onboarding/test/e2e/onboarding-restart.test.ts`. `pnpm test` excludes those folders and the lander runs only `pnpm test`.

Three assertions were removed because the new `test/extension-harness.ts` reports system state as a stub: the system-level extension diagnostics in `test/extension-enablement.test.ts`, the project skill present in the running system in `extensions/onboarding/test/onboarding.test.ts`, and the published tailnet origin in `extensions/tailscale/test/tailscale.test.ts`. The lineage fixture installs extensions by hand, so `host.conversations()` is not served there and one test reads `Metadata.title` instead. Three pairs of tests were merged into one, so one failure now names two behaviors: `automations-scripts`, `tailscale` and `onboarding-flow`.

The plan is in conversation #139463. Enable no end-to-end check and start no new full server.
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
Approved direction from the user in #139463: fix the tests in place, no end-to-end gate, no new full server start.

Planned steps, in order:
1. Give `test/extension-harness.ts` a real `system()` from `createSystem` in `server/system.ts`, with the same arguments as `server/main.ts`. Prove it once against a `fauxServer` for the same project.
2. Restore the three dropped assertions: enablement diagnostics at the system level, the project skill in the running system, and the tailnet origin.
3. Return the extension-styles subject to the fast suite: the class extraction as a direct test over a temporary folder, and the live discovery on the harness with `watchSources: true`. Drop the page load and the `state/web` manifest.
4. Replace the onboarding restart test with direct reader tests: the trust decision and its diagnostics, the first-run marker, and the user setting that turns the first run off.
5. Return the backup UI path on the harness listener from `web()`.
6. Split the merged `automations-scripts`, `tailscale` and `onboarding-flow` tests.
7. Move the lineage fixture onto `extensionHarness` so `host.conversations()` is served.
8. Delete the two e2e files, fix the harness comment about the watcher, and keep the lander check as `pnpm test --maxWorkers 4 --hookTimeout 15000` only.
<!-- SECTION:NOTES:END -->

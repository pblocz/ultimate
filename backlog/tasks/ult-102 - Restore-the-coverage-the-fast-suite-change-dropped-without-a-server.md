---
id: ULT-102
title: Restore the coverage the fast-suite change dropped, without a server
status: To implement
assignee: []
created_date: '2026-12-12T17:56:29Z'
updated_date: '2026-12-12T18:13:54Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every restored check fails when its behavior breaks. Break each one once, record the failing output, and restore the code.
- [ ] #2 The harness reports system info that matches a real server for the same project, including the project skill, the project decision, the extension diagnostics and the access origins. Record the comparison in the commit, and run `pnpm test --run test/extension-enablement.test.ts`.
- [ ] #3 The extension class build is checked in the fast suite for a folder renamed in while the host runs. Check: `pnpm test --run test/extension-styles.test.ts`.
- [ ] #4 The fast suite starts no more full servers than it does at the start of the branch. Record the count of boot call sites in `test/` and `extensions/*/test/` before and after.
- [ ] #5 The two e2e files are gone and their checks run under `pnpm test`. Check: the same run names the replacement tests.
- [ ] #6 Each split test names one behavior. Check: `pnpm test --run` on the three files.
- [ ] #7 The lineage suite loads extensions through the harness and asserts `host.conversations()`. Check: `pnpm test --run extensions/lineage/`.
- [ ] #8 The full fast suite passes. Check: `pnpm test --run --maxWorkers=4 --hookTimeout 15000`.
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

The fast-suite work in ULT-101 removed server starts and, with them, checks. Two files moved to `test/e2e/`, which `pnpm test` does not run. Three assertions disappeared because `test/extension-harness.ts` reports system state as an empty object. The lineage fixture stopped loading extensions, so `host.conversations()` is not served there. Three pairs of tests were merged, so one failure names two behaviors.

**Why:** "I do not care so much as to preserve the previous coverage and the previous test behavior, I just want to make the test correctly." Success: each check runs in the fast suite again, and each new test fails when the behavior it names is broken.

### Outcome

The fast suite checks the extension class build, the project trust readers, the system-level facts and the backup path again, with no full server start, and the two e2e files are gone.

### Approach

1. `test/extension-harness.ts` builds its system info with `createSystem` from `server/system.ts`, with the same arguments as `server/main.ts`, in place of the stub. The implementer proves it once against a real server for the same project and records the comparison in the commit; no permanent server test is added.
2. The extension class build moves to the harness with `watchSources: true`, which `test/extension-enablement.test.ts` and `test/extension-relink.test.ts` already use. The test asserts the generated `extension-sources.css` for a folder renamed in while the host runs.
3. The onboarding restart test is replaced by direct reader tests: the trust decision and its diagnostics, the first-run marker, and the user setting that turns the first run off.
4. The backup path is driven through the harness listener from `web()`, with the same facts the old UI test asserted.
5. The merged pairs in `automations-scripts`, `tailscale` and `onboarding-flow` split back into one behavior each.
6. The lineage fixture moves onto `extensionHarness`, so extensions load for real and `host.conversations()` is served.

### Scope

**Size:** one branch, test files and one test-support file.

**Non-goals:**
- No production file changes. If a test needs one, stop and ask.
- No end-to-end check in the lander, and no new full server start. The lander check stays `pnpm test --maxWorkers 4 --hookTimeout 15000`.
- Do not keep the process-restart scenario. It needs two starts, and the one-start limit allows one.
- Do not restore the page load or the web bundle manifest. The class build is the subject, and its assertion comes from the CSS file.

**Files:**
- `test/extension-harness.ts`: real system info.
- `test/extension-styles.test.ts`: new; `test/e2e/extension-styles.test.ts`: deleted.
- `extensions/onboarding/test/onboarding.test.ts`, `extensions/onboarding/test/trust.test.ts` (new); `extensions/onboarding/test/e2e/onboarding-restart.test.ts`: deleted.
- `test/extension-enablement.test.ts`: the system-level diagnostics assertion.
- `extensions/tailscale/test/tailscale.test.ts`: the published origin assertion and the split.
- `extensions/cloud/test/cloud-backup.test.ts`: the backup path.
- `extensions/automations/test/automations-scripts.test.ts`: the split.
- `extensions/onboarding/test/onboarding-flow.test.ts`: the split.
- `extensions/lineage/test/lineage-fixture.ts` and the files that import it.

**Related tasks:**
- ULT-101, Reduce slow tests and full server starts in the fast suite: landed, and this restores what it dropped.

### Decisions

1. Prefer correct tests over preserved coverage, and drop the process-restart scenario rather than keep it in an ungated e2e file. [user]
2. No end-to-end check in the lander or in the project settings. [user]

### Choices I made

- The trust readers get their own file, `extensions/onboarding/test/trust.test.ts`, because three readers with temporary files do not belong in the action test.
- The harness comparison is a one-off check in the commit, not a test, so the core test folder does not gain a full server.
- If the harness cannot serve one lineage case, that file keeps the hand-built host and the commit says which case and why.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-12 in #139463, approval card 1866.

Rejected: an end-to-end check in the lander, because it brings back the cost this work removes.
Rejected: keeping the process-restart scenario in an ungated e2e file, because two starts break the one-start limit and the user accepted the loss.
Rejected: restoring the page load and the web bundle manifest, because the class build is the subject.

Open for the branch: the reviewer's question about the bundle assertion. No fast test asserts that a page receives a built bundle after this change. The approved draft drops it on purpose; the branch records the loss in its report.

The refinement review was not independent: the `subagent` tool was not available in #139463, so the coordinator read the draft with the refinement-review instructions itself.
<!-- SECTION:NOTES:END -->

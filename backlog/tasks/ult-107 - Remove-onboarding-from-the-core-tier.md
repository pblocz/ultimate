---
id: ULT-107
title: Remove onboarding from the core tier
status: Done
assignee: []
created_date: '2026-12-13T12:22:59Z'
updated_date: '2026-12-14T22:41:17Z'
labels: []
milestone: m-7
dependencies:
  - ULT-95.10
parent_task_id: ULT-95
type: feature
ordinal: 133000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Take `onboarding` out of the core tier, so a machine can run without it. ULT-95.10 moves the extension list, the switches, the project trust decision and the project-setup data into the `extensions` extension, so this task covers what stays: Get ready, its `status` and `firstRunDone` actions, and the `"onboarding": false` setting in user settings. Read the task after ULT-95.10 lands and record what is left before the tier change.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `onboarding` is not a core extension and is enabled by default. Check: one fast test in `extensions/onboarding/` over the host's extension discovery of this checkout with no settings: the `onboarding` entry has no `core` flag and is enabled.
- [x] #2 User settings can turn the extension off. Check: one fast test in `extensions/onboarding/` over the host's extension discovery with `extensions.disable: ["onboarding"]` in `~/.ultimate/settings.json`: the `onboarding` entry is disabled.
- [x] #3 A host with `onboarding` turned off runs without it. Check: one fast test in `extensions/onboarding/` over the extension manager without a full server, with `extensions.disable: ["onboarding"]` in `~/.ultimate/settings.json`: the extension is disabled, no extension reports a server error, `extensionDiagnostics` holds no notice, the extension registers no `status` or `firstRunDone` action, and no web facet is loaded from `extensions/onboarding/`.
- [x] #4 A fresh machine keeps the first run while the extension is on. Check: the existing fast test in `extensions/onboarding/` passes unchanged before and after the change: `status` reports `{ firstRun: true, off: false }`, and `firstRunDone` writes the marker and stops the first run.
- [x] #5 `"onboarding": false` still skips the automatic first run with no marker. Check: the existing fast test in `extensions/onboarding/` passes unchanged before and after the change: `status` reports `{ firstRun: false, off: true }`, and without the setting it reports `{ firstRun: true, off: false }`.
- [x] #6 `docs/extensions/core-tier.md` and `docs/settings.md` state the new boundary with no stale claim. Check: read both pages: the core list and the layer list omit `onboarding`, and `core-tier.md` explains why (it supplies the first-run UI and no extension relies on it, while the extension controls stay in core-tier `extensions`); `settings.md` names another core-tier example and describes the switch and the setting.
- [x] #7 `extensions/onboarding/README.md` describes the extension's state and controls. Check: read the README: it says the extension is a built-in, on by default; the Extensions switch or `extensions.disable` turns it off, with no Get ready dialog, no ⌘K **Get ready…** command and no `status` or `firstRunDone` action; `"onboarding": false` skips only the automatic dialog and keeps ⌘K **Get ready…**.
- [x] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

`onboarding` is a core-tier extension, so the host ignores `extensions.disable` for it and the Extensions section of the Settings page shows its switch locked on. After ULT-95.7 and ULT-95.10 landed, the extension holds only the first run: Get ready, the `status` and `firstRunDone` actions, the `onboarding.choice` record renderer and the `"onboarding": false` setting. No extension imports it, and it provides no service.

**Why:** a machine must run without the first-run dialog. Today a user who wants that must set `"onboarding": false` in user settings, because the switch cannot turn the extension off.

### Outcome

`onboarding` is a built-in optional extension, on by default, and a user can turn it off from the Extensions section or with `extensions.disable`.

### Approach

Remove the core tier declaration from `extensions/onboarding/api.ts`. Nothing else changes in the extension: the host already keeps a built-in extension on by default, and when an extension is off it drops its server facet, its actions and its web facet through the existing enablement path. The settings layering stays as for any optional extension: user settings, then a trusted project's settings.

With the extension on, the first run works as today. With `"onboarding": false` in `~/.ultimate/settings.json`, the automatic dialog stays hidden and ⌘K **Get ready…** stays available. With the extension off, the machine has no Get ready dialog, no ⌘K **Get ready…** command and no `status` or `firstRunDone` action.

The documents that name `onboarding` as core change: `docs/extensions/core-tier.md` removes it from the core and layer lists and states why it is not core; `docs/settings.md` changes its example of a core-tier name and describes the switch next to the setting; `extensions/onboarding/README.md` describes the extension as a built-in, on by default, with both controls.

### Scope

**Repository:** `/repo/src`.

**Size:** small change, one extension and two documents.

**Non-goals:**

- Do not change Get ready, its two steps or Continue.
- Do not change the `status` or `firstRunDone` action, the `onboarding.choice` renderer, or who may call `firstRunDone`.
- Do not remove the `"onboarding": false` setting, and do not change its effect.
- Do not change the Extensions section, its switch or the project decision.
- Do not add another renderer for `onboarding.choice` when the extension is off: stored entries render as stored, as they do for any disabled extension.
- Do not change `AGENTS.md`, `README.md`, `extensions/extensions/README.md` or the test fixtures that write `onboarding.json`.

**Files:**

- `extensions/onboarding/`: `api.ts`, `README.md` and its tests.
- `docs/extensions/core-tier.md`
- `docs/settings.md`

### Decisions

1. Keep the `"onboarding": false` setting. The switch turns the whole extension off; the setting hides only the automatic dialog and keeps ⌘K **Get ready…**. [user]

### Choices I made

- The extension stays on by default: a fresh machine still needs the first run to get a provider and a model, and the setting that skips it stays.
- The new tests live with `extensions/onboarding/`: the change is in that extension.
- The test of a host without onboarding uses the extension manager without a full server: the onboarding suite already has its one full server start.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Captured from conversation #180287, in the requester's words. No acceptance criteria yet.

Facts the idea does not settle, for the refinement conversation:

- This fork has no `manager` extension. `extensions/` in `/repo/src` has none. Upstream `HazAT/ultimate` has `extensions/manager`, the Extensions section of Settings, and its README says it is core tier "because it is the only way to turn an extension back on, and it holds the project decision".
- `onboarding` in this fork provides: the first run (Get ready: provider login and default model), the project setup decision, the extension switches, the Extensions panel, the `"onboarding": false` setting, and the actions `status`, `firstRunDone`, `decide`, `setExtension`, `adoptProjectSetup`, `extensions` and `details`.
- ULT-95.10 builds one Settings page whose first version has a Models & logins, an Agents & model families and an Extensions section, and it takes over the Extensions panel that `onboarding` owns today.

Placement, answered by the user: a subtask of ULT-95 "v2 refactor" in milestone m-7 "v2 refactor". The task needs ULT-95.10 "Consolidate configuration into one Settings page" first.

Target, answered by the user: not settled. Refinement decides whether the information moves into the Settings page that ULT-95.10 builds, or into a new `manager` extension as upstream has. The note above lists what `onboarding` provides today, so refinement can place each part.

Correction, #180959, on approval of ULT-95.10: the move belongs to ULT-95.10, which creates the `extensions` extension (the user's name for upstream's `manager`) and takes the extension list, the switches, the project trust decision and the project-setup data out of `onboarding`. This task keeps only the part that takes `onboarding` out of the core tier. The dependency on ULT-95.10 stays, because what remains of `onboarding` must be known before the tier change.

Refinement in progress, #229278.

Decision 1 (user): keep the `"onboarding": false` setting in user settings. The extension switch and `extensions.disable` turn the whole first-run extension off, while the setting hides only the automatic Get ready dialog and keeps ⌘K **Get ready…** available. Rejected: removing the setting in favor of the extension switch only.

Scope fact (agent, from the code): after ULT-95.7 and ULT-95.10, `extensions/onboarding/` holds only the first run: `pages.tsx` (Get ready), `web.tsx` (`onboarding.choice` renderer, `Get ready…` command, overlay), `refs.ts`, `server.ts` (`status`, `firstRunDone`, `userActions`), and `api.ts` with one line, `export const tier = 'core'`. No extension imports it, it provides no service, and it has no dependents in the ledger. ULT-95.10 is Done.

Refinement in progress, #229278.

Refinement review of the draft (subagent #230062). Each finding and its result:

- Evidence gap 1, the Extensions switch could stay locked: no change. The locked switch comes from the one `core` flag that criterion 1 removes. The existing tests in `extensions/extensions/` cover a locked core row and a switchable optional row, and the switch action is existing behavior.
- Evidence gap 2, a disabled host could still load Get ready or record a load error: fixed in criterion 3. It now requires no server error, no extension diagnostic, and no web facet loaded from `extensions/onboarding/`. Removed the separate catalogue assertion: `extensionDiagnostics` already includes a missing provider.
- Evidence gap 3, the first run with the extension on: no change. The change touches no overlay or command code (`pages.tsx`, `web.tsx`). The existing tests in `extensions/onboarding/test/` stay as the regression check of `status` and `firstRunDone`.
- Evidence gap 4, `"onboarding": false` and Cmd+K Get ready: no change. The overlay reads `status.firstRun` and the facet registers the command; neither file changes, and the existing tests assert the status value and the command.
- Documentation gap 1, `AGENTS.md` and `README.md`: no change to scope. Both statements stay true: they describe the default first start and the effect of `"onboarding": false` while the extension is on, and neither claims the extension is always enabled.
- Documentation gap 2, the reason for the tier boundary: fixed in the document criteria. `docs/extensions/core-tier.md` must explain why `onboarding` is not core, and `extensions/onboarding/README.md` must say it is on by default.
- Gap 1, a trusted project overriding a user-level disable: answered by `docs/settings.md` and `server/discovery.ts`. Added a line in the Approach: the settings layering stays as for any optional extension.
- Gap 2, old `onboarding.choice` entries with the extension off: answered by `docs/extensions/renderers.md`. Added a non-goal: the stored entries render as stored, as with any disabled extension.
- Gap 3, the repository of the implementation branch: fixed. The draft names `/repo/src`.
- Too much 1, repeated assertions in criterion 3: fixed, see evidence gap 2.
- Too much 2, exact source edit, test helpers and test file placement: fixed. The Approach names the core tier declaration only, the criteria name the boundary (extension discovery, the extension manager without a full server), and the Files list names the folder and the documents.

Approved by the user on 2026-12-14 in #229278.

Rejected: removing the `"onboarding": false` setting in favor of the extension switch only, because the user chose to keep the setting for a machine that skips the automatic dialog and keeps Cmd+K Get ready.

Refinement review report (independent review, #230062):

- The checks pass while the Extensions switch could stay locked. Result: no change. The locked switch comes from the one `core` flag that criterion 1 removes; existing tests in `extensions/extensions/` cover a locked core row and a switchable optional row.
- Criterion 3 does not show that the browser loads no Get ready, and a load error could pass. Result: fixed in criterion 3, which now requires no server error from any extension and no web facet loaded from `extensions/onboarding/`.
- The existing first-run tests call the actions directly and do not show the overlay opening. Result: no change. The change touches no overlay or command code; criteria 4 and 5 keep the existing tests as the regression check.
- Criteria 4 and 5 do not show that the automatic dialog stays closed or that Cmd+K Get ready still opens it. Result: no change. The overlay reads `status.firstRun`, and the facet registers the command; both files stay unchanged, and existing tests assert the status value and the command.
- `AGENTS.md` and `README.md` do not name the condition that the extension is on. Result: no change to scope. Both statements describe the default first start and the effect of `"onboarding": false` while the extension is on; neither claims the extension is always enabled.
- `core-tier.md` would lose the old classification without the reason for the new boundary. Result: fixed in criterion 6, which requires `core-tier.md` to explain why `onboarding` is not core; criterion 7 requires the README to say it is on by default.
- A trusted project override of a user-level disable is open. Result: answered by `docs/settings.md` and `server/discovery.ts`; the Approach states that the settings layering stays as for any optional extension.
- Stored `onboarding.choice` entries when the extension is off are open. Result: answered by `docs/extensions/renderers.md`; a non-goal states that they render as stored, with no replacement renderer.
- The repository of the implementation branch is not named. Result: fixed; the draft names `/repo/src`.
- Criterion 3 repeats the core flag and the catalogue missing check. Result: fixed; criterion 1 covers the tier, and `extensionDiagnostics` already includes a missing provider.
- The Approach, Choices and checks name the exact edit, test helpers and test file placement. Result: fixed; the Approach names the core tier declaration, the criteria name the boundary, and the Files list names the folder and the documents.

Implementation, commit b85e2d152 on ultimate/2d418b-230633 (base fe4444d55).

Change: deleted `extensions/onboarding/api.ts` (it held only `export const tier = 'core'` and its doc comment), updated `docs/extensions/core-tier.md`, `docs/settings.md` and `extensions/onboarding/README.md`, and added `extensions/onboarding/test/enablement.test.ts`.

Drift: `api.ts` is deleted instead of edited. After the tier line is gone the file holds only a comment, and lint `unicorn(no-empty-file)` rejects it. The extension's summary in the Extensions section now comes from `refs.ts` ("Onboarding in the browser: the first run."). No behavior outside the criteria changes.

Evidence by criterion (commit message holds the commands):

1. `ships as a built-in, on by default, outside the core tier` (`extensions/onboarding/test/enablement.test.ts`, `discoverExtensions(resolve('.'), ...)` with no settings): asserts `{ source: 'builtin', enabled: true }` and `core` undefined. At fe4444d55 it failed: "expected true to be undefined" on `entry.core`. At b85e2d152 it passes.
2. `turns off from extensions.disable in the user settings` (`enablement.test.ts`, user settings `{"extensions":{"disable":["onboarding"]}}`): asserts `enabled: false` and `core` undefined. At fe4444d55 it failed: received `enabled: true`. At b85e2d152 it passes.
3. `loads no onboarding action or web facet on a host with it off` (`enablement.test.ts`, `extensionHarness` with `extensions.disable: ['onboarding']` in user settings, and `web`/`update` off in the project's fixture settings): asserts the `onboarding` entry is disabled, every extension has no `server.error`, `system().extensionDiagnostics` is `[]`, `extensions.action('onboarding', 'status')` and `('firstRunDone')` are undefined, and no web facet path contains `/extensions/onboarding/`. At fe4444d55 it failed: received `enabled: true`. At b85e2d152 it passes.
4. Existing `extensions/onboarding/test/onboarding.test.ts` unchanged, tests `takes the first run from the settings and the marker` and `writes the marker where a fresh reader finds it`: 5 tests passed at fe4444d55 (`pnpm test --run extensions/onboarding/test/onboarding.test.ts`) and 5 passed at b85e2d152. The assertions cover `{ firstRun: true, off: false }`, `firstRunDone`, the marker `{ firstRunDone: true }`, and `status` then `firstRun: false`.
5. Same unchanged file, test `"onboarding": false in the user settings skips the first run with no marker`: passed at fe4444d55 and at b85e2d152; it asserts `{ firstRun: false, off: true }` with the setting and `{ firstRun: true, off: false }` after removing it.
6. Docs read at b85e2d152: `docs/extensions/core-tier.md` removes `onboarding` from "Today's core tier" and from layer 7 (now sidebar alone), and says: "`onboarding` is optional and on by default: it supplies the first-run UI (Get ready) and no extension relies on it, so a machine can run without it. The extension controls stay in core-tier `extensions`, which turns it back on from the Extensions section or with `extensions.enable`." `docs/settings.md` replaces the core-tier example with `subagents`, `messages`, `conversations` and states the switch (`extensions.disable: ["onboarding"]` or the Extensions switch) and `"onboarding": false`, including that the setting skips only the automatic dialog and keeps ⌘K **Get ready…**.
7. `extensions/onboarding/README.md` read at b85e2d152: first paragraph says "a built-in, on by default"; "Turning it off" says the Extensions switch or `extensions.disable: ["onboarding"]` turns it off with no Get ready dialog, no ⌘K **Get ready…** command and no `status` or `firstRunDone` action; `"onboarding": false` skips only the automatic dialog while ⌘K **Get ready…** still works on demand.
8. Pending code review.

Checks: `pnpm test --run extensions/onboarding/` passed (4 files, 12 tests); `pnpm exec vp lint extensions/onboarding` 0 errors; `pnpm exec vp check --no-fmt extensions/onboarding` passed; `pnpm deps` 59 extensions, 125 edges, no cycles. Mutation: not run, the source diff only deletes `extensions/onboarding/api.ts` and adds no source line (the changed-line range command prints no range).

Criterion 3 evidence revised in 04890023f: the host test uses `expect.soft` for all six assertions. With `extensions/onboarding/api.ts` restored from fe4444d55, `pnpm test --run extensions/onboarding/test/enablement.test.ts` failed 3 tests and the host test reported every failed check: the entry is enabled, `extensionDiagnostics` holds "onboarding is core and stays enabled; extensions.disable ignores it", `status` and `firstRunDone` are registered functions, and the web facet path contains `/extensions/onboarding/`. At 04890023f the same file passes 3 tests. At the submitted tip 5e445552b: `pnpm test --run extensions/onboarding/` 4 files, 12 tests passed; `pnpm exec vp check --no-fmt extensions/onboarding` passed; `pnpm deps` 59 extensions, 125 edges, no cycles.

Criterion 8 evidence: Review, #231013, range fe4444d55..b85e2d152: NEEDS CHANGES
- [P2] Criterion 3 base run stopped at the first assertion, extensions/onboarding/test/enablement.test.ts:69: fixed in 04890023f
- [P3] README wording implied a trusted project cannot disable the extension, extensions/onboarding/README.md:41: fixed in 5e445552b
Decisions: none

Review follow-up, #231013, range b85e2d152..04890023f: APPROVED
- [P2] fixed in 04890023f
- [P3] partly fixed: the clause "so a project cannot skip the first run" was still misleading: fixed in 5e445552b

Review follow-up, #231013, range 04890023f..5e445552b: APPROVED
- [P3] fixed in 5e445552b
Whole reviewed range: fe4444d55..5e445552b. No P0 to P2 finding remains.

Landing failure and scope change: the first submit of 5e445552b failed `pnpm check` formatting in `docs/testing.md` and `test/contract-text.test.ts`, two files ULT-130 landed on main and ULT-107 did not change. `pnpm check` runs on the merged tree, so it blocked the landing.
user decision: fix the formatting of `docs/testing.md` and `test/contract-text.test.ts` in ULT-107 (question card 1a). Commit a16ba4079 applies `vp check --fix` to those two files only, with no content change. This adds two files outside the task's Files list, with the user's approval.

Review follow-up, #231013, range 5e445552b..a16ba4079: APPROVED
- No findings. The range only formats the two files above.
Whole reviewed range: fe4444d55..a16ba4079, approved at a16ba4079.

Checks at a16ba4079: `pnpm check` passed (vp check, deps, pi-upstream); `pnpm test --run test/contract-text.test.ts` 4 tests passed. Earlier at 5e445552b: `pnpm test --run extensions/onboarding/` 4 files, 12 tests passed.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-14T22:21:44Z

---

Landing audit #231223 checked 5e44555: passed.
- Criterion 1: met. The new test `ships as a built-in, on by default, outside the core tier` in `extensions/onboarding/test/enablement.test.ts` calls `discoverExtensions` with no settings and asserts `source: 'builtin'`, `enabled: true` and `core` undefined. Commit b85e2d152 and the commit message of 04890023f report `pnpm test --run extensions/onboarding/test/enablement.test.ts` passed with 3 tests at the change.
- Criterion 2: met. The new test `turns off from extensions.disable in the user settings` writes `{"extensions":{"disable":["onboarding"]}}` to `~/.ultimate/settings.json` and asserts `enabled: false` and `core` undefined. Commit b85e2d152 reports the file passed with 3 tests after the change.
- Criterion 3: met. The new test `loads no onboarding action or web facet on a host with it off` uses `extensionHarness`; the task notes at 04890023f show the host test reported all four failed checks when `extensions/onboarding/api.ts` was restored, and 3 tests passed at the tip. The disabled entry, empty `extensionDiagnostics`, absent `status` and `firstRunDone` actions and no `/extensions/onboarding/` facet are all checked.
- Criterion 4: met. `extensions/onboarding/test/onboarding.test.ts` is unchanged in `git diff ulti-agent-main...5e445552b`, and commit b85e2d152 reports 5 tests passed at base fe4444d55 and 5 passed after the change. The file asserts `{ firstRun: true, off: false }`, `firstRunDone`, and the marker written.
- Criterion 5: met. The unchanged test `"onboarding": false in the user settings skips the first run with no marker` asserts `{ firstRun: false, off: true }` with the setting and `{ firstRun: true, off: false }` after removing it. Commit b85e2d152 reports the file passed at the base and after the change.
- Criterion 6: met. The diff of `docs/extensions/core-tier.md` removes `onboarding` from the core list and the layer list and adds the paragraph that gives the reason (it supplies the first-run UI, no extension relies on it, the controls stay in core-tier `extensions`). The diff of `docs/settings.md` names `subagents`, `messages` and `conversations` as core-tier examples and describes the switch, `extensions.disable` and the `"onboarding": false` setting. A search for `onboarding` in both files shows no stale core tier claim.
- Criterion 7: met. The diff of `extensions/onboarding/README.md` says the extension is a built-in, on by default; the Extensions switch or `extensions.disable: ["onboarding"]` turns it off with no Get ready dialog, no ⌘K **Get ready…** command and no `status` or `firstRunDone` action; `"onboarding": false` skips only the automatic dialog and keeps ⌘K **Get ready…**.
- Criterion 8: met. The Review sections in the task notes start at `Review, #231013, range fe4444d55..b85e2d152` and end with `Review follow-up, #231013, range 04890023f..5e445552b`, which covers the submitted tip. The one P2 finding is `fixed in 04890023f`, a commit in the range. The P3 findings need no result and are also resolved.

---

author: landing-audit
created: 2026-12-14T22:28:31Z

---

Landing audit #231223 checked a16ba40: passed.
- Criterion 1: met. Audit #231223 checked commit 5e44555 and found this criterion met. The new commit a16ba4079 changes only `docs/testing.md` and `test/contract-text.test.ts`, which this criterion does not rest on.
- Criterion 2: met. Audit #231223 checked commit 5e44555 and found this criterion met. The new commit a16ba4079 changes only `docs/testing.md` and `test/contract-text.test.ts`, which this criterion does not rest on.
- Criterion 3: met. Audit #231223 checked commit 5e44555 and found this criterion met. The new commit a16ba4079 changes only `docs/testing.md` and `test/contract-text.test.ts`, which this criterion does not rest on.
- Criterion 4: met. Audit #231223 checked commit 5e44555 and found this criterion met. The new commit a16ba4079 changes only `docs/testing.md` and `test/contract-text.test.ts`, which this criterion does not rest on.
- Criterion 5: met. Audit #231223 checked commit 5e44555 and found this criterion met. The new commit a16ba4079 changes only `docs/testing.md` and `test/contract-text.test.ts`, which this criterion does not rest on.
- Criterion 6: met. Audit #231223 checked commit 5e44555 and found this criterion met. The new commit a16ba4079 changes only `docs/testing.md` and `test/contract-text.test.ts`, which this criterion does not rest on.
- Criterion 7: met. Audit #231223 checked commit 5e44555 and found this criterion met. The new commit a16ba4079 changes only `docs/testing.md` and `test/contract-text.test.ts`, which this criterion does not rest on.
- Criterion 8: met. The Review sections in the task notes now end with `Review follow-up, #231013, range 5e445552b..a16ba4079: APPROVED` with no findings, and state `Whole reviewed range: fe4444d55..a16ba4079, approved at a16ba4079`, which covers the submitted tip. The one P2 finding was `fixed in 04890023f`, a commit in the range.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 4994f8b015cc179f10dca60c69e919afdc7b5a8c on ulti-agent-main (#24069), 5 commits.

The branch removes the core tier declaration of `onboarding`, so the extension is a built-in optional extension, on by default and switchable from user settings. Fast tests in `extensions/onboarding/` cover discovery without settings, discovery with `extensions.disable: ["onboarding"]`, and a host without the extension; the existing first-run and `"onboarding": false` tests pass unchanged. The two documents and the README state the new boundary. The last commit formats `docs/testing.md` and `test/contract-text.test.ts` with the user's approval, which adds two files outside the task's Files list. The recorded review covers the submitted tip. The lander runs the full checks and tests after this audit.
<!-- SECTION:FINAL_SUMMARY:END -->

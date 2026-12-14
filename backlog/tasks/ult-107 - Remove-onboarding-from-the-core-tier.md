---
id: ULT-107
title: Remove onboarding from the core tier
status: To refine
assignee: []
created_date: '2026-12-13T12:22:59Z'
updated_date: '2026-12-14T22:02:09Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->

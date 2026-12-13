---
id: ULT-107
title: Remove onboarding from the core tier
status: To refine
assignee: []
created_date: '2026-12-13T12:22:59Z'
updated_date: '2026-12-13T14:09:21Z'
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
<!-- SECTION:NOTES:END -->

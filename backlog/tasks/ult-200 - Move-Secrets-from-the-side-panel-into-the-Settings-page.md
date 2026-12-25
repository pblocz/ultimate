---
id: ULT-200
title: Move Secrets from the side panel into the Settings page
status: To refine
assignee: []
created_date: '2026-12-25T18:49:44Z'
updated_date: '2026-12-25T19:28:09Z'
labels:
  - ui
  - settings
  - secrets
milestone: m-7
dependencies: []
priority: medium
type: feature
ordinal: 243000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Secrets panel is hard to reach: it is a tabless right-panel panel that only shows on the Agent surface, so the Secrets… command, the setup status-line fix and the MCP Add button do nothing when another surface is shown. Upstream moved Secrets out of the right panel into the Settings page as a section, opened by openSettings('secrets'). Do the same here: Secrets becomes a Settings section with a one-line summary and the existing list and editors, and the Secrets… command and secrets:open events open Settings at that section.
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
Refinement in progress, #373527.

Decision (user): update all wording that names the Secrets panel. Docs, READMEs, code comments, prompt sections, notices and error messages say the Secrets section of the Settings page instead, with the route ⌘K → Secrets…. This adds `extensions/prompt`, `extensions/mcp`, `extensions/cloud`, `lib/cloud.ts`, `scripts/restore.ts` and `extensions/secrets/server.ts` to the change, with their docs and tests.

Refinement in progress, #373527.

Independent refinement review of Draft 1 returned findings.

Settled as minor draft fixes (agent fixes, not user decisions):
- Criteria 9 and 10 fix one exact phrase: `Secrets section of the Settings page (⌘K → Secrets…)`. Criterion 10 checks the four message files with one fixed-string search.
- Criterion 11 adds the section-list check (each list names Secrets) and checks case-insensitively for any `Secrets panel` wording, the removed `panel it opens` line and the `panel` comments in `extensions/secrets`.
- Criteria 7 and 8 merge into one check of the controls the move touches (Add a secret button, Add/Replace, Delete, save and delete actions, inline errors); the detailed value-editor replay stays in the existing e2e checks.
- Criterion 3 asserts only the changed body parts: no second Secrets heading, the top note and Add a secret button, one row per listed secret, and the empty message.
- Criterion 2 adds the all-set case: `N set · 0 missing`.
- The Files list corrects `README.md` (settings section list and the right-panel sentence that says Secrets open from ⌘K) and `AGENTS.md` (the settings section list only). The non-goal for other Settings sections excepts the Extensions section's secret links.
- The existing `extensions/secrets/test/e2e/secrets-add.test.ts` is kept passing and run as an extra check, not as a criterion.
- `docs/extensions/core-tier.md`: `secrets` goes in the layer with `models` (it depends on layer 1 `settings`; no layer-2 extension imports it), recorded in criterion 11.

Open user decision: the Extensions section's Secrets line (keep as today, align wording, or remove).
<!-- SECTION:NOTES:END -->

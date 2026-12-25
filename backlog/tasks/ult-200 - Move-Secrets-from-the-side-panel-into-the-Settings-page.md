---
id: ULT-200
title: Move Secrets from the side panel into the Settings page
status: To refine
assignee: []
created_date: '2026-12-25T18:49:44Z'
updated_date: '2026-12-25T19:20:07Z'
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
<!-- SECTION:NOTES:END -->

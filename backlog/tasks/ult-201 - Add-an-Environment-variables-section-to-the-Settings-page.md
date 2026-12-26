---
id: ULT-201
title: Add an Environment variables section to the Settings page
status: To refine
assignee: []
created_date: '2026-12-26T09:52:38Z'
labels:
  - ui
  - settings
  - env
  - tools
milestone: m-4
dependencies: []
priority: medium
type: feature
ordinal: 244000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
ULT-191 added the user env file (`~/.ultimate/env`) and a trusted project env file (`<project>/.ultimate/env`), loaded live into tool commands, but the Settings UI stayed out of its scope and the only way to edit values is to edit the files by hand. The user wants a Settings section for environment variables similar to the Secrets section that ULT-200 moved into the Settings page. Refinement decides what the section shows and edits, and how it handles the user and project layers and Secrets references.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

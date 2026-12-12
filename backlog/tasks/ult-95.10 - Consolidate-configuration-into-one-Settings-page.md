---
id: ULT-95.10
title: Consolidate configuration into one Settings page
status: To refine
assignee: []
created_date: '2026-12-12T02:30:34Z'
labels: []
milestone: m-1
dependencies: []
parent_task_id: ULT-95
type: feature
ordinal: 122000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Move configuration out of separate right-panel tabs and dialogs into one full-screen Settings page with collapsible sections. Each owning extension supplies its own section, and the page imports no extension. Existing commands open the page at their section. Remove the panels that the sections replace. Our UI is React, so this is a port of upstream's design, not its files.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

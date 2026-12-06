---
id: ULT-29
title: Pull and push from the Git chip, with an agent on conflict
status: To refine
assignee: []
created_date: '2026-12-06T12:42:13Z'
updated_date: '2026-12-06T16:29:34Z'
labels:
  - ui
  - git
milestone: m-3
dependencies:
  - ULT-28
priority: medium
ordinal: 29000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "A follow up task can handle the pull and push, with an agent starting on conflict". After the chip shows divergence, the chip can pull and push the checkout it shows. When a pull meets a conflict, an agent starts on that conflict instead of leaving the checkout half-merged. Needs ULT-28's reading of the divergence and its repository resolution first.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

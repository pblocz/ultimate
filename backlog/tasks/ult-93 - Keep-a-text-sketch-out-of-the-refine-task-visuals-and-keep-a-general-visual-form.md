---
id: ULT-93
title: >-
  Keep a text sketch out of the refine-task visuals and keep a general visual
  form
status: To refine
assignee: []
created_date: '2026-12-11T20:01:38Z'
labels:
  - backlog
  - skills
milestone: m-0
dependencies: []
type: docs
ordinal: 108000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Refinement conversations now send box-drawing text blocks where the user expects a rendered picture. In branch #120807 for ULT-91 the agent read `extensions/backlog/skills/refine-task/references/visuals.md` at 18:28 and then sent a `text` sketch of the phone layout at 18:29 and another at 18:41. The file, added by ULT-83, lists a text sketch as the form for "a small layout", so a refinement agent that shows a layout picks it.

The user's words: "why the agents are sending me during refinement just text drawings". They want a layout shown as a rendered mock.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

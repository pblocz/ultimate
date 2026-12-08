---
id: ULT-67
title: Check task relationships and milestone during refinement
status: To refine
assignee: []
created_date: '2026-12-08T00:58:07Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 80000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words from #48531: "you read dependencies, but actually you don't know if there is another card that might be dependent or overlapping". The user wants refinement to cover "this depends on something, something depends on me, and relate it to me, plus the milestone."

The user asked to add the check to Step 1 of `extensions/backlog/skills/refine-task/SKILL.md`, record applicable related cards and why they matter in the ready-task template, and record approved dependency and milestone changes after the final approval in Step 8. Ask separately before an edit to another card. Keep the check in refinement. ULT-56 covers automatic discovery before refinement.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

---
id: ULT-173
title: Limit the refine-task review skip to a task that changes no code and no test
status: To refine
assignee: []
created_date: '2026-12-19T13:17:38Z'
updated_date: '2026-12-19T13:22:58Z'
labels: []
milestone: m-0
dependencies: []
type: enhancement
ordinal: 208000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Two refinement branches on 2026-12-19, #316822 (ULT-171) and #313796 (ULT-79), skipped the independent `refinement-review` subagent under Step 6 of `extensions/backlog/skills/refine-task/SKILL.md`: "Skip the independent review for a small change: one module, and the behavior is clear from the discussion." The user asked for the review on both approval cards. Each review then found gaps in the checks (ULT-171: criteria 1 to 4 could not run the tool from the fixture; ULT-79: criterion 2 did not prove the closed default, and the planned placement breaks `pinned.test.ts`).

Origin: ULT-83 (#96219, 2026-12-10) took the skip from the obra/superpowers `brainstorming` skill. The agent wrote the "one module" definition; the user did not give it. The user's intent was a really simple task, such as a change to documentation only, that does not need the full process.

User decision (message 3130, #318796): skip the independent review only when the task changes no code and no test. Every task that changes code or tests runs the review.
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
Refinement in progress, #318796. The user confirmed (message 3141) that this refinement runs in #318796 instead of a separate refinement conversation; every other step stays. Decision [user, message 3130]: skip the independent review only when the task changes no code and no test. Every task that changes code or a test runs the review. Origin of the current sentence: commit 21eb7425a (ULT-83, #96219), moved unchanged by 91fe2d44f (ULT-109).
<!-- SECTION:NOTES:END -->

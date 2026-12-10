---
id: ULT-83
title: >-
  Restructure the refine-task skill: scope first, ask only what changes the
  build
status: To refine
assignee: []
created_date: '2026-12-10T20:01:13Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 98000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, from the review of the refinement sessions in #96219:

"They do seem very thorough, but also takes ages and are very heavy and sometimes it feels very narrow very fast. I feel that we need a better approach."

"The process we based in https://github.com/obra/superpowers/tree/main/skills/brainstorming but clearly it is going too indepth too fast."

"Edge cases grow until the design is too complex. This is also something that should be avoided and captured." The principle, from #46709: "edge cases should not make normal working more hard".

On visuals: "the main issue here for me is that I need to request it, instead of something that the agent provides, which consumes effort." Reference: https://x.com/karpathy/status/2105819303471976479

On "Never decide anything yourself": "it is about WHEN a question is raised who answers it, not if a question is raised at all" (the user, not the parent of the branch).

On one question at a time: "it is much better to drip feed the questions one by one. It still should go from scope to details and only ask as needed."

Data from the review of 25 refinement sessions (6 to 10 December): 505 question cards, median 20 per session, maximum 49; 57% answered with the recommended option and no note; 86 cards for non-goals, files and criteria, almost all "Yes"; finished tasks with 430 to 3,000 words of plan and 10 to 44 criteria.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

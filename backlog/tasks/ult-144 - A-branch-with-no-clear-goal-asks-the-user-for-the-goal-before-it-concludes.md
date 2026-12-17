---
id: ULT-144
title: A branch with no clear goal asks the user for the goal before it concludes
status: To refine
assignee: []
created_date: '2026-12-17T00:46:57Z'
updated_date: '2026-12-17T00:47:09Z'
labels: []
milestone: m-6
dependencies: []
type: docs
ordinal: 177000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "coordinators and branches have both the workspace submit and the conclude tools, but it seems they just are just are very eager to conclude a conversation. So for example, I have started branches and told it read this task. and they just read the task and then conclude with some output. I think there is a need for a like third way of working that is if there is no clear goal, I I start some time branches that say yeah check this. So I can then after it had read the conversation I can give it a goal or something to do."

"Basically if you check the documentation branches are for long interactive pieces of work. So I think there is probably one thing to do that is if the goal of a branch is not clear, the branch should probably clarify with the user what the goal was."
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
Investigation of #264792 (before refinement):

Counts over the 209 coordinator branches in this project:
- 95 ended with the `conclude` tool, 94 made a `workspace submit`, and 135 asked the user at least one question with `ask_user`.
- 17 called `conclude` with no `ask_user` question and no submit.
- 8 got a user message after `conclude` (the branch resumed).
- In 2 of these 8 the user said the branch ended too early: #48531 ("Why the fuck did you conclude this branch?") and #22679 ("Okay, uh reread the the task and let's start implementation here.").
- Of the 126 branches whose first prompt came from the user directly, 3 concluded with no question: #24344, #37347 ("Check something...") and #57410 ("find out what changes are in Pi...").

What the guidance says now:
- `extensions/lineage/skills/branch-work/SKILL.md`, "Start and brief": "If the scope of the user's ask is not clear, clarify it with the user before you start the branch." The rule applies to the starter, before the branch starts.
- Same skill, "Assess": send the assessment, ask each open decision with `ask_user`, do not start work before the user gives the go.
- Same skill, "Report and finish": "If work finishes without a landing and `conclude` is offered, use it with `wake: true`."
- `extensions/lineage/agents/coordinator.md`: "When assessment is required, wait for the user's go."
- `extensions/lineage/conclude.ts` tool description: "Conclude this branch and stop its work in flight... A later message resumes this branch."
- `docs/architecture/conversations-and-branches.md`: a branch is "meant to be concluded". The page does not name the case of a branch with no goal.

Gap: no rule says what a coordinator does when the branch has no goal. An assessment with no landing counts as finished work, so the branch concludes after it reads.

Guidance proposed to the user at #264792 (not approved yet):
1. `branch-work`, "Assess": "If the prompt does not state a goal, ask the user what the goal is with `ask_user` before you give an assessment. Do not conclude the branch while the goal is not clear."
2. `branch-work`, "Report and finish": "Use `conclude` when the work is complete or the user ends the branch. An assessment that waits for a goal is not complete work, so do not conclude it. If work finishes without a landing and `conclude` is offered, use it with `wake: true`."
3. `coordinator.md`, "Start": "If the goal of the branch is not clear, ask the user what the goal is with `ask_user`. Do not conclude the branch before the user sets a goal."
4. `extensions/lineage/conclude.ts`, tool description: "Do not conclude a branch that has no goal from the user. Ask the user for the goal first."
5. `docs/architecture/conversations-and-branches.md`, branch principle: "A branch with no clear goal asks the user for the goal. An assessment without a goal does not conclude the branch."

The branch started as chat #264792.
<!-- SECTION:NOTES:END -->

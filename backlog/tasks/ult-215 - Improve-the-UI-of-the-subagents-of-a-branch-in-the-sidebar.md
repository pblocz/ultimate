---
id: ULT-215
title: Improve the UI of the subagents of a branch in the sidebar
status: To refine
assignee: []
created_date: '2026-12-30T14:17:24Z'
updated_date: '2026-12-30T15:14:01Z'
labels:
  - subagents
  - sidebar
  - ui
milestone: m-6
dependencies: []
ordinal: 268000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#391779): "Create a task to improve the UI on subagents of a branch", with a phone screenshot of the sidebar.

What the screenshot shows (phone, 2026-12-30 15:16): in the "In flight" section, the branch of ULT-210 ("Single-Case Default-Model Eval of Refine-Task Skill") lists its subagents expanded, one row each, 26 rows. Each row shows the label, the model and the state (done, failed or working). Many rows have the same label ("Refine cli-permissions", "Refine bash-card-crash" and others), and the model names are cut off. The list fills the screen and pushes the next branch down. Another branch in the same list shows its subagents collapsed as "Sub-agents · 5".

Related: ULT-79 "Visualize the subagents of a conversation, a branch and a branch note" (Done) added this view. ULT-213 "Throttle the number of subagents that run at the same time" and ULT-214 "Add a kill switch that stops a conversation and all its agents" come from the same run of 24 subagents.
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
The user's screenshot: ![Sidebar on a phone: a branch with 26 expanded subagent rows](../assets/ULT-215/subagents-list-phone.webp)

Refinement in progress, #404207. User decision (message 3998): the problem is the space that one branch's subagent list takes in the side panel. The answer names the screenshot: a single branch fills most of the panel and pushes the next branch down. The requested outcome is that an In flight branch stays compact when it has many subagents. In the code today, the In flight branch row renders `SubagentLines` (`extensions/lineage/sidebar.tsx`), which lists every descendant, always open.

Refinement in progress, #404207. User decision (message 4002): the In flight branch's subagents use the active-and-recent form with a fold for the rest. With a few subagents the list stays as it is; with more than a few, the active and the most recent subagents stay visible and the rest fold. The user's note: "With a few subagents works, so we want to show only the fold on more than a few subagents and keep the most recent / active subagents visibel". The rejected options: the existing closed fold with child cards and no visible lines (option a), and a closed fold whose open list is the one-line rows with all subagents hidden at start (option b).
<!-- SECTION:NOTES:END -->

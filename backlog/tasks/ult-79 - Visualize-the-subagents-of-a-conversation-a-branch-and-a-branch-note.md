---
id: ULT-79
title: Visualize the subagents of a conversation, a branch and a branch note
status: To refine
assignee: []
created_date: '2026-12-09T21:12:52Z'
updated_date: '2026-12-19T12:32:00Z'
labels:
  - ui
  - lineage
  - subagents
milestone: m-6
dependencies: []
priority: medium
type: feature
ordinal: 94000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create now another task that is for improvement conversation visualizations. Right now a conversation doesn't show its subagents and it will be helpful to be able to visualize the subagents of a branch, of a branch note of a conversation."

Today a child conversation shows only where the call that made it sits in the transcript: the `subagent` call card names the child and gives a button that opens `#<id>` (`extensions/subagents/web.tsx`), and a `subagent list` card lists the children as rows. Nothing draws a conversation's tree: its subagents, the subagents of a branch, or the subagents behind a branch note. To see them the person scrolls the transcript for the calls.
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
Refinement in progress, #313796. User answer (message 3065): ordinary chats run subagents but show none, so they are confusing. Recorded as a user decision: an ordinary chat row shows its subagents. The user did not yet decide the note cards ("branch note") part of the task.
<!-- SECTION:NOTES:END -->

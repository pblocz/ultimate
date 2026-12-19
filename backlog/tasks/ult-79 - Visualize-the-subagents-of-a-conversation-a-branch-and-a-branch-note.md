---
id: ULT-79
title: Visualize the subagents of a conversation, a branch and a branch note
status: To refine
assignee: []
created_date: '2026-12-09T21:12:52Z'
updated_date: '2026-12-19T12:46:48Z'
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

Refinement in progress, #313796. User decision (message 3098): the scope is the sidebar rows only. Do not add subagents to note cards or landing cards. Reason: the user asked why notes would show subagents and said this is outside the scope; the gap is that the sidebar does not show the subagents of an ordinary chat. The task title's "a branch note" is not part of the work; note and landing cards stay unchanged.

Refinement in progress, #313796. Findings from the code (2026-12-19):
- The sidebar already shows subagents for @ultimate's row, standing agent rows, In flight branch rows (always-visible one-line children, nested by depth) and Earlier/Concluded branch rows (the folded list). Ordinary chat rows and pinned chat rows show none, although those chats can run subagents.
- The fold is owned by subagents: SubagentFold in extensions/subagents/rows.tsx, exported from ui.tsx. It filters conversations with ownerTaskId !== undefined and parentConversationId === id, shows "Sub-agents · N" closed by default, unfolds each child as ChildRow with its own fold, and keeps fold state in ext.conversations.expanded. Sidebar already imports subagents in ordinary.tsx, so no new dependency edge.
- Ordinary rows render in extensions/sidebar/ordinary.tsx (OrdinaryRow then conversations.under-row). Pinned rows render in extensions/sidebar/pinned.tsx (PinnedRow, then conversations.under-row). The fold goes between the row and UnderRow, as standing rows do.
- extensions/sidebar/README.md says "The row does not list the chat's subagents."; it becomes false and changes with the task. No other document or README states that chat rows omit subagents.
- No task depends on ULT-79 and it has no dependencies. ULT-81 "Move the ordinary chat list into an extension of its own" (To refine) will later move the ordinary chat list; no order, and no dependency. Milestone m-6 "Conversation improvements" fits.
- The change sits in one module (extensions/sidebar) and is small: reuse SubagentFold under ordinary and pinned chat rows. The independent refinement review is skipped for that reason; the final criteria and documentation checks are done by #313796.
<!-- SECTION:NOTES:END -->

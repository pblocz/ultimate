---
id: ULT-141
title: Keep the last user message at the top of a conversation
status: To refine
assignee: []
created_date: '2026-12-16T13:09:07Z'
updated_date: '2026-12-17T01:18:11Z'
labels: []
milestone: m-6
dependencies: []
type: feature
ordinal: 174000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task to have last user message always at the top. Other chats do this to keep track ir what the agent is replying to when you go back, so you don't need to scroll up"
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
Refinement in progress, #267790. Decision (user, message 2638): the pinned last user message strip sits below the pinned prompt card (agent, definition and context) in top-level conversations. Proposed in the mock renders: a one-line strip with the label You, the message text cut with an ellipsis, and a jump arrow; it shows while the real message row is above the view, hides when the row is in view or the view is above it, jumps back to the message on a click, stacks with the existing pinned prompt card, and runs edge to edge on a phone.

Refinement in progress, #267790. Decision (user, message 2643): the rendered look and order are approved as shown in the mock (six cases: short and long message, prompt card above the strip, no strip in view or above the last message, two phone cases). The mock is saved at /home/node/refine/ULT-141/mock.html and its final image at /home/node/refine/ULT-141/mock.png. Draft proposal: new optional web extension `extensions/last-user/` in the existing `transcript.top` slot, after the prompt card; it finds the newest visible pi.user entry of the shown conversation, shows while its real row is above the view, hides in view or when the view is above it, and on click emits the existing `ultimate:reveal-entry` event.
<!-- SECTION:NOTES:END -->

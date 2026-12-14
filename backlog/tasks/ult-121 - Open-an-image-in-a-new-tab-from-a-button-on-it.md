---
id: ULT-121
title: Open an image in a new tab from a button on it
status: To refine
assignee: []
created_date: '2026-12-13T23:44:47Z'
updated_date: '2026-12-14T00:15:49Z'
labels:
  - ui
  - conversations
milestone: m-6
dependencies: []
priority: medium
ordinal: 153000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task to add a button on images to open in a new tab, similar to how the mermaid diagrams do it right now for the rendered."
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
Refinement in progress, #204056. Scope decided by the user (message 2187): every image in a conversation gets the open-in-a-new-tab button. That covers a screenshot of a tool result, an image the user attaches, and an image another conversation sends on a card. The composer's draft thumbnails keep their look, because the remove cross already sits in that corner. Evidence: all the conversation images come from `ToolImage` in `web/src/components/ai/tool.tsx` (`user-turn.tsx:126`, `tool-call.tsx:50`, `messages/cards.tsx:282` and `:833`, `coding-tools/web.tsx:99`, `browser/web.tsx:60`). A Markdown `![](url)` image is drawn by Streamdown's own `MarkdownImg` renderer, and stays out of this scope.
<!-- SECTION:NOTES:END -->

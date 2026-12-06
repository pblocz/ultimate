---
id: ULT-33
title: Render mermaid diagrams as images, not Unicode art
status: To Do
assignee: []
created_date: '2026-12-06T13:35:44Z'
labels:
  - ui
dependencies: []
priority: medium
ordinal: 33000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "add a task to modfiy the diagram extension to render diagrams properly as images". Today extensions/diagrams/web.tsx renders a fenced mermaid block with `render` from `lovely-mermaid` into Unicode art inside a `<pre>` block, so a diagram looks like text. The task is to render the diagram as an image instead, for example SVG from the mermaid library, in the web Markdown renderer. Keep the fallbacks the extension has now: an incomplete block, or one the renderer cannot draw, shows the highlighted source. Check the theme: the image must follow the light and dark theme, and it must not grow the bundle more than necessary, which the current dependency choice was made for.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

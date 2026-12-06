---
id: ULT-33
title: Render mermaid diagrams as images, not Unicode art
status: To refine
assignee: []
created_date: '2026-12-06T13:35:44Z'
updated_date: '2026-12-06T16:29:34Z'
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
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decided by the user in #19026, during the test of the refine-task skill (ULT-34.3). Not an approval of this task: it still needs its own refinement.
- Colours: mermaid's own palettes, `dark` in the dark theme and `default` in the light theme. The app's oklch() tokens are rejected by mermaid's colour library.
- The user on how a diagram should work: "The way I would assume it would work is that you have a tool that you give the diagram and it renders it. Or you put a markdown block and it automatically renders on the UI." Today it is the second: a fenced mermaid block in a message, drawn by the diagrams extension's code-block renderer in web.tsx.
- The user on lovely-mermaid: "Lovely mermaid diagrams is still useful, for example, if we implement a CLI path that wouldn't have images. So I think there should be like a global settings to define if it's one or not, and then being able to override per term." So keep lovely-mermaid, and add a setting that chooses the image or the text drawing. Open for the refinement: what "override per term" means (per terminal or client, per conversation, or per turn).
<!-- SECTION:NOTES:END -->

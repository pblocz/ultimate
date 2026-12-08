---
id: ULT-74
title: Add fit and overflow modes and an open-in-new-tab button to a rendered diagram
status: To refine
assignee: []
created_date: '2026-12-08T23:06:24Z'
labels: []
dependencies: []
type: enhancement
ordinal: 89000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words in conversation #45452: "let's open a follow-up task as improvements to the mermaid rendering. One is maybe a toggle that switches between feed view and overflow. The second improvement is a button in a corner to open the image in a new tab as an image."

Raised after looking at a rendered diagram in a conversation, with ULT-33 already landed (`49a86e45`).

## What the user saw

A wide flowchart renders at its natural width and scrolls sideways inside the block, and there is no way to get the drawing out of the block.

## Why, from the landed code

- `extensions/diagrams/web.tsx:90`: `FRAME = 'w-full overflow-x-auto rounded-md border bg-terminal p-3'`, so the block scrolls horizontally.
- `extensions/diagrams/web.tsx:30-31`: each diagram keeps its natural width (`useMaxWidth: false`), so it never shrinks to fit. ULT-33 chose this, and the user approved it.
- `extensions/diagrams/web.tsx:132`: the drawing is an inline SVG inserted with `dangerouslySetInnerHTML`, so it is not an image element and a browser offers no "open in a new tab". ULT-33's non-goals were "no image export" and "no image zoom".

## The two improvements

1. A control on the block that switches the drawing between fitting the conversation width and keeping its natural size with a scroll.
2. A button in a corner of the block that opens the drawing in a new tab as an image.

## What the refinement settles

- The name and the place of the fit/overflow control, and which mode a reader gets first.
- Whether the fit mode scales the drawing down, or crops it, or offers both.
- What the new tab opens: the SVG as it is, a raster image, or both. This decides whether the page builds a blob or a data URL, and how long that URL lives.
- Whether the control and the button appear on every diagram, on hover, or only when the drawing is wider than the block.
- Whether the choices persist per reader, per conversation, or not at all. ULT-33 left no remembered setting.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

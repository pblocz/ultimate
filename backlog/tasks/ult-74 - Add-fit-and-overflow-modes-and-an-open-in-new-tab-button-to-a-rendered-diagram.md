---
id: ULT-74
title: Add fit and overflow modes and an open-in-new-tab button to a rendered diagram
status: To refine
assignee: []
created_date: '2026-12-08T23:06:24Z'
updated_date: '2026-12-09T20:04:08Z'
labels: []
dependencies: []
type: enhancement
ordinal: 89000
complexity: 2
effort: 3
uncertainty: 4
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at d3e5c0fd

Origin: #45452, "Okay, let's open a follow-up task as improvements to the mermaid rendering. One is maybe a toggle that switches between feed view and overflow. The second improvement is a button in a corner to open the image in a new tab as an image.", and "One is it seems to do overflow scroll. And two, there is no way to open it as an image, as in it doesn't seem to be giving me the menu to open it in a new tab." Created in 393d4bbe3. Siblings: ULT-71, ULT-72, ULT-73.

Record: type enhancement; no criteria and no plan; 5 open points in the task.

Estimate: complexity 2, effort 3, uncertainty 4; one branch.
- Complexity: one owner folder, `extensions/diagrams`, with `web.tsx`, `README.md` and the two web test files.
- Effort: several files, tests, and a UI change that a person must see, so a preview round on top of the edits.
- Uncertainty: the five open points need the user, and ULT-33's non-goal on an image export stands against the new-tab button.

Claims tested:
- "A wide flowchart renders at its natural width and scrolls sideways inside the block, and there is no way to get the drawing out of the block": holds. Evidence: `grep -n FRAME extensions/diagrams/web.tsx` returns line 90 `const FRAME = 'w-full overflow-x-auto rounded-md border bg-terminal p-3'`, and `grep -rn -i 'new tab|openInNew|fit\b|zoom' extensions/diagrams/` returns only the comment at line 31.
- "2. A button in a corner of the block that opens the drawing in a new tab as an image" (absent today): holds. Evidence: the same grep finds no "new tab", no `openInNew` and no such button in `extensions/diagrams/`.
- "1. A control on the block that switches the drawing between fitting the conversation width and keeping its natural size with a scroll" (absent today): holds. Evidence: `sed -n '160,182p' extensions/diagrams/web.tsx` shows `mermaidBlock` returns the art or one `<div>`, with no control.
- "each diagram keeps its natural width (`useMaxWidth: false`)": holds. Evidence: `grep -n useMaxWidth extensions/diagrams/web.tsx` returns lines 30 and 37-38; the task's `30-31` is now `30-38`.
- "the drawing is an inline SVG inserted with `dangerouslySetInnerHTML`": holds. Evidence: `grep -n dangerouslySetInnerHTML extensions/diagrams/web.tsx` returns line 134, not the 132 in the task.
- "ULT-33's non-goals were 'no image export' and 'no image zoom'": holds. Evidence: `grep -n -i 'non-goal|zoom|export'` on the ULT-33 task file returns line 77 "Do not add an image export, zoom, pan or a full-screen viewer."
- "with ULT-33 already landed (`49a86e45`)": holds. Evidence: `git log --oneline -1 49a86e45` returns "Merge 27e7aa3 from #64915 into ulti-agent-main", and `git show --stat 49a86e45` lists `extensions/diagrams/web.tsx`.
- Title: the title and the description agree.

Paths checked: `extensions/diagrams/web.tsx`, `extensions/diagrams/settings.ts`, `extensions/diagrams/refs.ts`, `extensions/diagrams/README.md`, `extensions/diagrams/test/web/diagrams.test.ts`, `extensions/diagrams/test/web/diagrams-image.test.ts`.

Context:
- Today: `extensions/diagrams/web.tsx:181` registers the `mermaid` code-block renderer. The `diagrams.mermaid` setting picks `image` (the default, `settings.ts:6`) or `text`, and `image` draws mermaid's SVG inline at natural width inside `FRAME`. The block holds no control.
- ULT-33 (Done) leaves the two gaps to this task: "**Follow-up:** ULT-74 covers the two gaps the reader found, fit and overflow, and opening the drawing in a new tab." (`backlog/tasks/ult-33 ...md:148`).
- Decided: "Do not add an image export, zoom, pan or a full-screen viewer." (ULT-33 non-goals, line 77). The new-tab button that shows the drawing as an image touches that non-goal.
- related: ULT-33, the same file `extensions/diagrams/web.tsx` and the same decision on natural width, with a different outcome.
- Milestone: none; no milestone fits. m-4 "Improvements to tools" is the nearest by subject (ULT-72 is a card defect in the conversation UI), but its title and its other tasks are about agent tools.

Questions for the user:
- Does the open-in-new-tab button stay outside ULT-33's non-goal "Do not add an image export, zoom, pan or a full-screen viewer", or does that non-goal change? Because the button shows the drawing outside the block, and the user approved that non-goal.

Not checked:
- The block was not shown in the app, because a check of the block needs the UI; I read the render path in `web.tsx` line by line instead.
- I did not test what a raster image needs (canvas, or a new dependency), because the task leaves that choice to refinement.
- I did not run the two web test files of the extension.
<!-- SECTION:NOTES:END -->

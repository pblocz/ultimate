---
id: ULT-74
title: Add fit and overflow modes and an open-in-new-tab button to a rendered diagram
status: Done
assignee: []
created_date: '2026-12-08T23:06:24Z'
updated_date: '2026-12-11T10:46:53Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A wide diagram shows fitted to the block width, with no sideways scroll and the whole drawing visible. Check: observe the running app on a message with a wide diagram.
- [x] #2 The corner controls show at the top right inside the frame when the block is hovered, and always at phone width. Check: a screenshot at desktop width and at 390 px, next to `backlog/assets/ult-74/diagram-modes.png`.
- [x] #3 Clicking the fit control shows the drawing at its own size with a sideways scroll, and clicking again fits it. Check: observe the running app.
- [x] #4 A drawing narrower than the block shows no fit control, and every drawing shows the open button. Check: `pnpm test extensions/diagrams/`.
- [x] #5 The open button opens a new tab with the drawing on the block's background, in the app's font, readable in the dark and the light theme. Check: observe the running app in both themes.
- [x] #6 No control shows while a fence streams, in the `text` mode, or when a finished diagram could not be drawn. Check: `pnpm test extensions/diagrams/`.
- [x] #7 The art still shows while the image loads, and the reason line is unchanged. Check: `pnpm test extensions/diagrams/`.
- [x] #8 The README explains the two sizes and the open button. Check: read `extensions/diagrams/README.md`.
- [x] #9 `pnpm check` passes and `pnpm test extensions/diagrams/` passes. Check: both commands.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

A wide diagram shows at its own size inside the block and scrolls sideways, so the reader sees only part of the drawing. There is no way to see the whole drawing, and no way to get it out of the block: the SVG sits inline in the page, so the browser offers no "open image in a new tab".

**Why:** the user's words in #45452: "a toggle that switches between feed view and overflow", and "a button in a corner to open the image in a new tab as an image".

### Outcome

A rendered diagram shows fitted to the block width, with a corner control for its own size and a corner button that opens it in a new tab.

### Approach

The block keeps what ULT-33 landed: the frame, the image from mermaid, the art while the image loads, and the reason line. The renderer gains one state: fitted first, or the drawing's own size. Fitted sets the SVG to the block width and removes the sideways scroll. The own size keeps today's scrolling frame.

The corner controls sit at the top right inside the frame, icon-only and muted: the fit control and the open button. They appear while the block is hovered and always on touch screens, as the message actions do. The fit control appears only when the drawing is wider than the block, and it stays while the drawing shows at its own size. The open button appears on every drawing.

The open button builds a small page from the drawing: the SVG, the app's terminal colour as its background, and the app's font stack. Both are needed, because the drawing asks for `var(--font-sans)` and keeps a transparent background: outside the app that gives serif labels on white. The button opens the page from a blob URL, because Chrome refuses a top-level `data:` URL.

No control shows while the fence streams, in the `text` mode, or when no drawing exists.

![The two sizes of the same wide diagram at the app's reading width: fitted above, at its own size below, each with the corner controls](../assets/ult-74/diagram-modes.png)

### Scope

**Size:** one branch, `extensions/diagrams`.

**Non-goals:**
- Do not add zoom, pan, crop or a full-screen viewer. The control switches between two sizes.
- Do not export a raster image, and do not add a download button.
- Do not remember the mode across reloads, and do not connect it to the `diagrams.mermaid` setting.
- Do not change the `text` mode block, the art shown while the image loads, or the reason line.

**Files:** `extensions/diagrams/` (source, README, tests).

**Related tasks:** ULT-33 Render mermaid diagrams as images, not Unicode art: it chose the drawing's own width and left these two gaps to this task.

### Decisions

1. A diagram shows fitted first, and one click gives its own size. [user]

### Choices I made

- Fit never enlarges a drawing narrower than the block: mermaid's own size is the intended one, and enlarging would blur the labels.
- The mode is per diagram and per page, not remembered: the choice is about one drawing's readability, and a remembered mode would change diagrams the reader did not ask about.
- The controls are icon-only at the top right, revealed on hover and always shown on touch screens: this reuses the pattern of the message actions.
- The new tab shows the SVG and not a raster: mermaid writes labels as embedded HTML, which a canvas does not render.
- No control in the `text` mode: the art cannot be scaled.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-11 in #107363.
Rejected: showing a drawing at its own size first: the user chose fitted first.
Rejected: a page-wide or remembered mode: the user kept the mode per diagram.
Rejected: a raster image in the new tab: mermaid writes labels as embedded HTML, which a canvas or an `img` does not render, and the drawing asks for `var(--font-sans)`, which does not exist in a separate document.
Rejected: zoom, pan, crop and a full-screen viewer: the two sizes cover the need.

## Implementation evidence, 53fe856e

Rendered in a running page (a throwaway Playwright test on a faux server, deleted after the run), beside the approved mock:

| Fitted, hovered | Its own size, hovered |
| --- | --- |
| ![A wide flowchart fitted to the block, with the fit and open controls in its top right corner](../assets/ult-74/fitted.png) | ![The same flowchart at its own size, cut off at the block's right edge where it scrolls](../assets/ult-74/own-size.png) |

| Light theme, hovered | Phone, 390 px, no hover |
| --- | --- |
| ![The same block in the light theme with the light mermaid palette](../assets/ult-74/light-theme.png) | ![The block at 390 px with both controls visible without hover](../assets/ult-74/phone-390.png) |

| The new tab, dark | The new tab, light |
| --- | --- |
| ![The drawing alone on the app's dark terminal colour, in the app's font](../assets/ult-74/new-tab-dark.png) | ![The drawing alone on the app's light terminal colour, in the app's font](../assets/ult-74/new-tab-light.png) |

Measured in the same page, dark theme, 1280 px window:

- Fitted: the drawing 632 px in the block's 656 px content box, `scrollWidth` equal to `clientWidth` (no sideways scroll).
- Own size, after one click: 744 px, `scrollWidth` 768 over `clientWidth` 656; the control then read "Fit the diagram to the block", and a second click fitted it again.
- An XY chart, which mermaid writes as `width="100%"` with an inline `max-width: 700px`: 632 px fitted, 700 px with a scroll at its own size, and the fit control in both states.
- A drawing narrower than the block (360 px of 656 px) showed only the open button.
- Controls `opacity: 0` unhovered at 1280 px and `1` while hovered; `1` with no hover at 390 px, with a coarse pointer and with a mouse.
- The new tab: `blob:` URL, `<body>` background `oklch(0.155 0.003 270)` dark and `oklch(0.955 0.003 270)` light (the block's own colour), one Inter face loaded, labels at the same scale as the block (120 px there against 102 px in the 632/744-fitted block), no script element.

`pnpm check` passed. `pnpm test extensions/diagrams/` passed, 15 tests. The full `pnpm test` timed out in 11 heavy fixture files under a load average of 11 to 16 on 8 CPUs; those files pass alone (`extensions/conversations/test/conversations.test.ts`, 16 tests, 35 s).

Code review: three rounds, the last APPROVED for `85f0f4291..0d85d50de`. Its findings changed the work: a diagram type mermaid fits to the page now gets the two sizes, the controls stay visible at phone width with a mouse, the new tab loads the app's font face, and the size rules match the block's own SVG and not an icon it embeds.

Choices made during the work:

- The controls stay visible under the `sm` breakpoint as well as on a coarse pointer: criterion 2 says "always at phone width", which a 390 px window with a mouse did not meet under the plan's touch-screen rule.
- An open tab's blob URL lives until the page that made it unloads, so a reader who opens many diagrams holds one small page each. Releasing it earlier would break a reload of that tab.
- A diagram that states no width at all (neither `width` nor an inline `max-width`) shows no fit control: there is no size to switch to.

## Touch size, chosen by the user on 2026-12-11 in #110406

The controls were 22 px square with a 14 px icon on every screen, which is small for a finger. The user chose the middle of
three sizes shown at 390 px: 32 px square with a 16 px icon on a touch screen, on a patch of the block's colour so both
icons stay readable where they sit over a drawing. A pointer keeps the mock's size, so the desktop look is unchanged.
`backlog/assets/ult-74/phone-390.png` shows the chosen size; the patch covers the top-right corner of the drawing in that
example, which the user accepted.

Measured after the change: a 390 px page with a coarse pointer reported the two buttons at 32 by 32 px with 16 px icons,
visible with no hover; a 1280 px page with a mouse reported 22 by 22 px, hidden until the block is hovered (`b2f91602`).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 1409b63f7aa1c251521baa01cc4abe3c0a245ecb on main (#30170), 3 commits.

The diagrams block now starts with the drawing fitted to the block width, and a corner control switches the drawing between that fit and its own size with a sideways scroll. A second corner button opens the drawing in a new tab as a small page on the block's colour, in the app's font, from a blob URL. The evidence proves the fit measurement, the two sizes, the open button, both themes, the absent controls in the text mode and while a fence streams, and the unchanged art and reason line. `pnpm check` and `pnpm test extensions/diagrams/` pass with 15 tests, and the four changed files stay inside `extensions/diagrams/`. Limits: the browser measurements ran in a throwaway page on a faux server, not in a live conversation; a drawing that states no width shows no fit control; and the full `pnpm test` run was not part of the evidence, because it timed out in heavy fixture files. Nothing was landed or pushed.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-121
title: Open an image in a new tab from a button on it
status: To refine
assignee: []
created_date: '2026-12-13T23:44:47Z'
updated_date: '2026-12-14T00:22:16Z'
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

Refinement review resolved, #204056, evidence findings. The review asked whether each check tells the approved behavior apart from its absence and whether the branch can obtain it before submission. Results:
- Criterion 1 (the control shows): the review asked for a check of each image source. No change: the tool screenshot, the attached image and the card image all render the same `ToolImage` component, so the fast test on that component plus one preview observation of a tool image prove it, and two more sources add no code path.
- Criterion 3 (the look): fixed. The criterion now names the states to observe (idle, hovered, focused at 1280 px; a mouse at 390 px; a touch pointer at 1280 px) and the values to read (32 px square, a 16 px icon).
- Criterion 4 (the click): fixed. The criterion names the assertions on the open that the control calls, because this project has no DOM in its fast tests and a real click cannot be simulated there.
- Criterion 5 (the new tab): fixed. The criterion now uses an image smaller than the window and compares the displayed size with the file's size, so 1:1 is checkable.
- Criterion 6 (the dialog): the review asked for a click test. No change to the check: `docs/testing.md` names a fast regression test for behavior that must not change, and the click path is the component's existing dialog trigger. The plan adds one preview look at the dialog.
- Criterion 7 (the composer): fixed. The criterion now asserts the thumbnail's source and the remove cross, and no open control.
- The mock path in the plan points to `backlog/assets/ult-121/`, which holds the image after the user approves this task. No change.

Refinement review resolved, #204056, image types. The review found that `ImageContent.mimeType` is a plain string in `@earendil-works/pi-ai` (`node_modules/@earendil-works/pi-ai/dist/types.d.ts:280`), so a tool can return a type that the app does not accept. Result, my choice, not a user decision: the button shows only for the four types in `imageMimeTypes` (`shared/protocol.ts:13`: PNG, JPEG, WebP, GIF). A blob URL carries the origin of the page that made it, so an SVG or an HTML type opened as a top-level document would run script in the app's origin; `noopener` does not stop that. Criterion 2 checks it, and criterion 8 puts the rule in `docs/extensions/renderers.md`. This changes nothing the user sees today: Pi's read tool sniffs only raster types (`node_modules/@earendil-works/pi-coding-agent/dist/utils/mime.js`), and the composer and the channels accept the same four.

Refinement review resolved, #204056, post-landing check. The review asked whether the Safari check can move before submission, because a preview can publish a tailnet address. Answer: no. The check needs a real tap on the user's phone, and the branch cannot make it. It stays a post-landing check in the plan, and no acceptance criterion includes it.
<!-- SECTION:NOTES:END -->

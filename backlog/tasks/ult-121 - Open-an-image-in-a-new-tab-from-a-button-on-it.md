---
id: ULT-121
title: Open an image in a new tab from a button on it
status: Done
assignee: []
created_date: '2026-12-13T23:44:47Z'
updated_date: '2026-12-14T01:38:14Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An image of a conversation shows the control labelled "Open the image in a new tab", beside the thumbnail of the same image. Check: one fast test in `test/web/` renders `ToolImage` and finds the control's label and the thumbnail's `data:` source.
- [x] #2 The control shows for PNG, JPEG, WebP and GIF, and it shows for no other image type. Check: one fast test renders `ToolImage` with an `image/svg+xml` image and with an `image/png` image, and finds the control for the PNG only.
- [x] #3 The control sits at the top right of the image, muted over a patch of the terminal colour. At desktop width it is hidden until the image is hovered or the control has focus; at 390 px with a mouse, and on a touch pointer, it shows without a hover. On a touch pointer it measures 32 px square with a 16 px icon. Check: observe a preview at 1280 px idle, hovered and focused, at 390 px with a mouse, and at 1280 px with a touch pointer, and read the control's computed size, next to `backlog/assets/ult-121/mock.png`.
- [x] #4 A click on the control opens a new tab with a `blob:` URL, and the blob carries the image's own mime type and bytes, opened with `noopener`. Check: one fast test on the open that the control names: the URL starts with `blob:`, the blob's type is the image's mime type, its bytes equal the decoded data, and the window opens with `noopener`.
- [x] #5 The new tab shows the image alone, at its own size, with no frame of the app around it. Check: observe a preview: with a screenshot smaller than the window, a click on the control shows that screenshot alone at 1:1.
- [x] #6 A click on the thumbnail itself still opens the dialog with the larger image. Check: a fast regression test renders `ToolImage` and finds the thumbnail as the dialog trigger that carries the same image; it passes unchanged on the base revision too.
- [x] #7 The composer's draft thumbnail keeps its thumbnail and its remove cross, and shows no open control. Check: one fast test renders the composer's image preview and finds the thumbnail's source and the remove cross, and no open control.
- [x] #8 `docs/extensions/renderers.md` describes the control, the new tab, the four image types it opens and why a `data:` image needs a blob. Check: read the page; it names the control, the new tab, the four types and the blob reason.
- [x] #9 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A screenshot that a tool returns, an image the user attaches, and an image that another conversation sends on a card all show in a conversation as a thumbnail. A click opens the image in a dialog, and the dialog is the only way to see it. A rendered mermaid diagram instead has a corner button that opens the drawing in a new tab; an image has none.

**Why:** the user's words: "add a button on images to open in a new tab, similar to how the mermaid diagrams do it right now for the rendered." Success: every image in a conversation opens in a new tab from a button on it, with the control that a rendered diagram shows.

### Outcome

Every image in a conversation carries a corner button that opens the image in a new tab, like a rendered diagram does.

### Approach

Every image of a conversation comes from `ToolImage` in `web/src/components/ai/tool.tsx`, so the control is added there once. It reuses the look of the diagram control in `extensions/diagrams/web.tsx`: top right of the image, a muted icon, shown on hover and on keyboard focus, always shown at phone width and on a touch screen, and 32 px square with a 16 px icon on a touch screen. `web/` cannot import from an extension, so the control is written again in `web/` with the same values.

An image of the app is a `data:` URL, and Chrome refuses to open a `data:` URL in a tab: in the running app `window.open(img.src)` opened no tab, and the same image as a blob URL opened one. The button therefore decodes the image's base64 into a blob and opens a blob URL with `noopener`, inside the click, so no popup blocker stops it. The new tab shows the image alone at its own pixels, in the browser's own image view, which gives zoom and save; the diagram's page on the terminal colour is not needed, because a raster image covers its own background. A patch of the terminal colour sits behind the icon, because an image can be any colour and a bare icon disappears over a bright one.

The button shows for the four image types the app accepts (`imageMimeTypes` in `shared/protocol.ts`: PNG, JPEG, WebP and GIF), and for no other type. A blob URL carries the origin of the page that made it, so a type that can run script, such as SVG, would turn a passive image into a script in the app's origin.

The thumbnail stops being the component's root element: a wrapper holds the thumbnail and the corner button, because a button cannot hold another button. `ToolImage`'s `className` applies to the wrapper, so `extensions/browser/web.tsx` and `extensions/coding-tools/web.tsx` keep their `shrink-0` unchanged, and `web/src/components/image-paste.tsx` moves its layout classes inside.

The dialog stays on the thumbnail's own click, and the branch looks at it once in a preview. The composer's draft thumbnails show no open button, because the remove cross already sits in that corner.

Approved look: `backlog/assets/ult-121/mock.png` (today, then with the button) and `backlog/assets/ult-121/mock-phone.png` at 390 px.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change how an image is stored, attached or forwarded.
- Do not add a download button, a zoom, a pan or a full-screen viewer.
- Do not change the dialog, or the maximum size of a thumbnail.
- Do not add the button to a Markdown `![](url)` image: Streamdown draws those, and the browser's own menu already opens an `http` one in a new tab. ULT-70 owns the images of task notes.
- Do not show the button on the composer's draft thumbnails.

**Files:**
- `web/src/components/ai/tool.tsx`: the wrapper, the corner control, and the open from a blob URL.
- `web/src/components/image-paste.tsx`: the composer's thumbnail keeps its look with no control.
- `test/web/`: a new fast test.
- `docs/extensions/renderers.md`: the page that describes what `ToolImage` shows.

**Related tasks:**
- ULT-74 Add fit and overflow modes and an open-in-new-tab button to a rendered diagram: it set the control, its reveal rule and the 32 px touch size that this task copies.
- ULT-19 Preview a file when you click its path in a conversation: the other way to look at what a message points at, in the same milestone.

### Decisions

1. Every image in a conversation gets the button: tool screenshots, images the user attaches, and images another conversation sends on a card. The composer's drafts keep their look. [user]

### Choices I made

- The new tab shows the image alone from a blob URL, not a page like the diagram's: a raster image covers its own background, and the browser's image view gives zoom and save.
- The button shows only for the four image types the app accepts, and not for a type that can run script such as SVG: a blob URL carries the app's origin.
- The patch of the terminal colour behind the icon shows on every screen, not only on a touch screen: an image can be any colour.
- The reveal, the size and the touch values are the diagram's approved ones, so the two controls match.
- The control's label is "Open the image in a new tab", and it shows on every image of a conversation, whatever its size.
- `className` applies to the component's root, which becomes a wrapper: the two extensions that pass `shrink-0` then need no change.

### Post-landing check

On the phone, at the tailnet address, tap the control on a screenshot: the image opens in a new tab. The preview runs Chromium and the phone runs iOS Safari, so this is looked at on the live app after the landing.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-14 in #204056.

Rejected: only the images of tool results: the user chose every image of a conversation.
Rejected: also Markdown images and the composer's drafts: the user kept them out of this task.
Rejected: a page on the terminal colour in the new tab, as the diagram builds one: a raster image covers its own background, and the browser's image view gives zoom and save.
Rejected: a bare icon over the image, as the diagram shows on hover: a bare icon disappears over a bright image.

## Refinement review, #204056

- The button check does not prove each image source. No change: the tool screenshot, the attached image and the card image all render the same `ToolImage`, so the fast test on it plus one preview observation prove it.
- The look check names no states or values. Fixed, criterion 3: idle, hovered and focused at 1280 px; a mouse at 390 px; a touch pointer at 1280 px; 32 px square and a 16 px icon.
- A handler test can pass while the button calls nothing. Fixed, criterion 4: it names the open that the control calls. This project has no DOM in its fast tests, so a real click cannot be simulated there.
- The tab check does not prove the size. Fixed, criterion 5: an image smaller than the window, compared with the file's own size.
- The dialog check should click. No change, criterion 6: `docs/testing.md` names a fast regression test for behavior that must not change, and the click path is the component's existing dialog trigger. The plan adds one preview look at the dialog.
- The composer check can pass if the thumbnail changes. Fixed, criterion 7: it asserts the thumbnail's source and the remove cross, and no open control.
- The mock was not in the ledger at review time. Fixed: `assets/ult-121/mock.png` and `assets/ult-121/mock-phone.png`, committed as 67eb170ac.
- A tool can return an image type that can run script. Fixed as my choice, criteria 2 and 8: the button shows only for the four types in `imageMimeTypes`. Nothing the user sees today changes: the read tool sniffs raster types only, and the composer and the channels accept the same four.
- The Safari check could run before submission. Answered: it needs a real tap on the user's phone, so it stays a post-landing check, and no criterion holds it.

Documentation check: `docs/extensions/renderers.md` describes what `ToolImage` shows today, so the change makes it incomplete. It is in the Files list and criterion 8 checks it. No other page describes this behavior.

Implementation, #206148, commits c82534ee4, 5921fe555 and 576a051a8 on ultimate/2d418b-206148, base 49871c4aa.

## Criteria

1. `test/web/tool-image.test.ts`, "puts a control that opens the image in a new tab beside the thumbnail of the same image": the markup holds the thumbnail's `data:` source and the control's `aria-label="Open the image in a new tab"`, the root is one wrapper, and the control is not inside the thumbnail's trigger button. Failed on 49871c4aa (4 of 6 cases failed), passed after the change.
2. Same file, "shows the control only for the four image types the app accepts": the control exists for PNG, JPEG, WebP and GIF, and not for `image/svg+xml`. Failed on 49871c4aa, passed after.
3. Preview of the branch's own server at 1279x800 (a scratch home, `/tmp`, deleted after), rendering a tool-result image and a row of two attached images. At 1280 with a fine pointer: idle opacity 0, hover 1, focus 1. At 390 with a fine pointer and no hover: 1, control 22 px. At 1280 with a coarse pointer (`iPad Pro 11 landscape`, resized to 1280x800, `pointer: coarse` true, `hover: none`): 1 without hover, control 32x32, icon 16x16. The control's right edge is 6 px inside the image's right edge and its top 6 px below the image's top, as `backlog/assets/ult-121/mock.png` shows. The row (320x200 and 16x16 side by side, attached in the composer and sent): frames 309x194 and 40x40 with their tops aligned, each control 6 px inside its own image's corner, the tiny image's control at x 783..805 inside its frame at 772..812, clear of the neighbour that ends at 764. The reveal rule's classes are also asserted by "shows the control on hover and on focus, at phone width and on a touch screen". Light theme looked at too.
4. Same file, "opens the image from the control in a new tab, as a blob of its own type and bytes": it walks the elements `ToolImage` returns, calls the labelled button's `onClick`, and checks that `createObjectURL` was called once with a Blob of the image's type and bytes, that the tab got exactly the URL made for that blob, that the scheme is `blob:`, and that `_blank` with `noopener` was used. Failed on 49871c4aa (`created` 0), passed after.
5. Preview, final build: a click on the control opened `blob:http://127.0.0.1:4799/...`; the tab's body holds one IMG, natural 320x200, rendered 320x200, so the 320x200 image shows alone at 1:1 inside a 1280x800 window.
6. Same file, "keeps the thumbnail itself as the dialog trigger, carrying the same image": the trigger button holds `cursor-zoom-in` and the same `data:` source. It passed unchanged on 49871c4aa (recorded in the base worktree) and after the change. Preview: a click on the thumbnail still opens the dialog with the larger image.
7. Same file, "keeps the composer's draft thumbnail as it was, with no control over the image": the preview renders the thumbnail's source and `aria-label="Remove image 1"`, and no control. Passed on 49871c4aa too. Preview: the draft keeps its thumbnail, its remove cross, no control, and its whole frame (142x96) still opens the dialog, including a click below the image.
8. `docs/extensions/renderers.md:35-41` names the control and its label, the new tab, the four types in `imageMimeTypes` and why a blob is needed (`Chrome refuses a top-level data: URL`), with the reason a script-running type stays plain.
9. Review section below: the reviewer approved 576a051a8 with no findings left.

Mutation: `pnpm test:mutation --mutate 'web/src/components/ai/tool.tsx:184-209,web/src/components/ai/tool.tsx:214-214,web/src/components/ai/tool.tsx:219-220,web/src/components/ai/tool.tsx:225-248,web/src/components/image-paste.tsx:174-174' --testFiles 'test/web/tool-image.test.ts' --ignoreStatic`, ranges from `git diff -U0 49871c4aa` without test files: 14 killed, 0 survived, 0 no coverage. The two module-level constants (`FRAME`, `CONTROLS`) are ignored static mutants; tests 1 and 3 assert their values.

## Drift from the plan

- The frame's classes are a module-level `FRAME` constant next to `CONTROLS`, so the two controls read the same way and mutation can treat them alike. `FRAME` is `flex w-fit max-w-full self-start items-start justify-center ...`: `w-fit` hugs the thumbnail, `self-start` keeps it hugging in a row of images of different heights, `items-start` leaves the image at the top where the control sits, and the border, background, rounding and hover moved from the trigger button to it.
- `min-w-10 min-h-10` (2.5rem) reserves the space the control needs (32 px plus the 6 px inset), so a tiny image cannot put its control over a neighbouring image.
- The trigger button is `flex h-full w-full ... items-center justify-center`, which keeps the composer draft's whole frame clickable as it was before the wrapper existed; `web/src/components/image-paste.tsx` therefore keeps its `className` instead of moving its layout classes, and it passes `openInNewTab={false}`.
- One test file with six cases instead of a separate file per behavior; `test/web/open-image.test.ts` existed for one commit and merged into `test/web/tool-image.test.ts` after the first review.
- The review's findings changed the layout and the tests three times; the evidence above is from the final build.

## Review

Review, #207026, range 49871c4aa..576a051a8: APPROVED (first round NEEDS CHANGES on c82534ee4, second on 5921fe555)
- [P2] The control could miss the image or disappear: the wrapper filled its block, and a row stretched it, so the control sat at the frame's edge rather than on the image, and a small image could clip it. Fixed in 5921fe555 (`w-fit`, `overflow-hidden` on the trigger) and 576a051a8 (`self-start`, `min-w-10 min-h-10`).
- [P2] The surviving click mutant was not acceptable. Fixed in 5921fe555: the test calls the labelled button's `onClick` on the elements `ToolImage` returns, which kills it (14 killed, 0 survived).
- [P2] The mutation evidence was incomplete and the ignored static mutant had no named test. Fixed in 5921fe555: the exact command with a path and a range for every target is in the commit, and a test asserts the reveal rule's classes.
- [P2] The recorded base failures did not prove criteria 1 and 4. Fixed in 5921fe555: the label assertion now runs first, and the click test needs no helper absent from the base revision.
- [P2] Second round: a row of unequal images and a very narrow image still put the control off its image or over a neighbour. Fixed in 576a051a8.
- [P3] The draft preview's click area shrank. Fixed in 5921fe555 (`h-full`), previewed in 576a051a8.
- [P3] Two assertion gaps (buttons not nested, opened URL equals the made URL). Fixed in 576a051a8.

Decisions: none beyond the plan.

Correction to the criteria notes: the preview viewport was 1280x800, not 1279x800.

Review follow-up, #207026, range 576a051a8..a9e699c9e: APPROVED, no findings. The range only re-wraps one helper in `test/web/tool-image.test.ts` (formatting that the lander's `pnpm check` requires and `vp check test/...` did not cover). The review now covers 49871c4aa..a9e699c9e, the submitted tip.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-14T01:33:42Z

---

Landing audit #207708 checked 576a051: passed.
- Criterion 1: met. `test/web/tool-image.test.ts` finds the control's `aria-label="Open the image in a new tab"` and the thumbnail's `data:` source, and the commits record 6 passing cases after the change and 4 of 6 failing at 49871c4aa.
- Criterion 2: met. The test renders PNG, JPEG, WebP and GIF and finds the control for each, and renders `image/svg+xml` and finds none.
- Criterion 3: met. The task notes record the preview at 1280 idle, hovered and focused, at 390 with a fine pointer, and at 1280 with a coarse pointer, with 32x32 and a 16 px icon on the touch pointer and the control 6 px inside the image's corner, compared with `backlog/assets/ult-121/mock.png`.
- Criterion 4: met. The test calls the labelled button's `onClick`, and asserts one `createObjectURL` call with a Blob of the image's type and bytes, the opened URL equal to the made `blob:` URL, `_blank` and `noopener`; the commit records it passing.
- Criterion 5: met. The task notes record the preview: the tab's body holds one IMG at natural and rendered 320x200, alone in a 1280x800 window.
- Criterion 6: met. The test finds the dialog trigger button with `cursor-zoom-in` and the same `data:` source, and the commits record it passing unchanged at 49871c4aa; the notes also record the preview click on the thumbnail.
- Criterion 7: met. The test renders `ImagePreviews` and finds the thumbnail's source and `aria-label="Remove image 1"`, and no open control; `image-paste.tsx` passes `openInNewTab={false}`.
- Criterion 8: met. `docs/extensions/renderers.md` now names the control and its label, the new tab, the four types from `imageMimeTypes`, and why a `data:` image needs a blob.
- Criterion 9: met. `Review, #207026, range 49871c4aa..576a051a8` ends at the tip, each P0 to P2 finding gives `fixed in 5921fe555` or `fixed in 576a051a8`, both in `ulti-agent-main..576a051a8`, and conversation #207026 approves that range.

---

author: landing-audit
created: 2026-12-14T01:35:07Z

---

Landing audit #207708 checked a9e699c: passed.
- Criterion 1: met. Audit #207708 checked commit 576a051. The only commit after it, a9e699c, re-wraps the `source` helper and changes no assertion, and it records `npx vp test test/web/tool-image.test.ts` passing 6 cases. The test still finds the control's `aria-label="Open the image in a new tab"` and the thumbnail's `data:` source.
- Criterion 2: met. Audit #207708 checked commit 576a051. The commit after it changes only the `source` helper's layout, and the test still finds the control for PNG, JPEG, WebP and GIF and none for `image/svg+xml`.
- Criterion 3: met. Audit #207708 checked commit 576a051. The commit after it, a9e699c, touches only the test file, so the preview observations in the task notes stand: idle, hover and focus at 1280, 390 with a fine pointer, and a coarse pointer with 32x32 and a 16 px icon, 6 px inside the image's corner, against `backlog/assets/ult-121/mock.png`.
- Criterion 4: met. Audit #207708 checked commit 576a051. The commit after it changes no assertion, and the test still calls the labelled button's `onClick` and checks the blob's type and bytes, the opened URL against the made `blob:` URL, `_blank` and `noopener`; the tip's commit records the 6 cases passing.
- Criterion 5: met. Audit #207708 checked commit 576a051. The commit after it touches no source file, so the recorded preview stands: the tab shows one IMG at natural and rendered 320x200, alone in a 1280x800 window.
- Criterion 6: met. Audit #207708 checked commit 576a051. The commit after it changes no assertion, and the test still finds the dialog trigger with `cursor-zoom-in` and the same `data:` source, as it did at base 49871c4aa.
- Criterion 7: met. Audit #207708 checked commit 576a051. The commit after it changes no assertion, and the test still renders `ImagePreviews` with the thumbnail's source, `aria-label="Remove image 1"` and no open control.
- Criterion 8: met. Audit #207708 checked commit 576a051. The commit after it does not touch `docs/extensions/renderers.md`, which names the control, the new tab, the four types from `imageMimeTypes` and the blob reason.
- Criterion 9: met. `Review follow-up, #207026, range 576a051a8..a9e699c9e` ends at the submitted tip and gives APPROVED with no findings, and conversation #207026 states the total reviewed range ends at a9e699c9e. The earlier P0 to P2 findings are each `fixed in 5921fe555` or `fixed in 576a051a8`, both in `ulti-agent-main..a9e699c9e`.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as b959d236cb60bf6daf2b576a7b0b4cc29243edb3 on ulti-agent-main (#24069), 5 commits.

The submit puts a corner control on every conversation image that opens the image in a new tab, from a blob of its own type and bytes. It appears only for PNG, JPEG, WebP and GIF, shows on hover or focus and always at phone width or on a touch pointer, keeps the dialog on the thumbnail, and leaves the composer's draft thumbnail without a control. The fast test file proves the label, the four types, the reveal classes, the click's blob and URL, the dialog trigger and the draft, and the tip's own commit records its 6 cases passing. Previews recorded in the task notes prove the look at 1280, at 390 and on a coarse pointer, and the new tab at 1:1. The last commit only re-wraps a helper in the test file, and review #207026 approves the whole range up to the submitted tip with no open finding. The phone check on the live app stays a post-landing check.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-202
title: Add the open-in-new-tab link to an image media tile
status: To implement
assignee: []
created_date: '2026-12-26T17:57:03Z'
updated_date: '2026-12-26T18:11:15Z'
labels:
  - files
  - messages
  - ui
milestone: m-6
dependencies: []
priority: medium
type: enhancement
ordinal: 245000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "Add the link beside Download on the tile."

An image that an agent attaches with `files` on `report_user` or `ask_user` shows as a media tile. The tile uses `MediaTile` in `extensions/messages/files.tsx`, with the shared `FileImage` from `web/src/components/ai/file-view.tsx`, and it shows the image from the handle URL. A media tile has full view on click and a Download control, and no `Open the image in a new tab` control.

Tool result images and forwarded images show through `ToolImage` in `web/src/components/ai/tool.tsx`, which has the `Open the image in a new tab` control. The file preview dialog header also has a link to the inline URL. The user saw the missing control on the mock images of the ULT-201 settings question in conversation #377286.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 An image media tile has a link labelled `Open the image in a new tab` in its caption next to its Download control; the link is an anchor to the image's inline URL `/api/files/<handle>` with `target="_blank"`, `rel="noopener"`, `title` `Open the image in a new tab` and the square arrow-up-right icon. Check: one fast test in `extensions/messages/test/web/` renders `MessageFiles` with a PNG image and finds both anchors in the tile caption, with the open link's `href`, `target`, `rel`, `title` and icon; it fails before the change.
- [ ] #2 An image tile in the Inbox question pane has the same open link. Check: one fast test in `extensions/inbox/test/web/` renders `QuestionPane` with a PNG image and finds the `Open the image in a new tab` anchor with `href="/api/files/<handle>"`; it fails before the change.
- [ ] #3 A video media tile and a file row show no open link, as today. Check: one fast regression test in `extensions/messages/test/web/` renders an MP4 video tile and a PDF file row and finds no `Open the image in a new tab` control; it passes before and after the change.
- [ ] #4 An image media tile keeps its existing Download link and caption: the link to `/api/files/<handle>?download=1` with the `download` attribute, and the name, type label and size. Check: the existing fast render test for `MessageFiles` with an image asserts the Download link's `href` and `download` attribute and the caption, and it passes unchanged on the base revision and after the change.
- [ ] #5 The image tile at desktop width and at 390 px matches the approved mock: the open link sits left of Download as the same 32 px icon control with a 14 px icon; the name, meta and controls stay in one caption row with nothing cut off; the video tile and the file row stay as in the mock. Check: screenshots of the branch's message files view at 1280 px and at 390 px next to the attached images `media-tile-open-link-desktop.png` and `media-tile-open-link-phone.png` (from `../assets/ULT-202/`), with each observation recorded in the task notes.
- [ ] #6 The **Files.** paragraph under Messages to the user in `extensions/messages/README.md` describes the image tile controls: it names the `Open the image in a new tab` link beside Download and says the link opens the inline handle URL in a new tab. Check: read that paragraph and confirm it names the link, its place beside Download and its inline URL.
- [ ] #7 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

An image that an agent attaches with `files` on `report_user` or `ask_user` shows as a media tile in the message bubble and in the Inbox question pane. The tile shows the image from its handle URL, opens the full view on a click, and has a Download control. It has no control to open the image in a new browser tab. Other image views have that control: a tool result image and a forwarded image show `Open the image in a new tab` through `ToolImage` in `web/src/components/ai/tool.tsx`, and the file preview dialog header has the same link beside its download control.

**Why:** the user's words for the tile: "Add the link beside Download on the tile." Success: an image media tile has a link that opens the image alone in a new browser tab.

### Outcome

An image media tile shows an `Open the image in a new tab` link beside its Download control. The link opens the image from its inline handle URL in a new tab.

### Approach

`MediaTile` in `extensions/messages/files.tsx` adds one anchor link in the tile's caption, left of the existing download anchor. The link copies the file preview dialog's link (`extensions/file-preview/preview.tsx`): `href` is `fileUrl(handle)` (the inline URL `/api/files/<handle>`), `target="_blank"`, `rel="noopener"`, `aria-label` and `title` `Open the image in a new tab`, with `SquareArrowOutUpRightIcon` at 14 px. Its class is the download anchor's 32 px icon control class, so it matches Download and keeps the caption row unchanged. The link shows only for `kind === 'image'`, not for a video tile or a file row. It renders with the caption for the whole life of the tile, also when the image reports a load error, as Download does.

The core file route serves the inline URL, and the browser shows the image alone in the new tab at its own size. This is the file-route exception already recorded in `docs/architecture/patterns.md`: the link fetches no route itself and adds no action, document or stored value. `MediaTile` is the tile of both the message bubble and the Inbox question pane, so both get the link from this one change.

The approved look is in the attached mocks: [image tile with the open link, desktop](../assets/ULT-202/media-tile-open-link-desktop.png) and [at 390 px](../assets/ULT-202/media-tile-open-link-phone.png). In the mock the image tile shows the open link left of Download, the video tile shows Download only, and the file row keeps its checked Download control.

### Scope

**Size:** small change. One module, `extensions/messages`. The work adds one control to one component and keeps its existing look.

**Non-goals:**
- Do not add the link to a video media tile. The control is for images, as in `ToolImage` and the file preview dialog.
- Do not add the link to a file row.
- Do not change the Download control, the checked download of a file row, the full-view dialog, the shared `FileImage` or the file route.
- Do not change tool result images, forwarded images or the file preview dialog.
- Do not add a blob conversion, a new action, a document or a stored value.

**Files:** `extensions/messages/` (the media tile component, README and tests). No other folder.

**Related tasks:**
- ULT-193.3 Let an agent send files to the user: it added the media tile, its caption and its download link.
- ULT-121 Open an image in a new tab from a button on it: it set the `Open the image in a new tab` label and the corner control of `ToolImage`.

### Choices I made

- The link shows on image media tiles only, not on video media tiles or file rows. The task names an image media tile, and `ToolImage` and the preview dialog also give the control only to images.
- The link is an icon control with the Download control's 32 px style, left of Download. The preview dialog puts its open link before its download control, and the tile caption stays one row at 390 px.
- The link is an anchor to the inline handle URL with `target="_blank"` and `rel="noopener"`, not a click handler that makes a blob URL. The tile already shows a same-origin handle URL, so the browser can open it directly; the preview dialog does the same.
- The link shows also when the image reports a load error, as Download does. The caption lies outside the image view and holds no failed state.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #379335: Independent refinement-review findings resolved. Criterion 4 overclaimed the full-view trigger; fixed: it now names only the Download link and caption that the existing MessageFiles render test asserts (the FileImage trigger is tested separately and this change does not touch it). Criterion 6 named the wrong README location; fixed: it now names the **Files.** paragraph under Messages to the user in `extensions/messages/README.md`. The review flagged the final code-review criterion as a process step: no change, the refine-task skill requires it for every task that changes source, and the landing audit checks it (criterion 7). The review called the Inbox question pane criterion redundant because the tile is shared: no change, it is a fast test that fails before the change and proves the tile in the pane where the user saw the missing control. Documentation check: no lasting design decision comes from this task; the file-route exception for a new tab is already in `docs/architecture/patterns.md`. The one document made false is `extensions/messages/README.md`, which is in the Files list and checked by criterion 6.

Draft 1 (unapproved), #379335

### Problem

An image that an agent attaches with `files` on `report_user` or `ask_user` shows as a media tile in the message bubble and in the Inbox question pane. The tile shows the image from its handle URL, opens the full view on a click, and has a Download control. It has no control to open the image in a new browser tab. Other image views have that control: a tool result image and a forwarded image show `Open the image in a new tab` through `ToolImage` in `web/src/components/ai/tool.tsx`, and the file preview dialog header has the same link beside its download control.

**Why:** the user's words for the tile: "Add the link beside Download on the tile." Success: an image media tile has a link that opens the image alone in a new browser tab.

### Outcome

An image media tile shows an `Open the image in a new tab` link beside its Download control. The link opens the image from its inline handle URL in a new tab.

### Approach

`MediaTile` in `extensions/messages/files.tsx` adds one anchor link in the tile's caption, left of the existing download anchor. The link copies the file preview dialog's link (`extensions/file-preview/preview.tsx`): `href` is `fileUrl(handle)` (the inline URL `/api/files/<handle>`), `target="_blank"`, `rel="noopener"`, `aria-label` and `title` `Open the image in a new tab`, with `SquareArrowOutUpRightIcon` at 14 px. Its class is the download anchor's 32 px icon control class, so it matches Download and keeps the caption row unchanged. The link shows only for `kind === 'image'`, not for a video tile or a file row. It renders with the caption for the whole life of the tile, also when the image reports a load error, as Download does.

The core file route serves the inline URL, and the browser shows the image alone in the new tab at its own size. This is the file-route exception already recorded in `docs/architecture/patterns.md`: the link fetches no route itself and adds no action, document or stored value. `MediaTile` is the tile of both the message bubble and the Inbox question pane, so both get the link from this one change.

The approved look is in the refinement mocks: [image tile with the open link, desktop](../assets/ULT-202/media-tile-open-link-desktop.png) and [at 390 px](../assets/ULT-202/media-tile-open-link-phone.png). Before approval the files are in `/home/node/refine/ULT-202/`. In the mock the image tile shows the open link left of Download, the video tile shows Download only, and the file row keeps its checked Download control.

### Scope

**Size:** small change. One module, `extensions/messages`. The work adds one control to one component and keeps its existing look.

**Non-goals:**
- Do not add the link to a video media tile. The control is for images, as in `ToolImage` and the file preview dialog.
- Do not add the link to a file row.
- Do not change the Download control, the checked download of a file row, the full-view dialog, the shared `FileImage` or the file route.
- Do not change tool result images, forwarded images or the file preview dialog.
- Do not add a blob conversion, a new action, a document or a stored value.

**Files:** `extensions/messages/` (the media tile component, README and tests). No other folder.

**Related tasks:**
- ULT-193.3 Let an agent send files to the user: it added the media tile, its caption and its download link.
- ULT-121 Open an image in a new tab from a button on it: it set the `Open the image in a new tab` label and the corner control of `ToolImage`.

### Choices I made

- The link shows on image media tiles only, not on video media tiles or file rows. The task names an image media tile, and `ToolImage` and the preview dialog also give the control only to images.
- The link is an icon control with the Download control's 32 px style, left of Download. The preview dialog puts its open link before its download control, and the tile caption stays one row at 390 px.
- The link is an anchor to the inline handle URL with `target="_blank"` and `rel="noopener"`, not a click handler that makes a blob URL. The tile already shows a same-origin handle URL, so the browser can open it directly; the preview dialog does the same.
- The link shows also when the image reports a load error, as Download does. The caption lies outside the image view and holds no failed state.

### Acceptance criteria

1. An image media tile has a link labelled `Open the image in a new tab` in its caption next to its Download control; the link is an anchor to the image's inline URL `/api/files/<handle>` with `target="_blank"`, `rel="noopener"`, `title` `Open the image in a new tab` and the square arrow-up-right icon. Check: one fast test in `extensions/messages/test/web/` renders `MessageFiles` with a PNG image and finds both anchors in the tile caption, with the open link's `href`, `target`, `rel`, `title` and icon; it fails before the change.
2. An image tile in the Inbox question pane has the same open link. Check: one fast test in `extensions/inbox/test/web/` renders `QuestionPane` with a PNG image and finds the `Open the image in a new tab` anchor with `href="/api/files/<handle>"`; it fails before the change.
3. A video media tile and a file row show no open link, as today. Check: one fast regression test in `extensions/messages/test/web/` renders an MP4 video tile and a PDF file row and finds no `Open the image in a new tab` control; it passes before and after the change.
4. An image media tile keeps its existing Download link and caption: the link to `/api/files/<handle>?download=1` with the `download` attribute, and the name, type label and size. Check: the existing fast render test for `MessageFiles` with an image asserts the Download link's `href` and `download` attribute and the caption, and it passes unchanged on the base revision and after the change.
5. The image tile at desktop width and at 390 px matches the approved mock: the open link sits left of Download as the same 32 px icon control with a 14 px icon; the name, meta and controls stay in one caption row with nothing cut off; the video tile and the file row stay as in the mock. Check: screenshots of the branch's message files view at 1280 px and at 390 px next to the attached images `media-tile-open-link-desktop.png` and `media-tile-open-link-phone.png` (from `../assets/ULT-202/`), with each observation recorded in the task notes.
6. The **Files.** paragraph under Messages to the user in `extensions/messages/README.md` describes the image tile controls: it names the `Open the image in a new tab` link beside Download and says the link opens the inline handle URL in a new tab. Check: read that paragraph and confirm it names the link, its place beside Download and its inline URL.
7. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

One round of the independent `refinement-review` agent on this draft in #379335. It found no finding that changes what gets built and no documentation gap.

- Criterion 4 overclaimed: the existing `MessageFiles` render test does not assert the full-view trigger on the image; the shared `FileImage` test asserts its own trigger, and this change does not touch `FileImage`. Fixed: criterion 4 now names only the Download link and caption that the render test asserts.
- Criterion 6 pointed to "the Files section" of `extensions/messages/README.md`; that heading lists the source files at the end of the README. Fixed: criterion 6 now names the **Files.** paragraph under Messages to the user.
- The review flagged the final code-review criterion as a process step rather than behavior. No change: the `refine-task` skill requires this exact criterion for every task that changes source, and the landing audit checks it.
- The review called the Inbox question pane criterion acceptable but redundant because `MediaTile` is shared. No change: it is a fast test that fails before the change, and it proves the shared tile shows the link in the pane where the user saw the missing control.

Documentation check: no lasting design decision comes from this task. The file-route exception for a new tab is already in `docs/architecture/patterns.md`, and the preview dialog's link is described in `extensions/file-preview/README.md`. The one document the change makes false is the **Files.** paragraph of `extensions/messages/README.md`; it is in the Files list (`extensions/messages/`) and criterion 6 checks it.

Approved by the user on 2026-12-26 in #379335. The approved draft is Draft 1 (unapproved), #379335. The approved plan and criteria are the task fields, not the draft notes. The user chose Approve and request implementation.

Rejected approaches: none.

Refinement review outcome for Draft 1 (independent refinement-review, #379335): criterion 4 overclaimed the full-view trigger; fixed to name only the Download link and caption that the existing `MessageFiles` render test asserts. Criterion 6 named the wrong README location; fixed to name the **Files.** paragraph under Messages to the user. The final code-review criterion was flagged as a process step; kept because the refine-task skill requires it for every task that changes source, and the landing audit checks it (criterion 7). The Inbox question pane criterion was flagged as acceptable but redundant; kept as a fast test that fails before the change (criterion 2). No documentation gap; the file-route exception for a new tab is already in `docs/architecture/patterns.md`. The user's note "Show me a mock" is answered by the attached approved visuals `../assets/ULT-202/media-tile-open-link-desktop.png` and `../assets/ULT-202/media-tile-open-link-phone.png`.
<!-- SECTION:NOTES:END -->

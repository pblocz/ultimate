---
id: ULT-185
title: Show a link to an image file as an image in the conversation
status: To implement
assignee: []
created_date: '2026-12-19T23:49:04Z'
updated_date: '2026-12-20T02:09:14Z'
labels: []
milestone: m-6
dependencies: []
type: enhancement
ordinal: 222000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create another follow up task to add image support, so if the link is an image, it should just show as a normal image sent by the agent."

Today the file preview in `extensions/files` makes a code span that names a file into a clickable path. A click opens the preview dialog, which reads the path with the `read` action and shows its text. For an image the action answers `{ state: 'binary', path, size }`, and the dialog shows the one line that the file is not text, with its size. The `extensions/files/README.md` says: "Images, PDFs and other files that are not text get the one line and nothing more; rendering them is a later iteration."
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The read action answers a file whose bytes are PNG, JPEG, WebP or GIF with the image's base64 data, its MIME type, its size and the path as given. Check: one fast test over the real read action with a temporary file of each of the four types: each answer holds that file's bytes as base64, its own MIME type, its size and the path.
- [ ] #2 The read decides by content, not by name: an image file with a `.txt` name answers with image data, and a text file with a `.png` name answers with its text. Check: one fast test over the read action with those two temporary files: the first carries image data and the second has the text state.
- [ ] #3 An image of exactly 32 MiB answers with its data, and an image one byte larger carries its size and no data. Check: one fast test over the read action with a PNG of exactly 32 MiB and a PNG of 32 MiB + 1 byte: the first has the image data and the second has no data and the full size.
- [ ] #4 A file whose bytes are neither text nor one of the four image types answers with its size and no image data, as today. Check: one fast test over the read action with temporary files of bytes that are not text (a NUL byte, and bytes that are not UTF-8): each answer names the size and carries no image data.
- [ ] #5 The preview panel draws the image for an image answer: an `<img>` whose `src` is a data URL of the image's MIME type and base64 bytes, the header naming the path and the size, and a control labelled `Open the image in a new tab`. Check: one fast render test of the panel with an image answer: the markup has that `src`, the path, the size, the control's label, and neither `Not a text file` nor a text block.
- [ ] #6 The panel for an image above the cap shows the line `Image larger than 32 MB`, with the path and the size in the header and no image element and no open-in-a-new-tab control. Check: one fast render test of the panel with the over-cap answer.
- [ ] #7 A click on the clickable path in a message, and on the path of a read card, opens the dialog with the image that the read answers for that path. Check: one fast test in `extensions/files/test/web/` with the fake hooks that `preview-control.test.ts` uses: pressing the inline-code path and the card's path, with an image answer, renders the dialog with the image's `<img>`.
- [ ] #8 The panel of a text answer keeps the text with line numbers, line count, size and copy control, and the panel of a binary answer that is not an image keeps `Not a text file · <size>`. Check: the panel render tests in `extensions/files/test/web/path.test.ts` for the text state and the binary state pass unchanged on the base revision and after the change.
- [ ] #9 The `Open the image in a new tab` control opens a blob of the image's own bytes and type in a new tab. Check: one fast test in `extensions/files/test/web/` that presses that control with `window.open` and `URL.createObjectURL` stubbed: the blob has the image's MIME type and bytes, and `window.open` gets its URL.
- [ ] #10 In a preview of this branch, a click on a path to an image in an agent's message, on the path of a read card for an image, and on a path to an image above the cap, each opens the dialog with that file's image or over-cap line. The dialog matches the approved mock at desktop width and at phone width; Escape and a click outside close it and the path has the focus again; the page console holds no error. Check: preview observation of this branch; click the paths, compare the dialog with `the-image-dialog.png`, press Escape and click outside, and read the console.
- [ ] #11 `extensions/files/README.md` records the image answer, the four image types decided by content, the 32 MiB cap with the `Image larger than 32 MB` line, the open-in-a-new-tab control, and that only the clickable path opens an image while Markdown links and images stay out. Check: observation of `extensions/files/README.md`; each of those facts is stated there.
- [ ] #12 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A conversation's links to files open the preview dialog that ULT-19 added. A click on a path in an agent's message, or on the path of a read, write or edit tool card, reads the file and shows its text. When the file is a picture, such as a screenshot or a diagram, the dialog answers `Not a text file · 482 KB` and shows nothing else. The reader must open the picture in another application to see it.

**Why:** the user's words: "create another follow up task to add image support, so if the link is an image, it should just show as a normal image sent by the agent." Success: a click on a link to an image shows the image in the dialog, as a click on an image sent in the conversation does. `extensions/files/README.md` records rendering images as a later iteration.

### Outcome

A click on a clickable path to an image file opens the preview dialog with the image in it, in place of the line that says the file is not text.

### Approach

`extensions/files` owns the preview. Its user-only `read` action already resolves the path against the conversation's folder, the project root and the project's `folders` setting, and decides the kind of file from its bytes. It gains an image answer: when the bytes are one of the four image types the app accepts (PNG, JPEG, WebP and GIF, `imageMimeTypes` in `shared/protocol.ts`) and the file is at most 32 MiB, the answer carries the image's base64 data and MIME type beside the path and the file's size. The content rule stays: bytes that decode as text still answer as text whatever the file's name, and any other bytes that are not one of the four image types answer as today.

The preview panel draws the image for that answer instead of the text block. The dialog keeps its header: the file icon, the path (or the card's shortened label), the file's size and the close control. An image within the cap also gets an `Open the image in a new tab` control in the header, as an image in a tool result has (`ToolImage` in `web/src/components/ai/tool.tsx`): it opens a blob of the image's own bytes and type in a new tab. The dialog hugs the image, up to 94% of the window width and the window's height; a larger image scales down with its aspect ratio kept and a small image shows at its own size. A path on a read, write or edit card opens the same dialog with the same image.

`extensions/files/README.md` records the image answer, the cap and its one line, the new-tab control, and that only the clickable path opens an image.

![The preview dialog of an image: desktop width, phone width, and an image larger than 32 MB](../assets/ULT-185/the-image-dialog.png)

### Scope

**Size:** small change, one branch, `extensions/files`.

**Non-goals:**
- Do not show the image in place of the path in the message; the path stays clickable and the dialog shows the image on a click.
- Do not make Markdown links `[text](path)` or Markdown image syntax `![alt](path)` open the preview; only the clickable path that ULT-19 built opens it.
- Do not render SVG, PDFs, archives or other files that are neither one of the four image types nor text; they keep the `Not a text file` line.
- Do not add copy, zoom or resize controls to the dialog, and do not change the text preview.
- Do not change how images in tool results, forwarded messages or attachments show.
- Do not add a setting, command or key binding.

**Files:**
- `extensions/files/`: the read action, the preview dialog, the image cap, `README.md` and its tests.

### Decisions

1. Where the image shows: the path stays a clickable path, and a click opens the preview dialog with the image in it. Rejected: replacing the path with the image in the message, because the user chose the dialog (message 3295). [user]
2. Which links open the image: only the clickable path that ULT-19 built, in a message and on a read, write or edit card. Rejected: Markdown links to local files and Markdown image syntax, because the user kept the scope to the clickable path (message 3297). [user]
3. How the dialog gets the image's bytes: through the read action's answer as base64 JSON, as the app's other images reach the page. Rejected: an image URL served by the web channel, because the browser would stream the file from disk but the app needs a new core route in `web` and a change to the Action rule in `docs/architecture/patterns.md` (message 3305). [user]
4. The cap on an image the preview shows: 32 MiB, the user's words: "set the limit to 32mb". [user]

### Choices I made

- The four image types are `imageMimeTypes`: PNG, JPEG, WebP and GIF, decided by the file's bytes and not its name. An SVG file decodes as text and shows its source as today, and other binary files keep `Not a text file`: the app's new-tab control and its image inputs accept these four only, and a blob of another type, such as SVG, could run script in the app's origin.
- Above the cap, the image is not sent to the page: the dialog shows the line `Image larger than 32 MB`, the header names its size, and there is no open-in-a-new-tab control. `extensions/files/limits.ts` holds the cap as its own value; no existing constant is used, because the app's image limit `maxImageBytes` (2 MiB) is for images sent to a model, and the preview does not go through a model.
- The image answer carries the image's base64 data, its MIME type, the file's size and the path as given; the action stays user-only.
- The open-in-a-new-tab control sits in the header beside the close control, as the mock shows.
- The image has no copy control, and a click on the image does nothing.
- A read card stands for the three cards in the checks: read, write and edit share one path control, which `extensions/coding-tools/test/web/file-header.test.ts` already proves for all three.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #339810.

Decision (user): when an agent's message names an image file, the path stays a clickable path and a click opens the preview dialog, which shows the image instead of the line `Not a text file · size`. The reader sees the image after a click, not in place of the path. The user picked option B on the mock `/home/node/refine/ULT-185/the-image-in-message.png` (message 3295). Rejected: replacing the path with the image inline in the message (option A), where the thumbnail takes the path's place as a tool result shows one.

Refinement in progress, #339810.

Decision (user): the task covers only the clickable path that ULT-19 built (an inline code span shaped like a file path in a message, and the path on a read/write/edit tool card). Markdown links `[text](path)` and Markdown image syntax `![alt](path)` stay out (message 3297). Rejected: Markdown links to local files as a click target, and Markdown image syntax, because the user chose the clickable path only.

Refinement in progress, #339810.

Review findings of Draft 1, resolved:

1. (minor) No fast test connected a click on a path to the image dialog. Draft fix: new criterion 7; a fast test with the fake hooks of `preview-control.test.ts` presses the inline-code path and the card path with an image answer and asserts the dialog draws the image. The preview observation (criterion 10) stays for the real file, the look, focus and the console.
2. (minor) The text-preview criterion named panel render tests but said "a clicked path". Draft fix: criterion 8 is about the panel's content for the text and binary states only; the click is proved by criteria 7 and 10.
3. (the user at first, answered by the code and README) Whether a PDF whose bytes are valid UTF-8 text is text or binary. `extensions/files/README.md` says the bytes decide, not the name: bytes that decode as UTF-8 with no NUL are text. Draft fix: criterion 4 names files whose bytes are not text (a NUL byte and bytes that are not UTF-8), not PDFs, and the Approach states the content rule stays.

Refinement in progress, #339810.

Draft 1 (unapproved), #339810

### Problem

A conversation's links to files open the preview dialog that ULT-19 added. A click on a path in an agent's message, or on the path of a read, write or edit tool card, reads the file and shows its text. When the file is a picture, such as a screenshot or a diagram, the dialog answers `Not a text file · 482 KB` and shows nothing else. The reader must open the picture in another application to see it.

**Why:** the user's words: "create another follow up task to add image support, so if the link is an image, it should just show as a normal image sent by the agent." Success: a click on a link to an image shows the image in the dialog, as a click on an image sent in the conversation does. `extensions/files/README.md` records rendering images as a later iteration.

### Outcome

A click on a clickable path to an image file opens the preview dialog with the image in it, in place of the line that says the file is not text.

### Approach

`extensions/files` owns the preview. Its user-only `read` action already resolves the path against the conversation's folder, the project root and the project's `folders` setting, and decides the kind of file from its bytes. It gains an image answer: when the bytes are one of the four image types the app accepts (PNG, JPEG, WebP and GIF, `imageMimeTypes` in `shared/protocol.ts`) and the file is at most 2 MiB, the answer carries the image's base64 data and MIME type beside the path and the file's size. The content rule stays: bytes that decode as text still answer as text whatever the file's name, and any other bytes that are not one of the four image types answer as today.

The preview panel draws the image for that answer instead of the text block. The dialog keeps its header: the file icon, the path (or the card's shortened label), the file's size and the close control. An image within the cap also gets an `Open the image in a new tab` control in the header, as an image in a tool result has (`ToolImage` in `web/src/components/ai/tool.tsx`): it opens a blob of the image's own bytes and type in a new tab. The dialog hugs the image, up to 94% of the window width and the window's height; a larger image scales down with its aspect ratio kept and a small image shows at its own size. A path on a read, write or edit card opens the same dialog with the same image.

`extensions/files/README.md` records the image answer, the cap and its one line, the new-tab control, and that only the clickable path opens an image.

![The preview dialog of an image: desktop width, phone width, and an image larger than 2 MB](../assets/ult-185/the-image-dialog.png)

### Scope

**Size:** small change, one branch, `extensions/files`.

**Non-goals:**
- Do not show the image in place of the path in the message; the path stays clickable and the dialog shows the image on a click.
- Do not make Markdown links `[text](path)` or Markdown image syntax `![alt](path)` open the preview; only the clickable path that ULT-19 built opens it.
- Do not render SVG, PDFs, archives or other files that are neither one of the four image types nor text; they keep the `Not a text file` line.
- Do not add copy, zoom or resize controls to the dialog, and do not change the text preview.
- Do not change how images in tool results, forwarded messages or attachments show.
- Do not add a setting, command or key binding.

**Files:**
- `extensions/files/`: the read action, the preview dialog, the image cap, `README.md` and its tests.

### Decisions

1. Where the image shows: the path stays a clickable path, and a click opens the preview dialog with the image in it. Rejected: replacing the path with the image in the message, because the user chose the dialog (message 3295). [user]
2. Which links open the image: only the clickable path that ULT-19 built, in a message and on a read, write or edit card. Rejected: Markdown links to local files and Markdown image syntax, because the user kept the scope to the clickable path (message 3297). [user]

### Choices I made

- The four image types are `imageMimeTypes`: PNG, JPEG, WebP and GIF, decided by the file's bytes and not its name. An SVG file decodes as text and shows its source as today, and other binary files keep `Not a text file`: the app's new-tab control and its image inputs accept these four only, and a blob of another type, such as SVG, could run script in the app's origin.
- The cap is 2 MiB, the app's image limit (`maxImageBytes`). An image above it is not sent to the page: the dialog shows the line `Image larger than 2 MB`, the header names its size, and there is no open-in-a-new-tab control.
- The image answer carries the image's base64 data, its MIME type, the file's size and the path as given; the action stays user-only.
- The open-in-a-new-tab control sits in the header beside the close control, as the mock shows.
- The image has no copy control, and a click on the image does nothing.
- A read card stands for the three cards in the checks: read, write and edit share one path control, which `extensions/coding-tools/test/web/file-header.test.ts` already proves for all three.

### Acceptance criteria

1. The read action answers a file whose bytes are PNG, JPEG, WebP or GIF with the image's base64 data, its MIME type, its size and the path as given. Check: one fast test over the real read action with a temporary file of each of the four types: each answer holds that file's bytes as base64, its own MIME type, its size and the path.
2. The read decides by content, not by name: an image file with a `.txt` name answers with image data, and a text file with a `.png` name answers with its text. Check: one fast test over the read action with those two temporary files: the first carries image data and the second has the text state.
3. An image of exactly 2 MiB answers with its data, and an image one byte larger carries its size and no data. Check: one fast test over the read action with a PNG of exactly 2 MiB and a PNG of 2 MiB + 1 byte: the first has the image data and the second has no data and the full size.
4. A file whose bytes are neither text nor one of the four image types answers with its size and no image data, as today. Check: one fast test over the read action with temporary files of bytes that are not text (a NUL byte, and bytes that are not UTF-8): each answer names the size and carries no image data.
5. The preview panel draws the image for an image answer: an `<img>` whose `src` is a data URL of the image's MIME type and base64 bytes, the header naming the path and the size, and a control labelled `Open the image in a new tab`. Check: one fast render test of the panel with an image answer: the markup has that `src`, the path, the size, the control's label, and neither `Not a text file` nor a text block.
6. The panel for an image above the cap shows the line `Image larger than 2 MB`, with the path and the size in the header and no image element and no open-in-a-new-tab control. Check: one fast render test of the panel with the over-cap answer.
7. A click on the clickable path in a message, and on the path of a read card, opens the dialog with the image that the read answers for that path. Check: one fast test in `extensions/files/test/web/` with the fake hooks that `preview-control.test.ts` uses: pressing the inline-code path and the card's path, with an image answer, renders the dialog with the image's `<img>`.
8. The panel of a text answer keeps the text with line numbers, line count, size and copy control, and the panel of a binary answer that is not an image keeps `Not a text file · <size>`. Check: the panel render tests in `extensions/files/test/web/path.test.ts` for the text state and the binary state pass unchanged on the base revision and after the change.
9. The `Open the image in a new tab` control opens a blob of the image's own bytes and type in a new tab. Check: one fast test in `extensions/files/test/web/` that presses that control with `window.open` and `URL.createObjectURL` stubbed: the blob has the image's MIME type and bytes, and `window.open` gets its URL.
10. In a preview of this branch, a click on a path to an image in an agent's message, on the path of a read card for an image, and on a path to an image above the cap, each opens the dialog with that file's image or over-cap line. The dialog matches the approved mock at desktop width and at phone width; Escape and a click outside close it and the path has the focus again; the page console holds no error. Check: preview observation of this branch; click the paths, compare the dialog with `the-image-dialog.png`, press Escape and click outside, and read the console.
11. `extensions/files/README.md` records the image answer, the four image types decided by content, the 2 MiB cap with the `Image larger than 2 MB` line, the open-in-a-new-tab control, and that only the clickable path opens an image while Markdown links and images stay out. Check: observation of `extensions/files/README.md`; each of those facts is stated there.
12. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

## Refinement review

Independent review of Draft 1 by the `refinement-review` subagent, 3 findings, all resolved:

1. (minor) No fast test connected a click on a path to the image dialog; the draft included write and edit cards without a check. Fixed: new criterion 7 (fast test with the fake hooks of `preview-control.test.ts` presses the inline-code path and the card path with an image answer and asserts the dialog draws the image); Choice notes that the read, write and edit cards share one path control, proven for all three by `extensions/coding-tools/test/web/file-header.test.ts`. The preview observation (criterion 10) stays for the real file, the look, focus and the console.
2. (minor) The text-preview criterion named panel render tests but said "a clicked path". Fixed: criterion 8 covers the panel's content for the text and binary states only; the click is proved by criteria 7 and 10.
3. (answered by the code and README) Whether a PDF whose bytes are valid UTF-8 text is text or binary. `extensions/files/README.md` says the bytes decide, not the name. Fixed: criterion 4 names files whose bytes are not text (a NUL byte and bytes that are not UTF-8) instead of PDFs, and the Approach states the content rule stays.

Final criteria check: every changed behavior has a fast test that fails before the change and passes after it (criteria 1, 2, 3, 5, 6, 7, 9); the preserved behavior has regression tests that pass before and after (criterion 8) and one read regression (criterion 4); the look, focus, real reading and console are one preview observation that the branch can take before submission (criterion 10); the document is an observation (criterion 11); the review criterion is standard (12). No criterion is a post-landing check. No e2e test is planned: the fast tests prove the action, the panel and the controls, and the preview covers the look and the real file; the project's e2e suite is for real processes and restarts.

Documentation check: the only document that becomes false is `extensions/files/README.md` ("Images, PDFs and other files that are not text get the one line and nothing more; rendering them is a later iteration"), which is in the Files list with criterion 11. No pattern, boundary, dependency rule or setting changes, so no design document and no settings key changes. Nothing to land from this refinement branch.

Milestone proposal for the approval card: `m-6 Conversation improvements`, as ULT-19 (the file preview it extends) holds. Dependencies: none. Follow-up tasks: none.

Refinement in progress, #339810.

Decision (user): the preview gets the image's bytes through the read action's answer as base64 JSON (message 3305). Rejected: an image URL served by the web channel, because the app has no HTTP route for local file bytes, and the Action rule in `docs/architecture/patterns.md` says the browser does not fetch its own server routes. The user asked why the image does not come as an `<img>` URL; the answer is in the pattern rule and that all app images reach the page as base64.

Decision (user): the cap on an image the preview shows is 32 MiB, the user's words: "set the limit to 32mb". The line above the cap reads `Image larger than 32 MB`. This replaces the earlier draft choice of 2 MiB from `maxImageBytes` and the 8 MiB option detail: the preview does not go through a model, so `maxImageBytes` does not apply; the cap only stops a click on a path to a very large file from loading all of it into the page. The 32 MiB value is in no constant of the app, so `extensions/files/limits.ts` holds its own value.

Refinement in progress, #339810.

Draft 2 (unapproved), #339810

### Problem

A conversation's links to files open the preview dialog that ULT-19 added. A click on a path in an agent's message, or on the path of a read, write or edit tool card, reads the file and shows its text. When the file is a picture, such as a screenshot or a diagram, the dialog answers `Not a text file · 482 KB` and shows nothing else. The reader must open the picture in another application to see it.

**Why:** the user's words: "create another follow up task to add image support, so if the link is an image, it should just show as a normal image sent by the agent." Success: a click on a link to an image shows the image in the dialog, as a click on an image sent in the conversation does. `extensions/files/README.md` records rendering images as a later iteration.

### Outcome

A click on a clickable path to an image file opens the preview dialog with the image in it, in place of the line that says the file is not text.

### Approach

`extensions/files` owns the preview. Its user-only `read` action already resolves the path against the conversation's folder, the project root and the project's `folders` setting, and decides the kind of file from its bytes. It gains an image answer: when the bytes are one of the four image types the app accepts (PNG, JPEG, WebP and GIF, `imageMimeTypes` in `shared/protocol.ts`) and the file is at most 32 MiB, the answer carries the image's base64 data and MIME type beside the path and the file's size. The content rule stays: bytes that decode as text still answer as text whatever the file's name, and any other bytes that are not one of the four image types answer as today.

The preview panel draws the image for that answer instead of the text block. The dialog keeps its header: the file icon, the path (or the card's shortened label), the file's size and the close control. An image within the cap also gets an `Open the image in a new tab` control in the header, as an image in a tool result has (`ToolImage` in `web/src/components/ai/tool.tsx`): it opens a blob of the image's own bytes and type in a new tab. The dialog hugs the image, up to 94% of the window width and the window's height; a larger image scales down with its aspect ratio kept and a small image shows at its own size. A path on a read, write or edit card opens the same dialog with the same image.

`extensions/files/README.md` records the image answer, the cap and its one line, the new-tab control, and that only the clickable path opens an image.

![The preview dialog of an image: desktop width, phone width, and an image larger than 32 MB](../assets/ult-185/the-image-dialog.png)

### Scope

**Size:** small change, one branch, `extensions/files`.

**Non-goals:**
- Do not show the image in place of the path in the message; the path stays clickable and the dialog shows the image on a click.
- Do not make Markdown links `[text](path)` or Markdown image syntax `![alt](path)` open the preview; only the clickable path that ULT-19 built opens it.
- Do not render SVG, PDFs, archives or other files that are neither one of the four image types nor text; they keep the `Not a text file` line.
- Do not add copy, zoom or resize controls to the dialog, and do not change the text preview.
- Do not change how images in tool results, forwarded messages or attachments show.
- Do not add a setting, command or key binding.

**Files:**
- `extensions/files/`: the read action, the preview dialog, the image cap, `README.md` and its tests.

### Decisions

1. Where the image shows: the path stays a clickable path, and a click opens the preview dialog with the image in it. Rejected: replacing the path with the image in the message, because the user chose the dialog (message 3295). [user]
2. Which links open the image: only the clickable path that ULT-19 built, in a message and on a read, write or edit card. Rejected: Markdown links to local files and Markdown image syntax, because the user kept the scope to the clickable path (message 3297). [user]
3. How the dialog gets the image's bytes: through the read action's answer as base64 JSON, as the app's other images reach the page. Rejected: an image URL served by the web channel, because the browser would stream the file from disk but the app needs a new core route in `web` and a change to the Action rule in `docs/architecture/patterns.md` (message 3305). [user]
4. The cap on an image the preview shows: 32 MiB, the user's words: "set the limit to 32mb". [user]

### Choices I made

- The four image types are `imageMimeTypes`: PNG, JPEG, WebP and GIF, decided by the file's bytes and not its name. An SVG file decodes as text and shows its source as today, and other binary files keep `Not a text file`: the app's new-tab control and its image inputs accept these four only, and a blob of another type, such as SVG, could run script in the app's origin.
- Above the cap, the image is not sent to the page: the dialog shows the line `Image larger than 32 MB`, the header names its size, and there is no open-in-a-new-tab control. `extensions/files/limits.ts` holds the cap as its own value; no existing constant is used, because the app's image limit `maxImageBytes` (2 MiB) is for images sent to a model, and the preview does not go through a model.
- The image answer carries the image's base64 data, its MIME type, the file's size and the path as given; the action stays user-only.
- The open-in-a-new-tab control sits in the header beside the close control, as the mock shows.
- The image has no copy control, and a click on the image does nothing.
- A read card stands for the three cards in the checks: read, write and edit share one path control, which `extensions/coding-tools/test/web/file-header.test.ts` already proves for all three.

### Acceptance criteria

1. The read action answers a file whose bytes are PNG, JPEG, WebP or GIF with the image's base64 data, its MIME type, its size and the path as given. Check: one fast test over the real read action with a temporary file of each of the four types: each answer holds that file's bytes as base64, its own MIME type, its size and the path.
2. The read decides by content, not by name: an image file with a `.txt` name answers with image data, and a text file with a `.png` name answers with its text. Check: one fast test over the read action with those two temporary files: the first carries image data and the second has the text state.
3. An image of exactly 32 MiB answers with its data, and an image one byte larger carries its size and no data. Check: one fast test over the read action with a PNG of exactly 32 MiB and a PNG of 32 MiB + 1 byte: the first has the image data and the second has no data and the full size.
4. A file whose bytes are neither text nor one of the four image types answers with its size and no image data, as today. Check: one fast test over the read action with temporary files of bytes that are not text (a NUL byte, and bytes that are not UTF-8): each answer names the size and carries no image data.
5. The preview panel draws the image for an image answer: an `<img>` whose `src` is a data URL of the image's MIME type and base64 bytes, the header naming the path and the size, and a control labelled `Open the image in a new tab`. Check: one fast render test of the panel with an image answer: the markup has that `src`, the path, the size, the control's label, and neither `Not a text file` nor a text block.
6. The panel for an image above the cap shows the line `Image larger than 32 MB`, with the path and the size in the header and no image element and no open-in-a-new-tab control. Check: one fast render test of the panel with the over-cap answer.
7. A click on the clickable path in a message, and on the path of a read card, opens the dialog with the image that the read answers for that path. Check: one fast test in `extensions/files/test/web/` with the fake hooks that `preview-control.test.ts` uses: pressing the inline-code path and the card's path, with an image answer, renders the dialog with the image's `<img>`.
8. The panel of a text answer keeps the text with line numbers, line count, size and copy control, and the panel of a binary answer that is not an image keeps `Not a text file · <size>`. Check: the panel render tests in `extensions/files/test/web/path.test.ts` for the text state and the binary state pass unchanged on the base revision and after the change.
9. The `Open the image in a new tab` control opens a blob of the image's own bytes and type in a new tab. Check: one fast test in `extensions/files/test/web/` that presses that control with `window.open` and `URL.createObjectURL` stubbed: the blob has the image's MIME type and bytes, and `window.open` gets its URL.
10. In a preview of this branch, a click on a path to an image in an agent's message, on the path of a read card for an image, and on a path to an image above the cap, each opens the dialog with that file's image or over-cap line. The dialog matches the approved mock at desktop width and at phone width; Escape and a click outside close it and the path has the focus again; the page console holds no error. Check: preview observation of this branch; click the paths, compare the dialog with `the-image-dialog.png`, press Escape and click outside, and read the console.
11. `extensions/files/README.md` records the image answer, the four image types decided by content, the 32 MiB cap with the `Image larger than 32 MB` line, the open-in-a-new-tab control, and that only the clickable path opens an image while Markdown links and images stay out. Check: observation of `extensions/files/README.md`; each of those facts is stated there.
12. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

## Refinement review

Independent review of Draft 1 by the `refinement-review` subagent, 3 findings, all resolved:

1. (minor) No fast test connected a click on a path to the image dialog; the draft included write and edit cards without a check. Fixed: criterion 7 (fast test with the fake hooks of `preview-control.test.ts` presses the inline-code path and the card path with an image answer and asserts the dialog draws the image); Choice notes that the read, write and edit cards share one path control, proven for all three by `extensions/coding-tools/test/web/file-header.test.ts`. The preview observation (criterion 10) stays for the real file, the look, focus and the console.
2. (minor) The text-preview criterion named panel render tests but said "a clicked path". Fixed: criterion 8 covers the panel's content for the text and binary states only; the click is proved by criteria 7 and 10.
3. (answered by the code and README) Whether a PDF whose bytes are valid UTF-8 text is text or binary. `extensions/files/README.md` says the bytes decide, not the name. Fixed: criterion 4 names files whose bytes are not text (a NUL byte and bytes that are not UTF-8) instead of PDFs, and the Approach states the content rule stays.

Draft 2 changes since Draft 1: the cap is 32 MiB (the user's value, "set the limit to 32mb") with the line `Image larger than 32 MB`; the delivery decision is recorded as Decision 3 (base64 in the read action's answer; the image URL rejected); the mock is updated to 32 MB. The scope, files and criteria count did not change, so the review was not rerun. The final criteria check and the documentation check hold as in Draft 1: every changed behavior has a fast test that fails before and passes after, the preserved behavior has regression tests (criterion 8) and one read regression (criterion 4), the look, focus, real file and console are one preview observation the branch can take before submission (criterion 10), the document is an observation (criterion 11), and the review criterion is standard (12). No criterion is a post-landing check and no e2e test is planned.

Documentation check: the only document that becomes false is `extensions/files/README.md` ("Images, PDFs and other files that are not text get the one line and nothing more; rendering them is a later iteration"), which is in the Files list with criterion 11. No pattern, boundary, dependency rule or setting changes. Nothing to land from this refinement branch.

Milestone proposal for the approval card: `m-6 Conversation improvements`, as ULT-19 holds. Dependencies: none. Follow-up tasks: none.

Approved by the user on 2026-12-20 in #339810. Draft: Draft 2 (unapproved), #339810. The user chose Approve and request implementation (message 3307). Milestone m-6 Conversation improvements, as proposed. No dependencies.

Rejected: replacing the path with the image inline in the message, because the user chose the preview dialog on a click (message 3295).
Rejected: Markdown links to local files and Markdown image syntax, because the user kept the scope to the clickable path that ULT-19 built (message 3297).
Rejected: an image URL served by the web channel, because the browser would stream the file from disk but the app needs a new core route in `web` and a change to the Action rule in `docs/architecture/patterns.md` (message 3305).
Rejected: the 2 MiB cap from `maxImageBytes` and the 8 MiB value, replaced by the user's 32 MiB.

Refinement review outcome for Draft 2 (independent review of Draft 1 by `refinement-review`, 3 findings, all resolved; the scope did not change so the review was not rerun):
1. (minor) No fast test connected a click on a path to the image dialog; write and edit cards were named without a check. Fixed: criterion 7 (fast test with the fake hooks of `preview-control.test.ts` presses the inline-code path and the card path with an image answer and asserts the dialog draws the image); Choice notes that the read, write and edit cards share one path control, proven for all three by `extensions/coding-tools/test/web/file-header.test.ts`.
2. (minor) The text-preview criterion named panel render tests but said "a clicked path". Fixed: criterion 8 covers the panel's content for the text and binary states only; the click is proved by criteria 7 and 10.
3. (answered by the code and README) Whether a PDF whose bytes are valid UTF-8 text is text or binary. `extensions/files/README.md` says the bytes decide, not the name. Fixed: criterion 4 names files whose bytes are not text (a NUL byte and bytes that are not UTF-8) instead of PDFs, and the Approach states the content rule stays.

Documentation check: the only document that becomes false is `extensions/files/README.md` ("Images, PDFs and other files that are not text get the one line and nothing more; rendering them is a later iteration"), which is in the Files list with criterion 11. No pattern, boundary, dependency rule or setting changes. Nothing landed from the refinement branch. No follow-up tasks.
<!-- SECTION:NOTES:END -->

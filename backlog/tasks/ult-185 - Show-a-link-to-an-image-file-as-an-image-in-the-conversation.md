---
id: ULT-185
title: Show a link to an image file as an image in the conversation
status: Done
assignee: []
created_date: '2026-12-19T23:49:04Z'
updated_date: '2026-12-20T02:54:09Z'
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
- [x] #1 The read action answers a file whose bytes are PNG, JPEG, WebP or GIF with the image's base64 data, its MIME type, its size and the path as given. Check: one fast test over the real read action with a temporary file of each of the four types: each answer holds that file's bytes as base64, its own MIME type, its size and the path.
- [x] #2 The read decides by content, not by name: an image file with a `.txt` name answers with image data, and a text file with a `.png` name answers with its text. Check: one fast test over the read action with those two temporary files: the first carries image data and the second has the text state.
- [x] #3 An image of exactly 32 MiB answers with its data, and an image one byte larger carries its size and no data. Check: one fast test over the read action with a PNG of exactly 32 MiB and a PNG of 32 MiB + 1 byte: the first has the image data and the second has no data and the full size.
- [x] #4 A file whose bytes are neither text nor one of the four image types answers with its size and no image data, as today. Check: one fast test over the read action with temporary files of bytes that are not text (a NUL byte, and bytes that are not UTF-8): each answer names the size and carries no image data.
- [x] #5 The preview panel draws the image for an image answer: an `<img>` whose `src` is a data URL of the image's MIME type and base64 bytes, the header naming the path and the size, and a control labelled `Open the image in a new tab`. Check: one fast render test of the panel with an image answer: the markup has that `src`, the path, the size, the control's label, and neither `Not a text file` nor a text block.
- [x] #6 The panel for an image above the cap shows the line `Image larger than 32 MB`, with the path and the size in the header and no image element and no open-in-a-new-tab control. Check: one fast render test of the panel with the over-cap answer.
- [x] #7 A click on the clickable path in a message, and on the path of a read card, opens the dialog with the image that the read answers for that path. Check: one fast test in `extensions/files/test/web/` with the fake hooks that `preview-control.test.ts` uses: pressing the inline-code path and the card's path, with an image answer, renders the dialog with the image's `<img>`.
- [x] #8 The panel of a text answer keeps the text with line numbers, line count, size and copy control, and the panel of a binary answer that is not an image keeps `Not a text file · <size>`. Check: the panel render tests in `extensions/files/test/web/path.test.ts` for the text state and the binary state pass unchanged on the base revision and after the change.
- [x] #9 The `Open the image in a new tab` control opens a blob of the image's own bytes and type in a new tab. Check: one fast test in `extensions/files/test/web/` that presses that control with `window.open` and `URL.createObjectURL` stubbed: the blob has the image's MIME type and bytes, and `window.open` gets its URL.
- [x] #10 In a preview of this branch, a click on a path to an image in an agent's message, on the path of a read card for an image, and on a path to an image above the cap, each opens the dialog with that file's image or over-cap line. The dialog matches the approved mock at desktop width and at phone width; Escape and a click outside close it and the path has the focus again; the page console holds no error. Check: preview observation of this branch; click the paths, compare the dialog with `the-image-dialog.png`, press Escape and click outside, and read the console.
- [x] #11 `extensions/files/README.md` records the image answer, the four image types decided by content, the 32 MiB cap with the `Image larger than 32 MB` line, the open-in-a-new-tab control, and that only the clickable path opens an image while Markdown links and images stay out. Check: observation of `extensions/files/README.md`; each of those facts is stated there.
- [x] #12 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

## Implementation, #340837

Branch `ultimate/2d418b-340837` on `/repo/src`, commits:
- `c09a250a5` Show image files in the preview dialog
- `87c3b2c58` Read image bytes in one read and cover the image dialog width
- `53983d273` Make the files README wording cover images in the preview

### What changed

- `extensions/files/limits.ts`: `MAX_IMAGE_BYTES = 32 * 1024 * 1024`.
- `extensions/files/refs.ts`: `FileRead` adds `{ state: 'image', path, data, mimeType, size }` and `{ state: 'image-large', path, size }`.
- `extensions/files/server.ts`: `imageMimeType` decides PNG, JPEG, WebP, GIF87a and GIF89a by signature after the text check, so a UTF-8 text file still answers text; `answer` answers `image` with base64 data up to 32 MiB, `image-large` with size above it, and keeps `binary` otherwise.
- `extensions/files/preview.tsx`: `PreviewBody` draws `<img src="data:<mime>;base64,<data>">` for `image`, the line `Image larger than 32 MB` for `image-large`, and an `Open the image in a new tab` header control (blob of its own type and bytes) for `image`; `PreviewDialog` reads once and gives an image dialog `w-max max-w-[94vw] max-h-[94vh]` so it hugs the image.
- `extensions/files/README.md`: documents the image answer, four types decided by content, 32 MiB cap and `Image larger than 32 MB`, open-in-a-new-tab control, only the clickable path opens an image and Markdown links/images stay out, and PDFs/archives/other files keep `Not a text file`.
- Tests in `extensions/files/test/files.test.ts`, `extensions/files/test/web/path.test.ts`, `extensions/files/test/web/preview-control.test.ts`.

Decision made in implementation: the over-cap state is named `image-large`; the plan named the answer's data and size but not the state name.

No drift from the approved scope or Files list: only files under `extensions/files/` changed.

### Acceptance criteria evidence

1. `files.test.ts` "answers an image by content with its base64 data, MIME type, size and path": temporary PNG, JPEG, WebP and GIF files (plus GIF87a) answer `state: 'image'` with exact bytes base64, own MIME type, size and path. Failed before implementation at c012bde9c with scaffold limits/refs and passed at c09a250a5; passes at 53983d273.
2. `files.test.ts` "decides an image by its bytes, not its name": PNG bytes in `picture.txt` answer image data; `plain text\n` in `notes.png` answers `state: 'text'`. Failed before implementation, passes after.
3. `files.test.ts` "answers an image of exactly 32 MiB, and an image one byte more with no data": asserts `MAX_IMAGE_BYTES === 32 * 1024 * 1024`; 32 MiB PNG answers image data; 32 MiB + 1 PNG answers `{ state: 'image-large', path, size }` with no data. Failed before implementation, passes after.
4. `files.test.ts` "answers bytes that are neither text nor an image with their size and no image data": NUL bytes, non-UTF-8 bytes and near-miss signatures answer `{ state: 'binary', path, size }` with no data. This regression passed in the pre-implementation run at c012bde9c and after the change.
5. `path.test.ts` "draws an image with its path, its size and a control to open it in a new tab": markup has `src="data:image/png;base64,..."`, the path, `482.0 KB`, `aria-label="Open the image in a new tab"`, no `Not a text file`, no `<pre`, no copy control. Failed before, passes after.
6. `path.test.ts` "says an image above the cap is too large, without drawing it or a new-tab control": `Image larger than 32 MB`, path, `32.0 MB`, no `<img`, no open-in-a-new-tab control. Failed before, passes after.
7. `preview-control.test.ts` "opens the dialog with the image for an inline-code path and for a card path": with the fake hooks `preview-control.test.ts` uses, pressing the inline-code path and the card path with an image answer renders the dialog with an `<img>` carrying the data URL. Failed before, passes after.
8. `path.test.ts` text and binary panel tests: at c012bde9c before changes, `pnpm test --run extensions/files/test/web/path.test.ts extensions/files/test/files.test.ts` passed 27 tests (13 path + 14 files); after the change `path.test.ts` passes 15 tests with the text test "shows a file with line numbers, its path, its line count, its size and a copy control" and the binary assertion `Not a text file · 482.0 KB` in "shows one line instead of text when the read has none" unchanged.
9. `preview-control.test.ts` "opens a blob of the image in a new tab from the header control": pressing the control with `URL.createObjectURL` spied and `window.open` stubbed calls `window.open('blob:the-image', '_blank', 'noopener')` and creates a Blob of type `image/png` with the image's bytes. Failed before, passes after.
10. Preview observation in a scratch server running this worktree (`node server/main.ts`, port 4791, fresh home, `/tmp/ult185-preview/project` with `screenshots/scrollback.png` 800x480 and `screenshots/full-page.png` 33 MiB + 1, model openai-codex/gpt-6.1-sol, conversation #35): clicked the inline-code path `screenshots/scrollback.png` in the agent's message and the read card path; both opened the dialog with `<img>` (data URL) at desktop 1280x720 (dialog 802x523, image 800x480, header 41px) matching the mock (attached `preview-image-desktop.png`). At phone width 390x844 the dialog is 367x262 with the image 365x219 and the header names the path, size, open-in-a-new-tab icon and close control (attached `preview-image-phone.png`). Clicking the inline-code path to `screenshots/full-page.png` shows `Image larger than 32 MB` with the path and `33.0 MB` in the header, no `<img>` and only the close control (attached `preview-over-cap-desktop.png`). Escape closed the inline-code dialog and document.activeElement was the button with data-file-path `screenshots/scrollback.png`; a mouse click at 20,20 closed the card dialog and document.activeElement was the button with title `Preview screenshots/scrollback.png`. The page console had `Total messages: 0 (Errors: 0, Warnings: 0)` after all steps. A first preview at desktop showed the dialog capped at 640px because `w-auto` on a centered fixed dialog is limited to half the window; changed to `w-max` and rechecked the numbers above.
11. `extensions/files/README.md`: observation of the changed bullets records the read's `image` and `image-large` answers with base64 data and MIME type size/no data above 32 MiB; four image types PNG/JPEG/WebP/GIF decided by signature and not name; cap 32 MiB with `Image larger than 32 MB`; `Open the image in a new tab` control with its blob; and that only the clickable path (inline code in a message or the read/write/edit card path) opens an image while Markdown links `[text](path)` and `![alt](path)` stay Markdown; the last paragraph says PDFs, archives and other files keep `Not a text file`.
12. Review: recorded below.

### Checks

- `pnpm exec vp lint extensions/files`: 0 warnings, 0 errors.
- `pnpm exec vp check --no-fmt extensions/files`: 0 errors.
- `pnpm test --run extensions/files/test/files.test.ts extensions/files/test/web/path.test.ts extensions/files/test/web/preview-control.test.ts extensions/files/test/candidates.test.ts`: 40 passed (4 files) at 53983d273.
- Base run at c012bde9c: `pnpm test --run extensions/files/test/web/path.test.ts extensions/files/test/files.test.ts`: 27 passed.
- Failing run before implementation: 7 failed as named in commit c09a250a5.
- Mutation round 1 (base c012bde9c..c09a250a5): 22 survived, 1 timeout, 0 errors; fixed in 87c3b2c58 (length-guard mutants equivalent removed, read loop replaced by one read, image dialog width test added).
- Mutation round 2 (base c012bde9c..87c3b2c58, ranges `limits.ts:3-5, preview.tsx:2-2,11-11,25-26,28-39,42-43,48-49,57-57,91-101,125-132,153-176,193-195,204-208,217-223, refs.ts:6-9,15-16, server.ts:8-8,41-65,94-102`, test files the four fast test files): 100% mutation score, 96 killed, 0 survived, 0 no coverage, 0 timeout, done in 10s. Ignored static mutant `limits.ts:5` (`32 * 1024 / 1024`) is covered by `expect(MAX_IMAGE_BYTES).toBe(32 * 1024 * 1024)` in "answers an image of exactly 32 MiB, and an image one byte more with no data". Report at `reports/mutation.json`.

### Review round 1, #341350, range c012bde9c4f5f3a34d22f32e62e74de046dda8fa..53983d273f396a17887f83565b97eebdeaf6e7b7: NEEDS CHANGES

- [P2] Short file read returns a truncated image as complete, `extensions/files/server.ts:100-102`: fixed in `fcb04d9c4` by a `readBytes` loop that reads in as many calls as the file gives and stops at the end of the file; new fast tests in `extensions/files/test/files.test.ts` "reads an image in short reads until its size is reached" and "stops an image read at the end of the file before its size" use a chunked handle. Both failed on 53983d273 and pass on fcb04d9c4.
- [P2] Image blobs remain allocated after the new tab opens, `extensions/files/preview.tsx:28-31`: fixed in `fcb04d9c4` by revoking the object URL after the new tab has had a second to start loading; `extensions/files/test/web/preview-control.test.ts` now covers `URL.revokeObjectURL` with fake timers (not called right after the click, called with the blob URL after 1000 ms). The test failed on 53983d273 and passes on fcb04d9c4. Rechecked in the preview on fcb04d9c4: pressing the dialog's control opened a new tab at `blob:http://127.0.0.1:4791/...` with `contentType` `image/png` and 800x480 after 2.5 s; the main page console had 0 errors and 0 warnings; Escape closed the dialog and returned focus to the card path control.
- [P2] Mutation evidence omits static mutants and a WebP signature check, `extensions/files/server.ts:46`: fixed in `fcb04d9c4` by adding `src/webp-only.bin` (WEBP at offset 8 with no RIFF) to "answers bytes that are neither text nor an image with their size and no image data"; commit `fcb04d9c4` names the tests covering all ignored static mutants (`limits.ts:5` and `server.ts:42-47`).

Failing run for these fixes: `pnpm test --run extensions/files/test/files.test.ts extensions/files/test/web/path.test.ts extensions/files/test/web/preview-control.test.ts extensions/files/test/candidates.test.ts` with the new tests against `server.ts` and `preview.tsx` of 53983d273: 3 failed (the two short-read tests and the new-tab blob revocation). Passing run: same command at fcb04d9c4: 42 passed; `pnpm exec vp lint extensions/files` and `pnpm exec vp check --no-fmt extensions/files`: 0 errors. Mutation round 3 on base..fcb04d9c4: 105 killed, 1 timeout, 0 survived, 0 no coverage, 100% score; the timeout is `server.ts:91` BlockStatement `{}` on the `readBytes` `do` body, which leaves offset at 0 and a tight infinite loop, so the mutant caused the timeout. Ignored static mutants are covered as named in commit `fcb04d9c4`.

Review follow-up pending.

### Review follow-up round 1, #341350, range 53983d273f396a17887f83565b97eebdeaf6e7b7..fcb04d9c4f9915b9340c4ff6f8b01159572d92d4: NEEDS CHANGES

- [P2] An early end of file still returned an incomplete image as complete, `extensions/files/server.ts:114-115`: fixed in `a75720a22`: image data whose read ends before the size from `stat` now rejects with `The image ended before its size`; `extensions/files/test/files.test.ts` "refuses an image read that ends before its size" uses `rejects.toThrow('The image ended before its size')`. Failed on fcb04d9c4 and passes on a75720a22.
- [P2] The new tab could lose the image before it read the blob because the URL was revoked after one second, `extensions/files/preview.tsx:33`: fixed in `a75720a22`: `openImageInNewTab` keeps the window handle, clears `opener`, revokes the blob URL on the new tab's `load` event, and revokes at once when `window.open` returns `null` (blocked). `extensions/files/test/web/preview-control.test.ts` checks `tab.opener` is null, the `load` listener has `{ once: true }`, the URL is valid until load, then revoked; and a blocked tab revokes at once. Failed on fcb04d9c4 and passes on a75720a22. Rechecked in the preview on a75720a22 with the scratch server (conversation #35): the read card path opens the dialog with the image and `Open the image in a new tab` and `Close the preview` controls; pressing `Open the image in a new tab` opens a tab at `blob:http://127.0.0.1:4791/...` with `contentType` `image/png` and 800x480 after 2 s; Escape closes the dialog and document.activeElement is the card path control with title `Preview screenshots/scrollback.png`; the page console has 0 errors and 0 warnings.
- Earlier findings: short reads handled by `readBytes`; static mutants and WebP-without-RIFF test fixed in `fcb04d9c4`.

Failing run: `pnpm test --run extensions/files/test/files.test.ts extensions/files/test/web/path.test.ts extensions/files/test/web/preview-control.test.ts extensions/files/test/candidates.test.ts` with the new tests against `server.ts` and `preview.tsx` of fcb04d9c4: 2 failed ("refuses an image read that ends before its size"; "opens a blob of the image in a new tab from the header control"). Passing run: same command at a75720a22: 42 passed; `pnpm exec vp lint extensions/files` and `pnpm exec vp check --no-fmt extensions/files`: 0 errors. Mutation round 4 on base..a75720a22: 116 killed, 1 timeout, 0 survived, 0 no coverage, 100% score; the timeout is `server.ts:91` BlockStatement `{}` on the `readBytes` `do` body, leaving offset 0 in a tight infinite loop, caused by the mutant. Ignored static mutants `limits.ts:5` and `server.ts:42-47` are covered as named in commits `fcb04d9c4` and `a75720a22`.

Review follow-up pending.

Review, #341350, range c012bde9c4f5f3a34d22f32e62e74de046dda8fa..a75720a222492431741cbb0db57ded118ea17a8b: APPROVED
- [P2] Short file read returns a truncated image as complete, extensions/files/server.ts:100-102: fixed in fcb04d9c4, with the early-end case made an error in a75720a22
- [P2] Image blobs remain allocated after the new tab opens, extensions/files/preview.tsx:28-31: fixed in a75720a22 (blob URL revoked on the new tab's load event, and at once when window.open returns null)
- [P2] Mutation evidence omits static mutants and a WebP signature check, extensions/files/server.ts:46: fixed in fcb04d9c4 (webp-only.bin test; ignored static mutants named in the commit messages)
- [P2] An early end of file still returns an incomplete image as complete, extensions/files/server.ts:114-115: fixed in a75720a22 (rejects with "The image ended before its size"; test asserts rejects.toThrow)
- [P2] The new tab can lose the image before it reads the blob, extensions/files/preview.tsx:33: fixed in a75720a22 (revoked on load instead of after one second)
- [P3] A tab closed before load can retain its blob URL, extensions/files/preview.tsx:41: no change: non-blocking; the URL is revoked on load and the original page releases its blob URLs when it unloads.
Decisions: none

Earlier rounds: round 1 range c012bde9c..53983d273 NEEDS CHANGES (findings fixed in fcb04d9c4); follow-up range 53983d273..fcb04d9c4 NEEDS CHANGES (findings fixed in a75720a22); final follow-up range fcb04d9c4..a75720a22 APPROVED, whole range c012bde9c..a75720a22 covered.

Review follow-up, #341350, range a75720a222492431741cbb0db57ded118ea17a8b..6aecb79305626cd4413a4a0961eaf722645b2e6a: APPROVED
- No new findings; the range formats extensions/files/preview.tsx and extensions/files/test/files.test.ts only.
- [P3] A tab closed before load can retain its blob URL, extensions/files/preview.tsx:41: no change: non-blocking; the URL is revoked on load and the original page releases its blob URLs when it unloads.
Decisions: none
Whole range now covered: c012bde9c4f5f3a34d22f32e62e74de046dda8fa..6aecb79305626cd4413a4a0961eaf722645b2e6a.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-20T02:47:18Z

---

Landing audit #341684 checked a75720a: passed.
- Criterion 1: met. Commit c09a250a5 adds 'answers an image by content with its base64 data, MIME type, size and path' in extensions/files/test/files.test.ts and records the failing run before and 39 passing after; the test covers PNG, JPEG, WebP, GIF89a and GIF87a with exact base64 data, MIME type, size and path.
- Criterion 2: met. files.test.ts 'decides an image by its bytes, not its name' puts PNG bytes in src/picture.txt and gets state image, and puts 'plain text' in src/notes.png and gets state text; commit c09a250a5 records the failing run before and the passing run after.
- Criterion 3: met. files.test.ts 'answers an image of exactly 32 MiB, and an image one byte more with no data' asserts MAX_IMAGE_BYTES is 32 * 1024 * 1024, gets image data at the cap and image-large with the full size at one byte more; commit c09a250a5 records the passing run.
- Criterion 4: met. files.test.ts 'answers bytes that are neither text nor an image with their size and no image data' covers a NUL byte, bytes that are not UTF-8 and near-miss signatures; the commit messages record it as a regression that passed before and after the change.
- Criterion 5: met. path.test.ts 'draws an image with its path, its size and a control to open it in a new tab' asserts the data URL src, the path, 482.0 KB, the control label, and no 'Not a text file' and no pre block; the commit messages record the passing run.
- Criterion 6: met. path.test.ts 'says an image above the cap is too large, without drawing it or a new-tab control' asserts 'Image larger than 32 MB', the path, 32.0 MB, no img element and no open-in-a-new-tab control; the commit messages record the passing run.
- Criterion 7: met. preview-control.test.ts 'opens the dialog with the image for an inline-code path and for a card path' presses both controls with an image answer and finds the img with the data URL in the dialog; the commit messages record the passing run.
- Criterion 8: met. The path.test.ts diff adds two tests and changes no existing test; the notes and commit c09a250a5 record the text and binary panel tests passing at c012bde9c and after the change.
- Criterion 9: met. preview-control.test.ts 'opens a blob of the image in a new tab from the header control' stubs window.open and URL.createObjectURL, checks the blob type image/png and its bytes, and checks window.open gets the blob URL; the commit messages record the passing run.
- Criterion 10: met. The task notes record the preview observation: the inline-code path and the card path open the dialog with the image at desktop 1280x720 and phone 390x844 against the mock in the notes, the over-cap path shows 'Image larger than 32 MB' with no img, Escape and a click outside close the dialog and return focus to the path control, and the console has 0 errors; the notes also record a recheck on a75720a22.
- Criterion 11: met. The extensions/files/README.md diff states the image and image-large answers, the four types decided by content, the 32 MiB cap with 'Image larger than 32 MB', the open-in-a-new-tab control with its blob, and that only the clickable path opens an image while Markdown links and images stay Markdown.
- Criterion 12: met. The Review section #341350 covers the range c012bde9c..a75720a22, which ends at the submitted tip, and gives APPROVED; each P2 finding names a fix commit inside the range and the one P3 finding gives a reason for no change.

---

author: landing-audit
created: 2026-12-20T02:48:56Z

---

Landing audit #341684 checked 6aecb79: passed.
- Criterion 1: met. Audit #341684 checked commit a75720a. The only commit since it, 6aecb79, reformats entries of files.test.ts and one line of preview.tsx and changes no value, assertion or logic. I compared git diff a75720a...6aecb79 and the task notes.
- Criterion 2: met. Audit #341684 checked commit a75720a. Commit 6aecb79 changes only the layout of files.test.ts and preview.tsx, so the name-against-content test and the commit messages that record it still hold.
- Criterion 3: met. Audit #341684 checked commit a75720a. Commit 6aecb79 changes no input, assertion or cap value, so the 32 MiB and 32 MiB + 1 test still holds.
- Criterion 4: met. Audit #341684 checked commit a75720a. Commit 6aecb79 wraps the case list of the not-text, not-image test onto more lines with the same bytes, so the regression still holds.
- Criterion 5: met. Audit #341684 checked commit a75720a. path.test.ts is unchanged since that commit, so the panel image test still holds.
- Criterion 6: met. Audit #341684 checked commit a75720a. path.test.ts is unchanged since that commit, so the over-cap panel test still holds.
- Criterion 7: met. Audit #341684 checked commit a75720a. Commit 6aecb79 joins one expression in preview.tsx that returns the same value, and preview-control.test.ts is unchanged, so the click test still holds.
- Criterion 8: met. Audit #341684 checked commit a75720a. The path.test.ts text and binary tests are unchanged by commit 6aecb79, which reformats files.test.ts only.
- Criterion 9: met. Audit #341684 checked commit a75720a. The commit since it changes no logic of the new-tab control, and preview-control.test.ts is unchanged, so the blob test still holds.
- Criterion 10: met. Audit #341684 checked commit a75720a. The task notes hold the preview observation and its recheck on a75720a, and commit 6aecb79 changes only the line layout of preview.tsx with no visible or behavioural change.
- Criterion 11: met. Audit #341684 checked commit a75720a. extensions/files/README.md is unchanged since that commit, so the documented facts still hold.
- Criterion 12: met. The new source is the Review follow-up #341350 with range a75720a..6aecb79, which ends at the submitted tip and gives APPROVED with no new findings. Each P2 finding still names a fix commit inside the range c012bde9c..6aecb79, and the P3 finding gives a reason for no change.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 7bf11a19baed481962c58e463c8751af1dc45f35 on ulti-agent-main (#24069), 7 commits.

The branch adds image answers to the files read action and draws them in the preview dialog, with an open-in-a-new-tab control and an over-cap line. Fast tests prove the read action, the size cap, the panel markup, the clicks on both path controls and the new-tab blob. Since the last audit, one commit formatted two files under extensions/files and changed no behaviour. The review follow-up of #341350 now covers the whole range up to the new tip. The preview observation screenshots sit in the task assets but the notes do not link them as Markdown images.
<!-- SECTION:FINAL_SUMMARY:END -->

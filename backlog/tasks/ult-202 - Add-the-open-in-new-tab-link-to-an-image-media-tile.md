---
id: ULT-202
title: Add the open-in-new-tab link to an image media tile
status: Done
assignee: []
created_date: '2026-12-26T17:57:03Z'
updated_date: '2026-12-26T18:28:23Z'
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
- [x] #1 An image media tile has a link labelled `Open the image in a new tab` in its caption next to its Download control; the link is an anchor to the image's inline URL `/api/files/<handle>` with `target="_blank"`, `rel="noopener"`, `title` `Open the image in a new tab` and the square arrow-up-right icon. Check: one fast test in `extensions/messages/test/web/` renders `MessageFiles` with a PNG image and finds both anchors in the tile caption, with the open link's `href`, `target`, `rel`, `title` and icon; it fails before the change.
- [x] #2 An image tile in the Inbox question pane has the same open link. Check: one fast test in `extensions/inbox/test/web/` renders `QuestionPane` with a PNG image and finds the `Open the image in a new tab` anchor with `href="/api/files/<handle>"`; it fails before the change.
- [x] #3 A video media tile and a file row show no open link, as today. Check: one fast regression test in `extensions/messages/test/web/` renders an MP4 video tile and a PDF file row and finds no `Open the image in a new tab` control; it passes before and after the change.
- [x] #4 An image media tile keeps its existing Download link and caption: the link to `/api/files/<handle>?download=1` with the `download` attribute, and the name, type label and size. Check: the existing fast render test for `MessageFiles` with an image asserts the Download link's `href` and `download` attribute and the caption, and it passes unchanged on the base revision and after the change.
- [x] #5 The image tile at desktop width and at 390 px matches the approved mock: the open link sits left of Download as the same 32 px icon control with a 14 px icon; the name, meta and controls stay in one caption row with nothing cut off; the video tile and the file row stay as in the mock. Check: screenshots of the branch's message files view at 1280 px and at 390 px next to the attached images `media-tile-open-link-desktop.png` and `media-tile-open-link-phone.png` (from `../assets/ULT-202/`), with each observation recorded in the task notes.
- [x] #6 The **Files.** paragraph under Messages to the user in `extensions/messages/README.md` describes the image tile controls: it names the `Open the image in a new tab` link beside Download and says the link opens the inline handle URL in a new tab. Check: read that paragraph and confirm it names the link, its place beside Download and its inline URL.
- [x] #7 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Implementation evidence, branch ultimate/2d418b-380123 (base 9d095ccf8d0f4e734b8c1b2902b1a5abfa8171e4, tip 3a480cf904a26d9644189f5e1689a8cc216cc7f2), commits c655794fb and 3a480cf90:

- Criterion 1: `extensions/messages/test/web/message-files.test.ts` "shows an open-in-new-tab link beside the download control of an image tile". On base 9d095ccf8 with only the test change: failed, `controlTag(caption, 'Open the image in a new tab')` undefined. At tip 3a480cf90: passes. It asserts both anchors inside the figcaption, the open anchor's `href="/api/files/<handle>"`, `target="_blank"`, `rel="noopener"`, `title` and aria-label `Open the image in a new tab`, the 32 px control class, the `lucide-square-arrow-out-up-right` icon, the Download anchor's `href="/api/files/<handle>?download=1"` and `download` attribute, and that the open link comes before Download.
- Criterion 2: `extensions/inbox/test/web/question-files.test.ts` "shows an open-in-new-tab link on the question image tile". On base: failed, the `Open the image in a new tab` aria-label was not found. At tip: passes; asserts the `<a` anchor with `href="/api/files/<handle>"` in the QuestionsPane render.
- Criterion 3: `extensions/messages/test/web/message-files.test.ts` "shows no open-in-new-tab link on a video tile or a file row". Passed on base 9d095ccf8 and at tip; asserts the video tile and PDF file row render and the open label and its icon do not appear.
- Criterion 4: existing `extensions/messages/test/web/message-files.test.ts` "shows a report_user bubble with four files as two media tiles and two rows, each with its name, type, size and download control" was not changed; it passed on base 9d095ccf8 and at tip. It asserts the Download anchor href with `?download=1`, the `download` attribute, and the name, type label and size captions.
- Criterion 5: screenshots at 1280x900 and 390x844 of the branch MessageFiles markup rendered with `renderToStaticMarkup` at tip 3a480cf90 and the app CSS: [desktop](../assets/ULT-202/branch-media-tile-desktop.png) and [phone](../assets/ULT-202/branch-media-tile-phone.png), next to the attached mocks [desktop](../assets/ULT-202/media-tile-open-link-desktop.png) and [phone](../assets/ULT-202/media-tile-open-link-phone.png). Observations: at 1280 px the image tile shows the open link (square arrow-up-right at 14 px) left of Download in the same 32 px icon control; name, meta and both controls stay on one caption row with nothing clipped; the video tile and PDF file row show Download only. At 390 px the tiles stack one per row, the image tile keeps the open link left of Download, and the caption row stays complete without clipping; the video tile and file row stay as in the mock. The one difference from the mock is that the real `<video>` element shows its controls bar instead of the mock's static poster. The screenshots render the branch component markup with the branch CSS, not a running app; the image `src` used the local chart.svg and the video used a local poster stand-in.
- Criterion 6: `extensions/messages/README.md` Files paragraph now says: "An image tile has an `Open the image in a new tab` link beside Download; the link opens the inline handle URL `/api/files/<handle>` in a new tab."
- Criterion 7: the Review section below covers base..3a480cf90 with APPROVED.

Checks:
- `pnpm test --run extensions/messages/test/web/message-files.test.ts extensions/inbox/test/web/question-files.test.ts`: base with tests only 2 failed, 7 passed; tip 2 files, 9 tests passed.
- `pnpm exec vp lint` on the three changed ts/tsx files: 0 errors. `pnpm exec vp check --no-fmt` on the three files: no type errors.
- Mutation: `pnpm test:mutation --mutate extensions/messages/files.tsx:2-2,extensions/messages/files.tsx:29-29,extensions/messages/files.tsx:62-73 --testFiles extensions/messages/test/web/message-files.test.ts,extensions/inbox/test/web/question-files.test.ts`: 6 mutants, 6 killed, 0 survived, 0 no coverage, 0 errors (first run 11 s; incremental after the test-only commit 4 s). The range is the changed source line range from the base..tip diff.
- Commits: c655794fb "Add open-in-new-tab link to image media tiles", 3a480cf90 "Pin the open link order before Download in the tile test".

Review, #380464, range 9d095ccf8d0f4e734b8c1b2902b1a5abfa8171e4..c655794fbfd66e3183078ece4c9f4b808b4c9899: APPROVED
- [P3] Open link order before Download not asserted, extensions/messages/test/web/message-files.test.ts:174: fixed in 3a480cf90
- [P3] Inbox question pane test checks only the anchor tag and href, extensions/inbox/test/web/question-files.test.ts:126: no change: the shared MediaTile test covers target and rel, and criterion 2 names only the href.
Decisions: none
Review follow-up, #380464, range c655794fbfd66e3183078ece4c9f4b808b4c9899..3a480cf904a26d9644189f5e1689a8cc216cc7f2: APPROVED. Whole range 9d095ccf8d0f4e734b8c1b2902b1a5abfa8171e4..3a480cf904a26d9644189f5e1689a8cc216cc7f2 covered; order finding resolved.

Divergence: none.

Landing check fix: the first submit failed `pnpm check` on formatting in `extensions/messages/test/web/message-files.test.ts`. Fixed in commit 23035c587 "Format the image tile open-link test" with `vp fmt`. `pnpm exec vp fmt --check` on the three changed ts/tsx files passes; the 9 tests pass. No behavior change.

Review follow-up, #380464, range 3a480cf904a26d9644189f5e1689a8cc216cc7f2..23035c5873ac761eb80b930c03019b8f686e1e3c: APPROVED. Whole range 9d095ccf8d0f4e734b8c1b2902b1a5abfa8171e4..23035c5873ac761eb80b930c03019b8f686e1e3c covered. Blocking findings: none. Earlier low finding unchanged.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-26T18:19:54Z

---

Landing audit #380632 checked 3a480cf: passed.
- Criterion 1: met. The new test 'shows an open-in-new-tab link beside the download control of an image tile' in extensions/messages/test/web/message-files.test.ts asserts both anchors inside the figcaption, the open anchor's href, target, rel, title, 32 px class, the lucide-square-arrow-out-up-right icon, and its order before Download. Commit c655794fb records the test failing on base 9d095ccf8 and passing at the tip with 9 tests passed.
- Criterion 2: met. The new test 'shows an open-in-new-tab link on the question image tile' in extensions/inbox/test/web/question-files.test.ts renders QuestionPane and asserts the anchor and href="/api/files/<handle>". Commit c655794fb records it failing on base and passing at the tip.
- Criterion 3: met. The new test 'shows no open-in-new-tab link on a video tile or a file row' renders an MP4 video tile and a PDF row and asserts neither the open link label nor its icon appears. Commit c655794fb records it passing on base and at the tip.
- Criterion 4: met. The existing test 'shows a report_user bubble with four files as two media tiles and two rows...' is not changed in the diff, and it asserts the Download anchor href with ?download=1, the download attribute, and the name, type label and size captions. Commit c655794fb records it passing on base and at the tip.
- Criterion 5: met. The task notes hold the observations and link the screenshots branch-media-tile-desktop.png and branch-media-tile-phone.png in backlog/assets/ULT-202/, next to the approved mocks. I read both images: at 1280 px and at 390 px the image tile shows the open link left of Download as the same 32 px icon control, the caption row is complete with nothing cut off, and the video tile and file row keep Download only.
- Criterion 6: met. I read the Files paragraph under Messages to the user in extensions/messages/README.md. It says an image tile has an `Open the image in a new tab` link beside Download, and that the link opens the inline handle URL `/api/files/<handle>` in a new tab.
- Criterion 7: met. The notes hold 'Review, #380464, range 9d095ccf8..c655794fb: APPROVED' and 'Review follow-up, #380464, range c655794fb..3a480cf90: APPROVED'. The ranges end at the submitted tip 3a480cf90. The two findings are P3 and have results (fixed in 3a480cf90; no change with a reason).

---

author: landing-audit
created: 2026-12-26T18:20:56Z

---

Landing audit #380632 checked 23035c5: passed.
- Criterion 1: met. Audit #380632 checked commit 3a480cf. The only commit since it, 23035c587, wraps one line of the same test and keeps every assertion identical; its message records the 9 tests passing. The test asserts both anchors in the figcaption, the open anchor's href, target, rel, title, 32 px class, the icon and its order before Download, and committed evidence shows it failing on base 9d095ccf8.
- Criterion 2: met. Audit #380632 checked commit 3a480cf. Neither that test, extensions/inbox/test/web/question-files.test.ts, nor anything else this verdict rests on changed since then. It renders QuestionPane and asserts the anchor and href="/api/files/<handle>", and the committed evidence shows it failing on base.
- Criterion 3: met. Audit #380632 checked commit 3a480cf. The regression test and the source it tests did not change since then. It renders an MP4 video tile and a PDF row and asserts no open link or icon, and it passed on base and at the tip.
- Criterion 4: met. Audit #380632 checked commit 3a480cf. The existing render test and files.tsx did not change since then. That test still asserts the Download href with ?download=1, the download attribute and the caption, and the committed evidence shows it passing on base and at the tip.
- Criterion 5: met. Audit #380632 checked commit 3a480cf. The notes, the mocks, the screenshots in backlog/assets/ULT-202/ and files.tsx did not change since then. The notes record the observations and the images match the approved mocks at 1280 px and 390 px.
- Criterion 6: met. Audit #380632 checked commit 3a480cf. extensions/messages/README.md did not change since then, and its Files paragraph under Messages to the user names the `Open the image in a new tab` link beside Download and the inline handle URL `/api/files/<handle>`.
- Criterion 7: met. The notes hold 'Review, #380464, range 9d095ccf8..c655794fb: APPROVED', 'Review follow-up, #380464, range c655794fb..3a480cf90: APPROVED' and the new 'Review follow-up, #380464, range 3a480cf90..23035c587: APPROVED'. The ranges end at the submitted tip 23035c587 and the follow-up reports no blocking findings. The two P3 findings have results: fixed in 3a480cf90, and no change with a reason.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as afe3e2ee7bab872a9cae449766fdfa8a3452f67a on ulti-agent-main (#24069), 4 commits.

MediaTile in extensions/messages/files.tsx adds an Open the image in a new tab anchor beside the Download control for image tiles only, with the inline handle URL, target=_blank, rel=noopener and the square arrow-up-right icon. Fast tests prove the link in the message bubble and in the Inbox question pane, prove no link on a video tile or a file row, and keep the existing Download and caption assertions unchanged. The messages README Files paragraph names the new link, and screenshots at 1280 px and 390 px match the approved mocks. The last commit reformats one test statement and keeps the 9 tests passing. The branch has landed nothing yet and the lander still runs the full checks.
<!-- SECTION:FINAL_SUMMARY:END -->

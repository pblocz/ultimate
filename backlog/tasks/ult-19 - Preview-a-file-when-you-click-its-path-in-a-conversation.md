---
id: ULT-19
title: Preview a file when you click its path in a conversation
status: Done
assignee: []
created_date: '2026-12-05T23:31:41Z'
updated_date: '2026-12-14T13:53:59Z'
labels:
  - feature
  - ui
milestone: m-6
dependencies: []
priority: medium
ordinal: 19000
complexity: 3
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "add a task for showing a preview of a file when you click on it on the conversation".

Today a file path in a message is plain text or inline code with no action on click. The user wants to click a path in a conversation and see a preview of that file in place, instead of copying the path and opening it elsewhere.

Starting point: `web/src/components/ai/message.tsx` renders message text and inline code today, and `extensions/cloud/snapshot.ts` is the only place that mentions file opening. Resolve the path against the conversation workspace, and handle a path that does not exist.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A relative path resolves against the conversation's working directory, and an absolute path or one that starts with `~/` is read as written. Check: one fast test with two temporary folders that hold different text at `src/a.ts`: the read for a conversation in the second folder returns that text, and the read of an absolute path and of a `~/` path returns their files' text.
- [x] #2 The read says why it has no text: the file is gone, or its bytes do not decode as text. Check: one fast test with a missing path and with a file of bytes that are not text: each returns its own state and the path.
- [x] #3 A file above 256 KB returns its first 256 KB, the cut state and its full size. Check: one fast test with a file whose bytes differ across the cap: the returned text is exactly the first 256 KB and the size is the full one.
- [x] #4 A path-shaped code span becomes a clickable path, a code span that is not path-shaped keeps its code, and a task ID still becomes the task chip. Check: one fast render test of the inline code contribution with `web/src/a.ts`, `application/json` and `ULT-19`.
- [x] #5 The dialog shows a file's text with line numbers, its path, its line count, its size, and a copy control. Check: one fast render test of the dialog with a fixture whose text, path, line count and size are known.
- [x] #6 The dialog shows one line instead of text when the read has none: `No file at <path>` for a file that is gone, and `Not a text file · <size>` for bytes that are not text. Check: one fast render test of the dialog with each state.
- [x] #7 The dialog shows the note that names the full size of a text that is cut. Check: one fast render test of the dialog with a cut read: the note holds the full size.
- [x] #8 The read, write and edit cards show the path on the header as a control of its own beside the toggle when an extension provides the preview, and their header stays as it is today when none does. The control carries the file's real path, not its shortened label. Check: fast render tests of the three cards with the point provided by extension records, as `test/web/points.test.ts` does, and without it: with a provider, the control is outside the toggle, the tool name and the facts are still there and the handler gets the real path; without one, the path stays inside the toggle and no preview control appears.
- [x] #9 A click on a path in an agent's message opens the dialog with that file's text. Check: in a preview of this branch, click `web/src/app/user-turn.tsx` in an agent's message; the dialog shows the file's text, the appearance matches the approved mock, its copy control puts the whole text on the clipboard, and the page console holds no error.
- [x] #10 A click on the path of a read card opens the whole file, and the card keeps its open state. Check: in a preview of this branch, open a read call whose card shows an excerpt, then click the path on the card; the dialog shows text that lies outside the excerpt, and the card is still open.
- [x] #11 A click on the rest of a card's row still folds and unfolds it. Check: in the same preview, click the row of a read card away from its path and its chevron; the card folds, and a second click unfolds it.
- [x] #12 The three documents record the new point and what the read action reads, and `extensions/coding-tools/README.md` says why the three cards keep a header of their own and what they show without a provider. Check: the observation of `extensions/files/README.md`, `extensions/coding-tools/README.md` and `docs/extensions/core-tier.md`.
- [x] #13 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A conversation is full of file paths. An agent writes them as inline code, such as `web/src/app/user-turn.tsx`, and the read, write and edit tool cards name the file they work on. None of them does anything on a click. To look at the file, the reader copies the path and opens an editor, or unfolds the card, which holds only the part of the file that the agent asked for.

**Why:** the user's words: "showing a preview of a file when you click on it on the conversation"; "when the agent writes a path ... I would be able to click it and it will open a preview ... this would be only for text files, for now ... on the read, write and edit tool ... I can see the whole file". On a file that is not text: "I would just open it. Like not by file extension, but by actual content."

### Outcome

A click on a file path in an agent's message, or on the path of a read, write or edit tool card, opens a dialog that shows the file's text: the whole file, up to 256 KB. A file that is not text, or is not there, gets one line that says so.

### Approach

A new optional extension `files` owns the preview. Three parts:

- A server action reads a file by path. A relative path resolves against the conversation's working directory, an absolute path and one that starts with `~/` are read as written. It answers with the text, or with the reason it has no text: the file is gone, or its bytes do not decode as text.
- An inline code renderer turns a path-shaped code span into a clickable path and leaves every other code span as it is. This is the hook the backlog extension uses for its task IDs, and the two compose: a task ID keeps its chip.
- A dialog over the conversation shows the file: the code block with line numbers that a read card uses, its own copy control, and a header that names the path, its line count and its size.

`coding-tools` is a core-tier extension, so it may not import the optional one. It declares a web point, `coding-tools.file-preview`, in its `ui.tsx`, and `files` fills it with a hook that opens a preview of a path. This is the pattern `attachments` fills `FileUpload` with. The header row of a tool card is a single toggle button, and a button cannot hold another button, so the read, write and edit cards draw their own header row, as the `processes` extension already does for its card: the path is a control of its own beside the toggle, and a click on it neither folds nor unfolds the card. The core stays unchanged.

```mermaid
flowchart LR
  msg["path in a message"] --> code["files: inline code renderer"]
  card["read, write or edit card"] --> point["coding-tools.file-preview"]
  point -- "filled by" --> files["files"]
  code --> open["open the path"]
  files --> open
  open --> dialog["preview dialog"]
  dialog -- "read the path" --> action["files: read action"]
```

The approved look is the dialog over the conversation at desktop width, the same at phone width, and the one line of a file that is not text:

![The preview dialog at desktop width, at phone width, and the one line of a file that is not text](../assets/ult-19/the-preview-dialog.png)

The path in a message keeps its code look with a dotted underline, and it does not become a chip like a task ID:

![Today's path, the clickable path, and the chip that was rejected](../assets/ult-19/how-a-path-looks.png)

On a card header the path keeps today's look at rest, and it underlines when the pointer is on it:

![A read card header at rest and with the pointer on its path](../assets/ult-19/the-card-header.png)

### Scope

**Size:** one branch. A new extension and `coding-tools`.

**Non-goals:**
- Do not render Markdown as formatted text, edit the file, or search in it.
- Do not make a path that is not inline code clickable, such as a bare path in a sentence.
- Do not make the text the user types clickable. A user message is plain text, not Markdown.
- Do not make the chip of an attached file clickable.
- Do not add a command, a key binding or a setting.
- Do not change how the read, write and edit cards show their content, or the one-line steps of a folded run.
- Do not change what the dialog reads: no file type gets its own rendering.

**Related tasks:**
- ULT-15 Expand a task ID to the whole name: it registers the other inline code renderer, and the new one composes with it, so a task ID keeps its chip.

**Files:**
- `extensions/files/` (new): the read action, the path renderer, the preview dialog, `README.md`, and its tests.
- `extensions/coding-tools/`: `ui.tsx` (the point), `web.tsx` (the header row and the path of the three cards), `README.md`, tests.
- `docs/extensions/core-tier.md`: the new web point in the list of core points.

### Decisions

1. The click targets are a path in an agent's message and the path on a read, write or edit tool card. [user]
2. The preview opens in a dialog over the conversation, not in a tab of the right panel. [user]
3. Whether a file is text is decided by its content, not its extension. A file that decodes as text opens; any other file gets one line that names its type and size. Every path-shaped code span looks clickable, so the reader learns the answer on the click. [user]
4. A clickable path keeps the code look it was written with, with a dotted underline; it does not become a chip like a task ID. [user]
5. The core stays unchanged: the read, write and edit cards draw their own header row, as `processes` does. [user]

### Choices I made

- A code span is a path when it holds no space, has a `/`, and its last segment has a `.`; one that starts with `~/` or `/` counts too. Anything else keeps its code, so `application/json`, `pnpm test` and `ULT-15` never look clickable.
- The dialog shows the file's text with line numbers, colored by its extension, and a copy control. Its header names the path, its line count and its size.
- A file above 256 KB shows its first 256 KB, with a note that names its full size.
- The read action is the UI's alone, so no agent calls it, and it reads any path the agent can read: the reader may click a path outside the conversation's folder.
- The dialog closes on Escape and on a click outside it, as every dialog does.
- A skill read card shows its path the same way, because it is a read card.
- On a tool card the path keeps today's look at rest; with the pointer on it, it underlines and the pointer becomes a hand.
- The read, write and edit cards hold their own header row, as `processes` does, instead of a change to the core header. The cost: a third copy of the row's layout, so a later change to the header's look is made in each copy.
- The control also appears in a Markdown body that a user turn holds, such as the body of a skill that a turn shows.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Pointer found while filing: `web/src/components/file-chip.tsx` already draws a chip for a file by name and MIME type, with icons for image, audio, video, archive, spreadsheet and code. The click target for a preview may be this chip as well as a raw path in message text. `web/src` still has no code that opens a file.

## Triage 2026-12-09, checked at 74babccb

Origin: #10778, "add a task for showing a preview of a file when you click on it on the conversion". Created in 0d210c190. Siblings: none.

Record: type none; no criteria and no plan; no open points.

Estimate: complexity 3, effort 3, uncertainty 4; likely split.
- Two owner folders: `web/` (message.tsx, file-chip.tsx and a preview component) and one server side that reads a file by path, because no extension action reads a file today.
- Effort: several files on each side, a new vitest test for the file read, and a UI check; `web/` holds no unit test folder.
- Uncertainty: two points need the user, the false pointer in the description and the click target that the note only guesses.

Claims tested:
- "Today a file path in a message is plain text or inline code with no action on click": holds. Evidence: `grep -rn -E "onClick|onDoubleClick" web/src/components/ai/message.tsx web/src/components/file-chip.tsx` returns 0 lines, `grep -rn -E "parsePath|filePath" web/src` prints nothing, and inline code only goes through the `inlineCode` renderers (message.tsx:98-112).
- "`extensions/cloud/snapshot.ts` is the only place that mentions file opening": false. Evidence: `grep -rln -E "readFile\(|[^a-zA-Z]open\(" extensions server shared lib` returns 61 files outside the tests, and snapshot.ts:5 imports `open as openFile` to open a write handle for a snapshot (snapshot.ts:260), not to read a file for a person.
- "`web/src` still has no code that opens a file": holds. Evidence: `grep -rn -E "createObjectURL|showOpenFilePicker|window\.open" web/src` returns nothing; the only reader is image-paste.tsx:132, a `FileReader` on a pasted blob and not on a path.
- "`web/src/components/file-chip.tsx` already draws a chip for a file by name and MIME type, with icons for image, audio, video, archive, spreadsheet and code": holds. Evidence: file-chip.tsx:17-42 returns FileImageIcon, FileAudioIcon, FileVideoIcon, FileArchiveIcon, FileSpreadsheetIcon and FileCodeIcon, and FileChip (file-chip.tsx:50-88) draws them with no click handler.
- "`web/src/components/ai/message.tsx` renders message text and inline code today": holds. Evidence: message.tsx:96-119.
- Title: The title claims less, so the task is wider than its name.

Paths checked: `web/src/components/ai/message.tsx`, `web/src/components/file-chip.tsx`, `web/src/components/image-paste.tsx`, `extensions/cloud/snapshot.ts`, `extensions/backlog/web.tsx`, `extensions/backlog/mention.tsx`.

Context:
- Today: the transcript renders Markdown, and inline code and links go through the extensions' `inlineCode` and `link` renderers (message.tsx:52-119). The backlog extension uses that hook to turn `ULT-12` inline code into a task chip (extensions/backlog/web.tsx:807, extensions/backlog/mention.tsx:67-70). The file chip shows the name, a type icon and a note, with no click action. The Git panel lists commits only (extensions/project-git/panel.tsx:1). No extension action reads a file by path: the only `read` actions are `automations.read(tx, id)` (extensions/automations/api.ts:23) and `prompt.build-details` (extensions/prompt/api.ts:8).
- related: ULT-15, the same file `web/src/components/ai/message.tsx` and the same inline-code renderer hook, with a different outcome (a task ID in text).
- related: ULT-33, the same file `web/src/components/ai/message.tsx`, with a different outcome (mermaid code blocks).
- Milestone: none; m-3 fits, because its file names this task: "The user asked for this milestone while filing ULT-19 (file preview on click), and chose it over a file-preview milestone."

Suggestions:
- milestone: put this task in m-3 "Remote server UI", because the milestone file names this task and the task holds no milestone.
- type: set the type to `feature`, because the task has no type and its labels are `feature` and `ui`.

Questions for the user:
- Which click targets must open a preview: a path in message text, the file chip of an attached file, or both? The description names a path in a message and the note also guesses the chip, so the facts do not settle it.
- Did you choose m-3 for this task, or a file-preview milestone that the ledger does not hold? The m-3 file says you chose it over a file-preview milestone, but the task has no milestone and `backlog/milestones` holds m-0 to m-5.

Not checked: the rendered message and chip in the running host, because I opened no UI, so no screenshot. `backlog task list --search` was not run; the similar tasks come from the shared paths only.

Refinement in progress, #203345.

Decision (user): the click targets are (a) a path in an agent's message and (d) the path on a read, write or edit tool card. The user's words: "I was envisioning this as when the agent writes a path. So for example, on the task, right, that it writes a lot of file paths, I would be able to click it and it will open a preview. And this would be only for text files, for now, at least as a first iteration. Now that you mentioned the path on read, write and edit tool, that's probably also a good candidate for this, as we can reuse the same visualization and then I can see the whole file."
Rejected: a path in the user's own message (b), because the user did not pick it; it needs a change to the core plain-text renderer.
Rejected: the chip of an attached file (c), because the user did not pick it; it needs a core point in `web/src/components/file-chip.tsx`.

Scope consequence: text files only. Images, PDFs and other binary files are out of this task, and a path to such a file keeps its plain text.

Finding that shapes the work: `coding-tools` is a core-tier extension, so it cannot import the optional preview extension. The path on a tool card reaches the preview through a web extension point that `coding-tools/ui.tsx` owns and the new extension provides, as `web/src/sdk/types.ts` describes for `FileUpload` (core asks, optional `attachments` provides).

Refinement in progress, #203345.

Decision (user): the preview opens in a dialog over the conversation, not in a tab of the right panel. The user picked option A of the mock `/home/node/refine/ult-19/where-the-preview-opens.png` (before approval; it goes to `backlog/assets/ult-19/` after). Rejected: a tab in the right panel, because the user wanted to see the whole file, and the panel is about 330 px wide.

Finding that changes the build: the row of a tool card is one toggle button (`ToolTrigger` in `web/src/components/ai/tool.tsx`), and a button cannot hold another button. So `ToolHeader` gains a `titleControl` prop that sits beside the toggle in the row; the card's tool renderers pass the path as that control. The click on the path must not fold or unfold the card.

Draft of the task: `/home/node/refine/ult-19/draft.md`.

Refinement in progress, #203345.

Decision (user): a path-shaped code span always looks clickable, and the app decides whether the file is text by its content, not its extension. The user's words: "I would do when you try to open a file if it is decodable as text, I would just open it. Like not by file extension, but by actual content." Rejected: a list of text extensions, because it misses a text file with an unknown or absent extension and needs maintenance.

Review finding, resolved (file access): the read action answers only the UI. It is registered as a user action, as `extensions` registers `decide` and `setExtension`, so no agent calls it. It reads any path the agent can read, because the reader may click an absolute path outside the conversation's folder; a relative path resolves against the conversation's working directory.

Review finding, resolved (scope of the control): the inline code renderer runs in every Markdown body. A skill body shown in a user turn is a Markdown body, so a path there is a control too. The text the user types stays plain, because a user message is not Markdown.

Review finding, resolved (folded runs): the one-line steps of a folded run are drawn inside one button (`StepLines` in `web/src/app/transcript.tsx`), so they get no control. This is a non-goal, and the preview check opens the run first.

Review finding, resolved (cap): the outcome, the choices and criterion 3 name the 256 KB cap and the note with the full size.

Review findings, resolved (detail): the draft no longer names a private helper, the `overlay` slot, the new prop of the shared header, or the byte probe that decides text. The header file stays in scope, and the criteria state what the reader sees.

Refinement in progress, #203345.

Decision (user): no change to the core. The read, write and edit cards draw their own header row, as the `processes` extension does (`CardHeader` in `extensions/processes/web.tsx`: a toggle of its own plus a separate trigger for the chevron, so its link and its button are not buttons inside a button). The user's words: "we have for example process extension that can add its own cards with custom markers and buttons without core chages, why do we need to do this tehn?" Rejected: the `titleControl` prop in `web/src/components/ai/tool.tsx`, because an extension can already draw its own header row from core components, so the core change is not needed. `web/src/components/ai/tool.tsx` and `test/web/` are out of the Files list.

Cost recorded in the draft: the row's layout then has a third private copy (core `ToolHeader`, `processes`, `coding-tools`), so a later change to the header's look is made in each copy.

Refinement in progress, #203345.

Second review of the revised draft (the scope changed, so the review ran again). Three findings, each resolved:

1. Criterion 10 checked one side of the card header only. Fixed: criterion 10 opens a read call whose card shows an excerpt and asks for text outside that excerpt, keeps the card's open state; the new criterion 11 covers a click on the rest of the row, which must still fold and unfold the card.
2. Criterion 8 needed the actual assertions and the pattern that loads a provider. Fixed: the check names the pattern of `test/web/points.test.ts` (extension records into the real `Provided`), and asserts the control sits outside the toggle, the tool name and the facts stay, the handler gets the real path, and without a provider the path stays inside the toggle.
3. The documentation check missed the header decision. Fixed: criterion 12 now also asks `extensions/coding-tools/README.md` to say why the three cards keep a header of their own and what they show without a provider.

Finding of mine, also fixed: the `CodeBlock` of a read card takes no copy control, so the dialog adds its own. Criterion 5 keeps the copy control in the markup, and criterion 9 checks in the preview that it puts the whole text on the clipboard.

The count is now 13 criteria.

Approved by the user on 2026-12-14 in #203345. The milestone stays m-6 Conversation improvements; no dependency is added.

Rejected: a tab in the right panel for the preview, because the user wanted to see the whole file and the panel is about 330 px wide.
Rejected: a chip for a clickable path, like a task chip, because it rewrites the text the agent wrote; the code look with a dotted underline stays.
Rejected: a list of text file extensions to decide what is clickable, because it misses a text file with an unknown or absent extension and needs maintenance; the content decides.
Rejected: a path in the user's own message and the chip of an attached file as click targets, because the user chose the two targets above only.
Rejected: a `titleControl` prop in the core header `web/src/components/ai/tool.tsx`, because the read, write and edit cards can draw their own header row as `processes` does, with no core change.

## Refinement review

First review, 18 findings, all resolved:
- Criteria 9 and 10 rested on a browser check only: fixed with criterion 8 (three cards, with and without the provider) and criterion 4 (the rendered inline code control). The click stays a preview observation because the fast suite has no browser environment.
- The shape rule could pass while the renderer never used it: fixed, criterion 4 renders the real contribution with a path, a non-path and a task ID.
- One folder could not tell the conversation folder from the project root: fixed, criterion 1 uses two folders with different text.
- The header check could pass with the read card only: fixed, criterion 8 runs all three cards.
- A cut file could return the wrong part: fixed, criterion 3 asserts the exact first 256 KB, the cut state and the full size.
- The dialog checks needed a known fixture: fixed, criteria 5 and 7 use known text, path, line count and size.
- The copy control, the closing and the approved look were unchecked: fixed, the copy control is in criterion 5, the look and the closing in criterion 9.
- `extensions/files/README.md` was in no criterion: fixed, criterion 12.
- Who may read which path, and whether an agent may call the action: choice, the action is the UI's alone and reads any path the agent can read.
- A path to a file that is not text: user decision, every path-shaped span looks clickable and the content decides on the click.
- Bare paths against inline code: fixed as a non-goal.
- A path in a Markdown body that a user turn shows, such as a skill body: choice, it is a control there too.
- The 256 KB cap against "the whole file": fixed, the Outcome names the cap.
- Test folders missing from the Files list: fixed for the folders that stay in scope.
- The one-line steps of a folded run sit inside one button: fixed as a non-goal, criterion 10 opens the run first.
- Too much detail (a prop name, an internal helper, the dialog slot, the byte probe): fixed, the draft names behavior.

Second review of the revised draft (the scope changed), 3 findings, all resolved:
- Criterion 10 checked one side of the card header only: fixed, it now opens a card that shows an excerpt and asks for text outside it; the new criterion 11 checks that a click on the rest of the row still folds the card.
- Criterion 8 was too vague: fixed, it names the provider pattern of `test/web/points.test.ts` and the assertions on the control, the facts and the real path.
- The documentation check missed the header decision: fixed, criterion 12 asks `extensions/coding-tools/README.md` why the cards keep their own header and what they show without a provider.
- Mine: the `CodeBlock` of a read card takes no copy control, so the dialog adds its own; criterion 5 keeps it in the markup and criterion 9 checks the clipboard in the preview.

Documentation check: the new point and its direction go in `extensions/coding-tools/README.md` and `docs/extensions/core-tier.md`; the read action's boundary and the reason for the local header go in `extensions/files/README.md` and `extensions/coding-tools/README.md`. All are in the Files list with criterion 12. No document becomes false, and no settings key is added.

No follow-up task is filed. A second iteration that shows images and PDFs, and renders Markdown, stays out.

## Implementation, 2026-12-14, branch ultimate/2d418b-208653

`src` at `d4ba9a7ca` (two commits: `675bb5e53` the feature, `d4ba9a7ca` the dialog's path and width). Not landed yet.

### Criteria and their evidence

1. **Path resolution.** `extensions/files/test/files.test.ts`, "resolves a relative path against the conversation folder, and an absolute or ~/ path as written". Two roots hold different text at `src/a.ts`, one home holds `notes.md`, and a second conversation works in a different folder: conversation 7 reads `src/a.ts` as `second\n`, the absolute path as `first\n`, `~/notes.md` as `home\n`, and a conversation the harness does not list falls back to the project (`project\n`). The same test asserts `absolutePath('~', …)` and `absolutePath('~/notes', …)`. Pass at `d4ba9a7ca`.
2. **Why it has no text.** Same file, "says why it has no text: the file is gone, or its bytes are not text": `{state:'missing', path}` for a path that is not there, the same for a folder, `{state:'binary', size:10}` for a PNG, for bytes that hold a NUL, and for bytes that are neither UTF-8 nor a NUL. Pass.
3. **The 256 KB cap.** Same file, "returns the first 256 KB of a longer text, as cut, with its full size": a file of `MAX_BYTES + 1000` gives state `cut`, `text` of exactly `MAX_BYTES` characters and `size` of the full length; a file of exactly `MAX_BYTES` is `text`, not `cut`; a cut that splits a 3-byte character returns the text before it. Pass.
4. **The inline code shape.** `extensions/files/test/web/path.test.ts`, "names a file only for a span shaped like a path" (13 spans) and "makes a path-shaped code span a file path, and leaves every other span its code": `web/src/a.ts` renders a button that carries `data-file-path` and holds the code element, with `decoration-dotted`; `application/json` and `ULT-19` return the code element the earlier renderer made, so a task ID keeps the chip `backlog` draws. Pass.
5. **The dialog's content.** Same file, "shows a file with line numbers, its path, its line count, its size and a copy control": the text, the numbers 1 to 3, `3 lines`, `1.5 KB` and the button `aria-label="Copy the file"`; it also asserts the panel asked the action for the path it was opened for. Pass. `PreviewPanel` is the dialog's content; the Radix portal renders nothing under `renderToStaticMarkup`, so `PreviewDialog`, the 15-line shell, is covered by criterion 9 instead.
6. **No text, one line.** Same file, "shows one line instead of text when the read has none": `No file at /repo/src/a.ts`, `Not a text file · 482.0 KB`, and a missing file names no size. Pass.
7. **The cut note.** Same file, "names the full size of a text it cut": `Showing the first 256 KB of 4.6 MB`. Pass.
8. **The three card headers.** `extensions/coding-tools/test/web/file-header.test.ts`, both cases, with the point filled by extension records as `test/web/points.test.ts` does. For read, write and edit, the provider is asked for `{path: '/repo/src/a.ts', label: 'a.ts'}`; the control carries `data-preview="/repo/src/a.ts"` and draws `a.ts`; the tool's name and its facts stay; the control matches no toggle's content. Without a provider the path stays inside the one toggle and no control appears. Pass.
9. **A click on a path in an answer.** Observed on a scratch server of this worktree's `src` (home `/tmp/ult19-preview.GasU`, conversation #1 seeded with two prompts, Chromium through `playwright-cli`). A click on `web/src/app/user-turn.tsx` in the answer opened the dialog with the file's 149 lines and `5.5 KB`, the header on one line with the copy and close controls, at 1440x900 and at 390x844, dark and light, matching `backlog/assets/ult-19/the-preview-dialog.png`. Escape closed it. The copy control called `navigator.clipboard.writeText` with 5626 characters that end with the file's last lines, so the whole text is copied. The page console held 0 messages, including warnings, after every step. The clipboard itself could not be read back: Chromium denies `clipboard-read` to this page.
10. **A click on a card's path.** On the same preview, the read card was opened (`149 lines` in its header), then its path was clicked: the dialog showed the whole file, whose last lines lie outside the card's visible excerpt, and the card's `data-state` stayed `open`. It also showed the shortened path `web/src/app/user-turn.tsx` in its header and the absolute path in its tooltip.
11. **The rest of the row.** On the same preview, a click on the card's facts `149 lines 20ms`, away from the path and the chevron, moved `data-state` from `open` to `closed`, and a second click back to `open`.
12. **The documents.** `extensions/files/README.md` is new: what the extension does, the read action and its boundary (user-only, which paths it reads), the content test, the cap, the shape rule, and that files that are not text get one line only. `extensions/coding-tools/README.md` gains the header section: why the three cards draw their own header row, the `coding-tools.file-preview` point, and what they show without a provider. `docs/extensions/core-tier.md` names `coding-tools.file-preview` in the web points. `pnpm check` passes on the documents, and `grep` finds each claim in its file.
13. **The review.** Recorded below.

### Drift from the approved plan

- `tsconfig.web.json` gains `extensions/files/path.ts`, a file outside the Files list: the web project must list every browser `.ts` (as it lists `extensions/attachments/limits.ts`), and `pnpm check` fails without it.
- `extensions/coding-tools/test/web/coding-tools-streaming.test.ts` gains `definePoint` and a pass-through `Provided` in its `@/sdk` mock, because `web.tsx` now imports `./ui.tsx` and `Provided`. No assertion changed.
- `PreviewPanel` and `PreviewDialog` take an optional `shown`: a card's path is absolute in the tool call and shortened on the screen, so the dialog names the shortened path while the read uses the real one. The first version, checked on the preview, showed the absolute path in the header.
- The dialog is `94vw` wide on a phone and `80vw` (up to 72rem) on a desktop. The approved mock shows a dialog about 80% of the window wide; a 48rem cap made it narrower in the first version.
- `path.ts` is its own module rather than part of `preview.tsx`, so the shape rule has a fast test at its own boundary.

### Mutation

- `pnpm test:mutation --mutate 'extensions/files/limits.ts:1-2,extensions/files/path.ts:1-12,extensions/files/refs.ts:1-18,extensions/files/server.ts:1-76,extensions/files/web.tsx:1-13,extensions/coding-tools/ui.tsx:15-17' --testFiles 'extensions/files/test/files.test.ts,extensions/files/test/web/path.test.ts,extensions/coding-tools/test/web/file-header.test.ts' --ignoreStatic`: 96 killed, 1 timeout, 5 survived, 3 no coverage.
  - `path.ts:9` `?? ''` is a dead branch: a string that holds `/` always has a last segment.
  - `server.ts:29` `catch {}` returns `undefined` either way; `server.ts:37` `drop <= 4` cannot differ, because a UTF-8 character is at most 4 bytes and at most 3 of its bytes fall off a cut; `server.ts:47` the array guard gives the same answer, because an array argument has no `path`; `server.ts:64` `size >= MAX_BYTES` at the cut argument only drops bytes a whole file cannot need; `server.ts:72` `finally {}` leaves a descriptor open, which no read of the API observes (a count of open files is unstable beside other test files).
  - `web.tsx`'s 3 no-coverage mutants were fixed by the test that imports the facet and reads its `provides` and `inlineCode`.
  - The timeout is `server.ts:37` `drop -= 1`, an endless loop; it counts as detected.
- `pnpm test:mutation --mutate 'extensions/files/preview.tsx:1-163' --testFiles 'extensions/files/test/web/path.test.ts,extensions/coding-tools/test/web/file-header.test.ts' --ignoreStatic --force`: 59 killed, 29 survived, 13 no coverage.
  - No coverage: the Radix shell and the two click handlers. The fast suite renders static markup and has no DOM, so no test can press a button; criteria 9, 10 and 11 check the click on a preview.
  - Survived: the Tailwind class names of the controls, which no fast test asserts and criterion 9 judges on the preview; and guards that the `FileRead` union makes always true (`text` exists only on `text` and `cut`, `size` on every state but `missing`, `open` false at first render).

### Checks run

- `pnpm check`: pass, 59 extensions, 124 edges, no cycles.
- `pnpm test extensions/files extensions/coding-tools test/web`: 588 tests pass.
- The failing run before the code: the three new test files failed on import of `preview.tsx`, `limits.ts` and `server.ts`, and `FilePreview` was undefined in `coding-tools/ui.tsx`.
- Preview: scratch server of this worktree's `src` (`ULTIMATE_HOME=/tmp/ult19-preview.GasU`, port 4799), `playwright-cli` session c208653. The user approved the round on the screenshots (message 2232).

## Review round 1, #213057, range 8601a5d8b..d4ba9a7ca: NEEDS CHANGES

- [P1] The call trace keeps the previewed file's text and path, which an agent reads in codemode (`extensions/files/server.ts`). **No change: user decision.** The user's words: "agents already can use bash to read any file in the system that they want. So this seems to be overengineering the solution. ... I would leave that for a follow-up task when I decide to work on hardening the system as a whole." I checked the preview's trace: the row holds the path and the first ~300 characters of every previewed file. No follow-up task is filed; the user decides when to file the hardening task.
- [P2] A read that failed after its size check left the dialog on "reading the file…". Fixed in `e6e98a92c`: `answer` reads the type and the size from the open handle, returns `missing` for a folder or a file it may not open, and any other failure rejects; `PreviewPanel` shows `Could not read <path> · <message>`.
- [P2] The byte cap could hide invalid text: the retry dropped up to 3 bytes after any failure. Fixed: `partialTail` reads the lead byte and its length, so only a character the cut split falls off; 0xff at the cap keeps the file not text. Tests: 2-, 3- and 4-byte characters at each included length, a whole character at the cap, and 0xff exactly at the cap.
- [P2] The padding and the range of a card's row no longer toggled it. Fixed: the first toggle holds the state mark, the name and `before`; the second holds `after`, the facts and the chevron; only the path control sits between them. Tests assert two triggers and that the control and the range match no toggle's content.
- [P2] The read header without a provider changed (a ` · ` separator, a range on a skill read, a shimmer for an empty path). Fixed: `FileHeader` takes `title`, the exact title each card drew before, and renders `ToolHeader` with it. Tests: a plain read, a ranged read, a skill read with a range (which shows none), a write, an edit, and a write or edit with no path (its shimmering verb).
- [P2] The fast tests did not prove all of criteria 4 and 8. Fixed: the task ID case passes a chip another renderer made and asserts it comes back unchanged; all three cards are covered with and without a provider.
- [P2] The preview record did not complete criteria 9 and 10. Re-observed on this tip, below.
- [P2] The `finally` handle closure is not an equivalent mutant. Fixed: `answer` closes the handle it was given, and a fake-handle test asserts the close for text, folder and binary answers.
- [P2] The cap test derived its expected limit from `MAX_BYTES`. Fixed: the test holds `CAP = 262_144` and asserts `MAX_BYTES` equals it.
- [P3] The dialog did not restore focus to its opener. Fixed: `PreviewDialog` takes the opener's ref and `onCloseAutoFocus` focuses it. Observed on the preview: Escape returns the focus to the card's path.
- [P3] The copy control promised the whole file when the text is cut. Fixed: its `aria-label` and `title` say `Copy the preview` in the cut state.

**Decisions.** User, message 2243: the trace exposure is not a new hole, because agents already read files with bash; no core change, and hardening the system is a later task of the user's. User, message 2246: the Files list adds `tsconfig.web.json` with the one line `extensions/files/path.ts`; without it the web type-check fails, as `extensions/attachments/limits.ts` shows.

**Choices recorded, not user decisions** (each is in `extensions/files/README.md`):
- A call that names no conversation the harness lists resolves a relative path against the project folder. The UI always sends the shown conversation, so the fallback only keeps the action total.
- Text is UTF-8 only: a UTF-16 file is not text here and answers `Not a text file`. The approved decision leaves the set of encodings open, and the criterion is about bytes that do not decode as text.

### Round 2 preview, `<src tip e6e98a92c>`

Scratch server of this worktree's `src` (`ULTIMATE_HOME=/tmp/ult19-preview.GasU`, port 4799), conversation #1, Chromium through `playwright-cli`. I asked the agent to read `web/src/app/user-turn.tsx` with `offset 1, limit 5`, so its card asked for 5 lines:
- The card header read `read web/src/app/user-turn.tsx:1-5   5 lines 17ms`, with two triggers.
- A click on its path opened the dialog with the whole file: 5822 characters, 149 lines and `5.5 KB`, including `skillInput` at line 26, which the card's 5-line excerpt does not show. The card's `data-state` stayed `open`.
- Escape closed the dialog and the focus moved back to the card's path control (`inCard: true`, its `title` is that path).
- A click on the range `:1-5` moved the card `open` → `closed`, a second click back to `open`; a click on `read` closed it.
- The page console held 0 messages (errors and warnings alike).
- Screenshots at 1440x900 (dark, dialog over the ranged card) and 390x844 (light, the dialog), and the light card with its range. Saved at `/tmp/playwright-cli/c208653-r2-*.png` for the round; the user approved the round (message 2246).

### Mutation, final ranges (after the review fixes)

- `--mutate 'extensions/files/server.ts:1-99' --testFiles 'extensions/files/test/files.test.ts'`: 116 killed, 5 survived, 0 no coverage. Survivors, all equivalent: `decode`'s `catch` returns `undefined` either way; a cut buffer is always the cap, so `Math.max(3, …)` cannot change the loop bound; `size > MAX_BYTES` at the cut argument cannot drop a byte of a file of exactly the cap; `typeof args === 'object'` answers the same for JSON arguments without a `path`.
- `--mutate 'extensions/files/path.ts:1-11'`: 21 killed, 1 no coverage (`?? ''` on a span that holds `/` is a dead branch).
- `--mutate 'extensions/coding-tools/web.tsx:77-88,extensions/coding-tools/web.tsx:146-201' --testFiles 'extensions/coding-tools/test/web/file-header.test.ts,extensions/coding-tools/test/web/coding-tools-streaming.test.ts' --ignoreStatic --force`: 10 killed, 0 survived.
- `--mutate 'extensions/files/preview.tsx:1-204'`: 60 killed, 32 survived, 18 no coverage. All in three groups: the Radix dialog shell and the two click handlers, which the static-markup suite cannot press (criteria 9 to 11 check them on the preview); Tailwind class names, which no fast test asserts and criterion 9 judges on the preview; and guards the `FileRead` union makes always true (`text` exists only on `text` and `cut`, `size` on every state but `missing`, `open` false at first render).

## Review, #213057, range 8601a5d8b..af9100723: NEEDS CHANGES, with the one open finding decided by the user

Five rounds on the same reviewer, each over the new range:
- round 1 `8601a5d8b..d4ba9a7ca`: NEEDS CHANGES, 1 P1, 8 P2, 2 P3.
- round 2 `d4ba9a7ca..e6e98a92c`: NEEDS CHANGES, 1 earlier P2 partly open, 3 new P2.
- round 3 `e6e98a92c..765704425`: NEEDS CHANGES, 1 new P2 (the pipe's blocking open), 1 new P3, the rest fixed.
- round 4 `765704425..dcf91e023`: NEEDS CHANGES, 1 new P2 (the flag test could pass while the action opened blocking), 2 partly open.
- round 5 `dcf91e023..684373598` and `684373598..af9100723`: no new code findings; the only open P2 was the test-evidence exception, which the user approved in message 2262.

### Findings and their result

- [P1] The trace keeps the previewed file's text and path, readable by an agent in codemode (`extensions/files/server.ts`). **No change: user decision 2243.** Agents already read any file with bash, so the trace adds no access; hardening the system is a later task of the user's, and no core change (`sealedActions`) is made.
- [P2] A failed read left the dialog on "reading the file…": fixed (`answer` returns `missing` for a file it may not open or that is gone, other failures reject, the panel shows `Could not read <path> · <message>`).
- [P2] The cap could hide invalid text: fixed (fatal streaming decode; a cut holds back only the character it split). The follow-up round found the second-byte range was still checked by hand; fixed by the streaming decoder.
- [P2] Parts of the card row did not toggle: fixed (the name and skill in the first toggle, the range, facts and chevron in the second, only the path control between them).
- [P2] The read header changed without a provider: fixed (the exact title each card drew is passed to `ToolHeader`).
- [P2] The fast tests did not prove criteria 4 and 8: fixed (the chip comes back unchanged from a prior renderer; all three cards with and without a provider; the control's title carries the real path).
- [P2] The preview record did not complete criteria 9 and 10: fixed by the round-2 and round-3 previews (a ranged read, the card kept open, the focus returned, the copy success state and the intercepted text).
- [P2] The failing run before the change: see the evidence exception below.
- [P2] The `finally` handle closure was not equivalent: fixed (`answer` closes the handle it was given, asserted with a fake handle for text, folder and binary).
- [P2] The cap test derived its limit from `MAX_BYTES`: fixed (the literal `262_144`).
- [P2] A named pipe could block the preview: fixed (the open is non-blocking; the handle's type decides).
- [P2] `ENOTDIR` showed a read error: fixed (`missingCode` answers for `ENOENT`, `ENOTDIR`, `EACCES`).
- [P2] The permission test depended on the process's privileges: fixed (the `chmod 000` case is gone; `missingCode` and a NUL path are tested).
- [P2] A refresh failure hid the error behind stale text: fixed (the error wins, and no copy control then).
- [P2] A long path clipped the facts and chevron: fixed (`min-w-max` on the second toggle; measured at 390 px, the path 64-254, the facts 292-330, the chevron's edge 380 inside the card).
- [P2] The named-pipe test could block its own worker: fixed (the test is gone; a fake opener asserts the flags the action passes).
- [P2] The flag test could pass while the action opened blocking: fixed (`openFile` takes the opener; the fake receives the path and exactly `openFlags`).
- [P2] The fast test did not press the path handler: fixed (state replay in `extensions/files/test/web/preview-control.test.ts` presses the card's path and the code span, renders again, and asserts the read was asked for the real path; checked against the shortened-label regression, which failed with `[{ path: 'a.ts' }]`).
- [P2] The mutation record was grouped, or missed changed lines: fixed (per-line dispositions below; the card's changed lines score 100 percent, `server.ts` 97.89 percent, the panel 91.15 percent).
- [P2] The test-evidence exception: **user decision 2262.** The user accepted the recorded regression checks, the mutation results and the browser checks in place of a run from before the original feature existed and of the fast coverage of the focus return and the shell's close control.
- [P3] The dialog did not restore focus: fixed (`onCloseAutoFocus` focuses the opener; observed on the preview).
- [P3] The copy control promised the whole file when cut: fixed (`Copy the preview`, asserted).
- [P3] The long-path test claimed truncation: fixed (named a markup check; truncation is the browser measurement).

### Mutation, final ranges

- `extensions/files/server.ts:1-115`: 93 killed, 2 survived, 0 no coverage. Equivalent: a fatal decode's `catch` returns `undefined` either way; `typeof args === 'object'` answers the same for JSON without a `path`.
- `extensions/coding-tools/web.tsx` changed lines (77-88, 96, 146-201, 221, 234, 280, 293): 10 killed, 0 survived.
- `extensions/files/preview.tsx:1-210`: 104 killed, 5 survived, 4 no coverage, 2 ignored. Survived: the panel's union guards (`FileRead` carries `text` only on `text` and `cut`, `size` on all but `missing`), one class name, and `showCloseButton={false}`, whose mutant adds the shell's own X, checked as a single X on the preview. No coverage: `onCloseAutoFocus`, where a ref does not attach under `renderToStaticMarkup`, and the focus return is a browser check. Ignored static mutants: the `CONTROL` class constant (no test asserts a Tailwind class; the preview checks the control) and the `lines` definition (asserted by the panel's `0 lines`, `1 line`, `2 lines`, `3 lines`).
- `extensions/files/path.ts:1-11`: 21 killed, 1 no coverage (`?? ''` on a span that holds `/` is a dead branch).

### Final checks on the submitted tip

- `pnpm check`: pass, 59 extensions, 124 edges, no cycles.
- `pnpm test extensions/files extensions/coding-tools test/web`: 605 tests pass.
- The `pnpm test` count in the commit messages of the round that said 604 was that round's count; the tip runs 605.

## Review of the merge, #213057, range af9100723..e53c40d9: APPROVED

The first submit conflicted on the `src` submodule pointer, so the branch merged main's `ulti-agent-main` (the lineage split and the ledger commits). The reviewer covered only that resolution and found no blocking or non-blocking finding and no new scope decision. The reviews now cover `8601a5d8b..e53c40d9`, the submitted tip.

- `extensions/files/`, the `coding-tools.file-preview` point and the card header survived. The only task file the merge changed is `docs/extensions/core-tier.md`: line 50 still names `coding-tools.file-preview`, and the rest is main's lineage wording and `messages.posted`. No conflict markers, no duplicated prose, no stale branch references in either README.
- On the merged tree: `pnpm check` passes (59 extensions, 125 edges) and `pnpm test extensions/files extensions/coding-tools test/web` runs 605 tests, all passing.
- The earlier findings stay settled as recorded above, including the user's decisions on the trace (2243) and the evidence exception (2262).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-14T13:44:33Z

---

Landing audit #215705 checked 7d8c0a4: passed.
- Criterion 1: met. `extensions/files/test/files.test.ts`, 'resolves a relative path against the conversation folder, and an absolute or ~/ path as written': two roots hold different text at `src/a.ts`, conversation 7 reads `second\n`, and the absolute and `~/` reads return `first\n` and `home\n`. The task notes record the suite passing on the submitted tip.
- Criterion 2: met. Same file, 'says why it has no text: the file is gone, or its bytes are not text': `{ state: 'missing', path }` for a gone path and for a folder, and `{ state: 'binary', path, size }` for a PNG and for bytes that are not text, each with the path.
- Criterion 3: met. Same file, 'returns the first 256 KB of a longer text, as cut, with its full size': the text is exactly the first `262_144` characters, the state is `cut` and the size is `CAP + 1000`; a file of exactly the cap is `text`.
- Criterion 4: met. `extensions/files/test/web/path.test.ts`, 'makes a path-shaped code span a file path, and leaves every other span its code': `web/src/a.ts` draws `data-file-path`, keeps its code element and gets the dotted underline; `application/json` comes back as its own code; a `ULT-19` chip made by another renderer comes back unchanged.
- Criterion 5: met. Same file, 'shows a file with line numbers, its path, its line count, its size and a copy control': known text `one\ntwo\nthree\n`, path `/repo/src/a.ts`, the numbers 1 to 3, `3 lines`, `1.5 KB` and the control `aria-label="Copy the file"`; it also asserts the panel asked the action for its path.
- Criterion 6: met. Same file, 'shows one line instead of text when the read has none': `No file at /repo/src/a.ts` with no size and no copy control, and `Not a text file · 482.0 KB` for the binary state.
- Criterion 7: met. Same file, 'names the full size of a text it cut, and copies only what it shows': the cut note holds `Showing the first 256 KB of 4.6 MB`, the count continues as `1 line+`, and the copy control is named `Copy the preview`.
- Criterion 8: met. `extensions/coding-tools/test/web/file-header.test.ts`, 'shows the path as a control of its own on the read, write and edit cards', fills the point from extension records as `test/web/points.test.ts` does. For all three cards the control carries `data-preview="/repo/src/a.ts"` while it draws `a.ts`, the tool name and its facts stay, the control never sits inside a toggle, and the second toggle folds the card. 'keeps the header it has today while no extension previews a file' asserts one toggle with the path inside it and no `data-preview`. The real path reaches the click handler in `extensions/files/test/web/preview-control.test.ts`, 'opens the preview of the real path, not of the shortened label'.
- Criterion 9: met. The task notes record the click on `web/src/app/user-turn.tsx` in an answer opening the dialog with the file's 149 lines and `5.5 KB` at 1440x900 and 390x844 in dark and light, matching `backlog/assets/ult-19/the-preview-dialog.png`; the copy control handed `navigator.clipboard.writeText` 5626 characters that end with the file's last lines, and the page console held 0 messages. The notes also record the user's approval of the preview rounds on the screenshots (messages 2232, 2246 and 2259).
- Criterion 10: met. The task notes record a read with `offset 1, limit 5` whose path was clicked: the dialog showed the whole 149-line file, including `skillInput` at line 26, outside the card's 5-line excerpt, and the card's `data-state` stayed `open`.
- Criterion 11: met. The same preview record shows a click on the range `:1-5`, away from the path and the chevron, moving the card from `open` to `closed`, and a second click back to `open`. The later row-height commit `dcf91e023` keeps the range in the folding toggle, and the review checked that row again.
- Criterion 12: met. The three documents changed in the tip. New `extensions/files/README.md` names the read action, its states, which paths it reads, the content test, the 256 KB cap and the shape rule. `extensions/coding-tools/README.md` says why the three cards draw their own header row, names `coding-tools.file-preview` and states the header they show without a provider. `docs/extensions/core-tier.md` lists `coding-tools.file-preview` among the web points.
- Criterion 13: met. The task notes hold 'Review, #213057, range 8601a5d8b..af9100723', which ends at the submitted source tip, and the later review round `684373598..af9100723` adds no code finding. Every P0 to P2 finding has a result: the P1 trace finding is `No change: user decision 2243`, the fixes name commits inside the range (`e6e98a92c`, `765704425`, among others), and the last open P2, the test-evidence exception, is `user decision 2262`.

---

author: landing-audit
created: 2026-12-14T13:51:33Z

---

Landing audit #215705 checked 144649c: blocked.
- Criterion 1: met. Audit #215705 checked commit 7d8c0a4, with `src` at `af9100723`. The merge since it changes no file under `extensions/files/` or `extensions/coding-tools/`: `git diff af9100723 e53c40d9` names neither folder. The task text, the divergence and the override reason (none) change nothing that this criterion rests on, so the earlier verdict holds: `extensions/files/test/files.test.ts` reads `second\n` for the second folder, and `first\n` and `home\n` for the absolute and `~/` paths.
- Criterion 2: met. Audit #215705 checked commit 7d8c0a4. `extensions/files/test/files.test.ts` is byte-identical in the merged tree, so its two states still hold: `{ state: 'missing', path }` for a gone path and `{ state: 'binary', path, size }` for bytes that are not text.
- Criterion 3: met. Audit #215705 checked commit 7d8c0a4. The cut test and `extensions/files/limits.ts` are unchanged in the merged tree, so the state `cut`, the exact first `262_144` characters and the full size still hold.
- Criterion 4: met. Audit #215705 checked commit 7d8c0a4. `extensions/files/test/web/path.test.ts` and `extensions/files/path.ts` are unchanged in the merged tree, so `web/src/a.ts` still becomes a path control, `application/json` keeps its code, and the `ULT-19` chip comes back unchanged.
- Criterion 5: met. Audit #215705 checked commit 7d8c0a4. `extensions/files/preview.tsx` and its test are unchanged in the merged tree, so the dialog still shows the known text with numbers 1 to 3, the path, `3 lines`, `1.5 KB` and the copy control.
- Criterion 6: met. Audit #215705 checked commit 7d8c0a4. The panel and its test are unchanged in the merged tree, so `No file at /repo/src/a.ts` and `Not a text file · 482.0 KB` still hold.
- Criterion 7: met. Audit #215705 checked commit 7d8c0a4. The cut note is unchanged in the merged tree: `Showing the first 256 KB of 4.6 MB`.
- Criterion 8: met. Audit #215705 checked commit 7d8c0a4. `extensions/coding-tools/test/web/file-header.test.ts`, `extensions/coding-tools/web.tsx` and `extensions/coding-tools/ui.tsx` are unchanged in the merged tree, so the control outside the toggle, the real path reaching the provider, and the header without a provider still hold.
- Criterion 9: met. Audit #215705 checked commit 7d8c0a4. The recorded preview observation and the user's approval of the rounds (messages 2232, 2246, 2259) still hold, and the preview source files are unchanged in the merged tree.
- Criterion 10: met. Audit #215705 checked commit 7d8c0a4. The recorded preview still shows the clicked card path opening the whole file with text outside the excerpt, and the card kept open. The merged tree does not change the card or dialog files.
- Criterion 11: met. Audit #215705 checked commit 7d8c0a4. The recorded preview still shows a click on the range folding and unfolding the card, and the merged tree does not change the card's row.
- Criterion 12: met. I checked this criterion again because the merge changed `docs/extensions/core-tier.md`, which the earlier verdict rested on. The merged document still lists `coding-tools.file-preview` among the web points (line 50), and `extensions/files/README.md` and `extensions/coding-tools/README.md` are unchanged from the reviewed tip, so all three documents still record the point, the read action and the reason for the card header.
- Criterion 13: unmet. The last reviewed range ends at the source commit `af9100723`. The submitted source tip is `e53c40d9`, a merge of the local `ulti-agent-main` into the branch, and 38 commits follow the reviewed tip (`git log af9100723..e53c40d9`). The merge resolves a conflict in `docs/extensions/core-tier.md`, a document this task changed. The task notes hold no Review section for the merge, and the branch conversation holds no review round for it.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 2e5d36ee8d2e38c074c3c69b25205366ae9c8f03 on main (#30170), 3 commits.

A path in an agent's message, or the path of a read, write or edit card, opens a preview dialog with the file's whole text up to 256 KB, its line numbers, path, line count, size and a copy control, or one line that says why there is no text. Criteria 1 to 8 rest on fast tests in the merged tree, criteria 9 to 11 on the recorded preview rounds and the user's approval of them, and criterion 12 on the three updated documents. The review now covers the merge to the submitted source tip `e53c40d9` and approves it with no finding, and the earlier findings stay settled by commits in the range and by the user's decisions 2243 and 2262. The change has not landed yet; the lander runs the full checks after this audit.
<!-- SECTION:FINAL_SUMMARY:END -->

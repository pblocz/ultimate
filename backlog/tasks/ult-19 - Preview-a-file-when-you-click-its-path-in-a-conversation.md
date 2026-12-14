---
id: ULT-19
title: Preview a file when you click its path in a conversation
status: To implement
assignee: []
created_date: '2026-12-05T23:31:41Z'
updated_date: '2026-12-14T01:17:53Z'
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
- [ ] #1 A relative path resolves against the conversation's working directory, and an absolute path or one that starts with `~/` is read as written. Check: one fast test with two temporary folders that hold different text at `src/a.ts`: the read for a conversation in the second folder returns that text, and the read of an absolute path and of a `~/` path returns their files' text.
- [ ] #2 The read says why it has no text: the file is gone, or its bytes do not decode as text. Check: one fast test with a missing path and with a file of bytes that are not text: each returns its own state and the path.
- [ ] #3 A file above 256 KB returns its first 256 KB, the cut state and its full size. Check: one fast test with a file whose bytes differ across the cap: the returned text is exactly the first 256 KB and the size is the full one.
- [ ] #4 A path-shaped code span becomes a clickable path, a code span that is not path-shaped keeps its code, and a task ID still becomes the task chip. Check: one fast render test of the inline code contribution with `web/src/a.ts`, `application/json` and `ULT-19`.
- [ ] #5 The dialog shows a file's text with line numbers, its path, its line count, its size, and a copy control. Check: one fast render test of the dialog with a fixture whose text, path, line count and size are known.
- [ ] #6 The dialog shows one line instead of text when the read has none: `No file at <path>` for a file that is gone, and `Not a text file · <size>` for bytes that are not text. Check: one fast render test of the dialog with each state.
- [ ] #7 The dialog shows the note that names the full size of a text that is cut. Check: one fast render test of the dialog with a cut read: the note holds the full size.
- [ ] #8 The read, write and edit cards show the path on the header as a control of its own beside the toggle when an extension provides the preview, and their header stays as it is today when none does. The control carries the file's real path, not its shortened label. Check: fast render tests of the three cards with the point provided by extension records, as `test/web/points.test.ts` does, and without it: with a provider, the control is outside the toggle, the tool name and the facts are still there and the handler gets the real path; without one, the path stays inside the toggle and no preview control appears.
- [ ] #9 A click on a path in an agent's message opens the dialog with that file's text. Check: in a preview of this branch, click `web/src/app/user-turn.tsx` in an agent's message; the dialog shows the file's text, the appearance matches the approved mock, its copy control puts the whole text on the clipboard, and the page console holds no error.
- [ ] #10 A click on the path of a read card opens the whole file, and the card keeps its open state. Check: in a preview of this branch, open a read call whose card shows an excerpt, then click the path on the card; the dialog shows text that lies outside the excerpt, and the card is still open.
- [ ] #11 A click on the rest of a card's row still folds and unfolds it. Check: in the same preview, click the row of a read card away from its path and its chevron; the card folds, and a second click unfolds it.
- [ ] #12 The three documents record the new point and what the read action reads, and `extensions/coding-tools/README.md` says why the three cards keep a header of their own and what they show without a provider. Check: the observation of `extensions/files/README.md`, `extensions/coding-tools/README.md` and `docs/extensions/core-tier.md`.
- [ ] #13 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
<!-- SECTION:NOTES:END -->

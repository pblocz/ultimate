---
id: ULT-19
title: Preview a file when you click its path in a conversation
status: To refine
assignee: []
created_date: '2026-12-05T23:31:41Z'
updated_date: '2026-12-14T01:05:22Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->

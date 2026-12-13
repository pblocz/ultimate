---
id: ULT-53
title: A side chat cannot receive an image
status: Done
assignee: []
created_date: '2026-12-06T20:43:16Z'
updated_date: '2026-12-13T17:27:32Z'
labels:
  - ui
  - lineage
dependencies: []
ordinal: 64000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "a side-chat can not receive an image".

The cause is not investigated. A related fact from the code: the composer mode contract (`web/src/sdk/types.ts`, `ComposerMode`) says "Inline images never go along" for a mode such as `side-chat`, so an image attached to the draft that starts a side chat is dropped. Whether the same limit applies inside an open side chat is not checked.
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
## Triage 2026-12-09, checked at 98f09ab1

Origin: #32789, "Add a bug: a side-chat can not receive an image". Created in d8b7e67bf. Siblings: none.

Record: type none; no criteria and no plan; 1 open point in the task: whether the same limit applies inside an open side chat.

Estimate: complexity 3, effort 3, uncertainty 3; likely split.
- Two owner folders: `web/` (`sdk/types.ts`, `app/composer.tsx`) and `extensions/side-chat/` (`web.tsx`, `refs.ts`, `server.ts`), 5 files. One open point that needs the user (which path must carry the image), and one claim that was read but not run.

Claims tested:
- "the composer mode contract (`web/src/sdk/types.ts`, `ComposerMode`) says "Inline images never go along"": holds. Evidence: `grep -n 'Inline images never go along' web/src/sdk/types.ts` returns `309:`, in the comment above `export interface ComposerMode` at `311`.
- "an image attached to the draft that starts a side chat is dropped": false. Evidence: `grep -n 'Images stay here' web/src/app/composer.tsx` returns `518: setError('Images stay here: remove them to send elsewhere')`, inside `if (target && images.length)` at `517`, with `const target = legacy ?? mode` at `421`: Send refuses the draft and the image stays in it, so nothing is dropped.
- "a side chat starts with the text only": holds. Evidence: `extensions/side-chat/refs.ts:22` declares `OpenAction` as `{ text: string }`, and `extensions/side-chat/server.ts:316` throws `Expected nonempty text`.
- "an image reaches an open side chat": not tested. Evidence: `extensions/side-chat/web.tsx:76` returns no composer mode for a side chat, and the guard at `web/src/app/composer.tsx:517` needs a target, so nothing in the code blocks the image; a test needs a render test of the composer in a scoped side chat conversation, and this checkout has no DOM test setup.
- Title: the title claims more than the description or the code shows.

Paths checked: `web/src/sdk/types.ts`, `web/src/app/composer.tsx`, `extensions/side-chat/web.tsx`, `extensions/side-chat/refs.ts`, `extensions/side-chat/server.ts`.

Context:
- Today: the Side chat composer mode sends only the draft text to `side-chat.open`, and Send refuses a draft that holds an image with "Images stay here: remove them to send elsewhere". Once a side chat is open, its pane shows a normal composer scoped to the side chat conversation, with no mode. The error text was added in `c335af481` (2026-10-22), before this task.
- Related: ULT-46, the other composer mode, shares `web/src/app/composer.tsx`, with a different outcome (a folder picker for a branch).
- Related: ULT-51 and ULT-52 share `extensions/side-chat/web.tsx`, with different outcomes (ending a side chat, minimizing it on a click outside).
- Milestone: none; m-5 fits, because it holds ULT-47, ULT-51 and ULT-52, all in `extensions/side-chat/`.

Suggestions:
- milestone: m-5, because its tasks are the other side chat tasks ULT-47, ULT-51 and ULT-52.
- type: bug, because the origin message asks for a bug and the task is a defect report.

Questions for the user:
- Was the image refused while starting a side chat from the Side chat mode, or inside a side chat that was already open? The code shows the refusal on the first path and no block on the second.
- Should a new side chat carry the draft's image, or does the rule "inline images never go along" stay for every composer mode? The task does not say which result it wants.

Not checked: the rendered refusal and the rendered paperclip in a side chat, which need a browser; whether the fork's model accepts images; the cost of a `ComposerMode.send` signature change for the other mode in ULT-46.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed without implementation. ULT-95.2 replaces side chat, whose first message carried text only, with threads. A thread's own composer is the ordinary conversation composer, which takes images and files. The `Thread` composer mode in ULT-95.2 sends text only, which is the same limit the other composer modes have.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: ULT-37
title: Start a go-back before the message you pick, not after it
status: To refine
assignee: []
created_date: '2026-12-06T14:13:55Z'
updated_date: '2026-12-09T23:57:52Z'
labels:
  - ui
  - lineage
milestone: m-6
dependencies: []
priority: medium
type: feature
ordinal: 45000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I want to add a task to modify or properly implement the go back to here feature. At the moment when you click it goes to the point after the message, which is not really useful, as if you make a mistake when types it will always be there. On pi you can actually go back to any point, even mid turn agent messages."

## Today

The hover action on a message passes that message's entry ID as the point to go back to. The context is cut at that entry, so the message stays and everything after it leaves the context. `views()` in `extensions/lineage/rewind.ts` sends the entries whose ID is above the point to the set-aside path. A prompt typed by mistake therefore stays, and only the turn after it is set aside.

The action is a message action (`extensions/lineage/web.tsx`, `messageActions: [GoBackAction]`), so it sits only on a rendered message.

## The two options

1. A go-back starts before the selected message. The message that carries the button is also set aside, so a mistaken prompt leaves the context.
2. A go-back starts at any point. The user picks any entry, including an assistant message in the middle of a turn, and the context ends there. This is what pi does.

Option 1 keeps the action where it is today. Option 2 needs a control that is not attached to message text, because a point in the middle of a turn is not always a rendered message. One design can carry both: the default point is before the message, and another point is available from a divider or a gutter.

## Open question

Which option, and when both, how the user picks a point that is not a message.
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
## Triage 2026-12-09, checked at fa296a55

Origin: #18757, "if there is not task for this, I want to add a task to modify or properly implement the go back to here feature. At the moment when you click it goes to the point after the message, which is not really useful, as if you make a mistake when types it will always be there. On pi you can actually go back to any point, even mid turn agent messages. There are two options: go back goes to the point before the message, or we allow arbitrary go backs, so I can select to go back before it". Created in b51bfeebf. Siblings: none.

Record: type feature; no criteria and no plan; 1 open point in the task.

Estimate: complexity 3, effort 3, uncertainty 3; likely split.
- The action, the dialog, the rewind task, the action refs, two test files and the README all sit in `extensions/lineage/`, which is 6 files in one owner folder. Option 2 adds a control that is not a message action, and `web/src/` owns the transcript, so that option spans two owner folders. The one open point needs the user.

Claims tested:
- "The hover action on a message passes that message's entry ID as the point to go back to.": holds. Evidence: `sed -n '175,192p' extensions/lineage/rewind.tsx` shows `GoBackDialog entry={entry}`, which reads `id: at` from the entry and calls `api.action(RewindAction, { conversation, at, summarize })`.
- "The context is cut at that entry, so the message stays and everything after it leaves the context.": holds. Evidence: `npx vitest run extensions/lineage/test/lineage-rewind.test.ts -t 'goes back in place'` passes, and the test asserts the context is `['one', 'echo one']` plus the note after a go-back to the user message `one`.
- "`views()` in `extensions/lineage/rewind.ts` sends the entries whose ID is above the point to the set-aside path.": holds. Evidence: `grep -n 'entry.id > at' extensions/lineage/rewind.ts` returns line 336 in `views()` and line 99 in `rewindPlan`, which pushes `omit`.
- "The action is a message action (`extensions/lineage/web.tsx`, `messageActions: [GoBackAction]`), so it sits only on a rendered message.": holds. Evidence: `grep -n 'messageActions' extensions/lineage/web.tsx` returns `736:  messageActions: [GoBackAction]`, and `web/src/sdk/registry.ts:559` lists only `messageActions` and `messageDetails` as per-message contributions, with no per-entry one.
- "go back goes to the point before the message": holds (absent today). Evidence: `extensions/lineage/refs.ts:94-97` gives `RewindAction` the arguments `{ conversation: number; at: number; summarize?: boolean }` and no way to name a point before an entry, and `refusal` in `rewind.ts:69-73` refuses an `at` that is not an existing entry.
- "On pi you can actually go back to any point, even mid turn agent messages.": holds for this code. Evidence: `npx vitest run extensions/lineage/test/lineage-rewind.test.ts -t 'goes back over a suffix of tool results only'` passes, and `lineage-rewind.test.ts:398` goes back to a mid-turn assistant entry with `at: assistant`.
- "a point in the middle of a turn is not always a rendered message": not tested. A test needs the UI; the transcript renders a row for every entry (`web/src/app/transcript.tsx:534`).
- Title: claims more than the description shows. The title fixes option 1 ("before the message you pick"), while the description holds option 1 against option 2 and one open question.

Paths checked: `extensions/lineage/rewind.ts`, `extensions/lineage/rewind.tsx`, `extensions/lineage/web.tsx`, `extensions/lineage/refs.ts`, `extensions/lineage/README.md`, `extensions/lineage/test/lineage-rewind.test.ts`, `web/src/app/message-actions.tsx`, `web/src/sdk/registry.ts`, `web/src/app/transcript.tsx`.

Context:
- Today: one message action, "Go back to here", on a stored message of a conversation that is not a root. It opens a confirm dialog fed by `rewindPreview { conversation, at }`, and `rewind` sets aside every entry whose id is above `at` and adds one note. The server accepts any entry id, including a mid-turn assistant entry, so the pick is the only limit, and no control exists on a divider or a gutter.
- related: ULT-6, shares `extensions/lineage/rewind.ts` (the `WorkspacesApi` need) and has a different outcome, the Git decoupling.
- Milestone: none; no milestone fits, because m-0 is the Backlog extension, m-1 is the Git decoupling with the lineage tasks ULT-6 and ULT-76, m-2 is usage, m-3 is the remote server UI, m-4 is tools and m-5 is side chats, and none holds a go-back or message-point task.

Questions for the user:
- Which option does the task take: a go-back that starts before the picked message, or arbitrary points also from a divider or a gutter, because the task's own open question asks it and the server accepts any entry id, so the second option needs a new control and no change to the rewind task.

Not checked:
- The mid-turn rendering claim, because it needs the UI.
- The e2e test `extensions/lineage/test/e2e/lineage-rewind.test.ts`, not run.
- No other doc names a go-back besides `extensions/lineage/README.md`, and that page was read, not changed.
<!-- SECTION:NOTES:END -->

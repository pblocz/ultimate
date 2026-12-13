---
id: ULT-95.5
title: Keep server notices and failed runs in Inbox
status: To refine
assignee: []
created_date: '2026-12-12T01:53:35Z'
updated_date: '2026-12-13T21:16:45Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: feature
ordinal: 116000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Make Inbox the place to find and dismiss server notices and failed runs, in addition to unanswered questions. Keep all server notices regardless of severity, as upstream does. Do not add ordinary logs or temporary browser feedback to Inbox. Keep question cards, direct user approval, and the existing division between `messages` and `questions`. Do not reintroduce to-dos.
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
## Research for refinement

- User decision in conversation #124345: keep server notices and failed runs in Inbox, as upstream does. Retain notices regardless of their severity. A server notice is an explicit event, not an ordinary log or a browser confirmation. Keep browser feedback temporary.
- Upstream: [One Board commit](https://github.com/HazAT/ultimate/commit/77bbc673b), [Inbox behavior](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/inbox/README.md), and [server implementation](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/inbox/server.ts#L231). Upstream listens to `ultimate.notice` and failed-run events. Same-text notices share one open item. Watchdog still reports failures even if Inbox does not process them. Upstream also stores to-dos in Inbox and moved question handling into Messages; neither is in our scope.
- Our [Inbox](../../extensions/inbox/README.md) currently reads open questions from Messages and owns no server state. Our [Notices](../../extensions/notices/README.md) shows server and browser feedback as temporary pop-ups. Inspect current notice producers, Watchdog's failure report, and event delivery before choosing how to store and deduplicate dismissible items.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md): Inbox displays what needs attention. `messages` owns question and answer formats, `questions` owns card rendering, and Watchdog owns failure reports. Keep direct user approval and existing question links. Ordinary logs and to-dos are out of scope.

## Refinement in progress, #20066

- **User decision: every reported failed run.** The Inbox lists and counts a failed run of any conversation, also when watchdog told its coordinator or @ultimate. Upstream's `owner` field and its For you / Questions / To-dos filter are not ported, so the item carries no owner. Reason: the user asked to find failed runs in the Inbox, and upstream v2 lists them all.
- **User decision: every server notice.** The host must record each server notice as an `ultimate.notice` event, as upstream main does (750de97: `recordNotice` in `server/main.ts` for a core notice, buffered until storage opens, and in `server/api.ts`), so the extension manager's notices reach the Inbox too. Today only an extension facet's `host.notice` is recorded (`server/extensions.ts:522`, `:1358`); the rest reach the browser as a toast and are lost. This changes `server/`, so the branch needs a restart. It overlaps ULT-73 (a web build failure as a durable record).

## Refinement in progress, #20066, scope decisions

- **User decision: the provided items point is in scope.** The Inbox declares a web point (`inbox.items`, upstream's `InboxItems`) that another extension provides its own rows on: `{key, at, conversation?, tag, title, gist?, pane}`. No extension provides it in this fork yet, so the branch adds the point and proves it with a test provider.
- **User decision: a questions-only view is in scope.** A command palette command opens the Inbox showing only the question rows. A card link was named as the reason a questions view helps.
- **User decision, left out:** the app icon badge (no `setAppBadge` in the fork; a browser capability of its own) and card links in transcripts (no card-link code here; transcript work in `web/` or `messages`). Named as follow-up ideas, not gaps.

## Refinement in progress, #20066, the toast stays

- **User decision: a server notice keeps its toast for now.** The notice is recorded as an event and also stays a browser toast; the user can remove the toast later. So `server/main.ts` keeps `events.emit('notice', …)` and the facet's `notice(message)` call, and adds the recording. Not a change to `extensions/notices`.
<!-- SECTION:NOTES:END -->

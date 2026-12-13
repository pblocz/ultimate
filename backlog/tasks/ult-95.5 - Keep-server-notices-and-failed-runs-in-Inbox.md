---
id: ULT-95.5
title: Keep server notices and failed runs in Inbox
status: To refine
assignee: []
created_date: '2026-12-12T01:53:35Z'
updated_date: '2026-12-13T22:28:05Z'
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

## Refinement in progress, #20066, the look is approved

- **User decision: keep the approved look.** Five panels in `/home/pabz/refine/ult-95.5/inbox-mock.png` (built from `mock.html` with the app's own stylesheet and classes): desktop with a notice selected; desktop with a failed run selected; the phone list; a phone item; the questions-only view. Rows keep today's shape, the reading pane gets **Dismiss**, and a failed run also gets **Open in branch #id**.
- **Approved as part of the look:** a visible `All · N` and `Questions · N` control in the list header (my choice: the palette command alone would leave no clear way back), and `⇧D` to dismiss the selected item.
- **Finding from the code:** the fork's web points take one provider, not several (`web/src/sdk/types.ts` `Point`, rendered by `Provided`: the last facet in discovery order wins). Upstream's `InboxItems` gathers every provider. `inbox.items` follows our SDK, so one extension provides the rows at a time.

## Refinement in progress, #20066, review findings and a correction

- **Correction of my own earlier note.** "The fork's web points take one provider" is wrong: `AllProvided` (`web/src/app/boundary.tsx:271`) gathers every provider, and `docs/extensions/contracts.md` documents it for rows several extensions add. `inbox.items` gathers every provider, as upstream's `InboxItems` does, and a provider that throws is left out behind its inline error card. The one-provider non-goal is removed.
- **User decision: both the toast and the failure item.** A report that reached no conversation keeps its toast, and the Inbox holds the failed run once, as a `failure` row. The notice that report raises is raised as a toast only (`record: false`), so it adds no notice item. Rejected: one record only, because the user wants the immediate signal as well as the durable one.
- **Finding: the host records an extension's notice once per distinct message per facet load** (`server/extensions.ts:515-524`, asserted by `test/events.test.ts`). Result: kept, as upstream does; a dismissed extension notice returns only after its facet reloads. The Inbox README says so.
- **Finding: a notice raised before storage opens would be lost.** Result: fixed in the Approach; the host buffers it until it opens, as upstream does, and criterion 8 raises a manager notice during load.
- **Finding: `⇧D` could be read as dismissing a question.** Result: no; the approved look and its card text say notice and failed run only, and a question keeps its own card.
- **Finding: criterion 7's trigger was not the usual case.** Result: fixed; the check uses the ownerless-chat scenario that exists in `extensions/watchdog/test/watchdog.test.ts`, whose `emit` fixture must record the events.
- **Finding: criterion 10 could not be proved before submission.** Result: fixed; the mock lands in `backlog/assets/ult-95.5/`, and the preview gets a notice from an invalid `.ultimate/settings.json` and a failed run from a conversation on an unconfigured provider.
- **Finding: a notice id and a message id collide.** Result: fixed; rows carry a key of kind and id, `inboxItems` stays questions-only, and `data-inbox-row` and `?inbox=` stay question-only.
- **Finding: Dismiss on a provided row.** Result: the provider's pane owns its own actions; the Inbox shows no Dismiss button and ignores `⇧D` for a provided row.
- **Finding: a refresh-error notice bypasses the notice closure** (`server/main.ts:256`). Result: fixed; it goes through the notice closure, and core and manager notices are recorded with the extension name `core`.
- **Too much: "over the extension harness" in criteria 1 to 6.** Result: removed; the criteria name a fast test in `extensions/inbox/` and leave the boundary to the implementer.
<!-- SECTION:NOTES:END -->

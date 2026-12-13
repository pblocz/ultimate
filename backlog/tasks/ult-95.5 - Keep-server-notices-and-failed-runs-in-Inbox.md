---
id: ULT-95.5
title: Keep server notices and failed runs in Inbox
status: To implement
assignee: []
created_date: '2026-12-12T01:53:35Z'
updated_date: '2026-12-13T22:32:06Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A server notice becomes one open item that carries the reporting extension and its text. Check: a fast test in `extensions/inbox/`: emitting a notice event adds one item with that extension and text.
- [ ] #2 The same text while its item is open adds no item, and a new event after a dismissal adds a new one. Check: a fast test in `extensions/inbox/`: two same-text events add one item; dismiss it, emit again, and a second item appears.
- [ ] #3 A reported failed run becomes one item that names the branch and its error and carries the failed conversation. Check: a fast test in `extensions/inbox/`: emitting the failure event adds one item with the title, the error and the conversation.
- [ ] #4 Dismissing removes the item from the document. Check: a fast test in `extensions/inbox/`: the dismiss action leaves no item with that id.
- [ ] #5 A long notice text and a long error are kept as their first 300 characters. Check: a fast test in `extensions/inbox/`: a 500-character text stores 300.
- [ ] #6 The document keeps at most 200 open items and drops the oldest notice first. Check: a fast test in `extensions/inbox/`: the 201st item leaves 200, and the dropped one is the oldest notice.
- [ ] #7 A report emits its failure event in the commit that records the report, also when no conversation was told. Check: a fast test in `extensions/watchdog/` over the ownerless-chat scenario that exists there, whose `emit` fixture records the events.
- [ ] #8 A core or manager notice becomes exactly one `ultimate.notice` event, an extension's `host.notice` stays exactly one, and a toast-only notice records none. Check: a fast test in `test/events.test.ts`: a manager notice raised during load appears once, one `host.notice` appears once, and a toast-only notice leaves no event.
- [ ] #9 A report that reached no conversation shows its toast and appears in the Inbox once, as a failed run. Check: in the preview, fail a run on an ownerless chat with no default conversation: the toast shows, and the list holds one `failure` row for it.
- [ ] #10 The list holds questions, notices, failures and every provided row, oldest first, each with its own tag, and a provided row shows its title, its gist and its pane in the reading pane. Check: a fast test in `extensions/inbox/test/web/` over the merged list, and a static render of the rows.
- [ ] #11 The reading pane of a notice and of a failed run matches the approved mock, with **Dismiss** and, for a failed run, **Open in branch #id**. Check: a desktop and a phone screenshot next to `backlog/assets/ult-95.5/inbox-mock.png`, taken with a notice from an invalid `.ultimate/settings.json` and a failed run from a conversation on an unconfigured provider.
- [ ] #12 The `Questions` view shows only the question rows. Check: a fast test over the filter's effect on the merged list.
- [ ] #13 The palette command "Show open questions" shows the Inbox on the questions view, as `?inbox=<message>` shows it at a message. Check: a fast test that runs the command with a fake context: the Inbox surface is asked for and the questions view is asked for.
- [ ] #14 A notice or a failed run leaves on **Dismiss** and on `⇧D`, and its row leaves the list as the sidebar count falls by one. Check: in the preview, click **Dismiss** on a notice, then press `⇧D` on a failed run: each row leaves and the count falls.
- [ ] #15 The sidebar row counts questions, notices, failures and provided rows, and shows the oldest wait. Check: a fast test in `extensions/inbox/test/web/` with one of each.
- [ ] #16 A question row, its answer card and the `?inbox=<message>` link behave as today. Check: the inbox tests that exist today pass unchanged, and the preview opens a question from `?inbox=<message>`.
- [ ] #17 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Everything that waits on the user is today a question. A server notice appears as a toast and fades after 5, 9 or 15 seconds. A failed run is a card in the conversation that watchdog told, and for @ultimate's own run a push that goes away. A user who comes back later finds neither, and cannot get rid of one that no longer matters.

**Why:** "Make Inbox the place to find and dismiss server notices and failed runs, in addition to unanswered questions. Keep all server notices regardless of severity, as upstream does." Success: the Inbox lists every open question, every server notice and every reported failed run until the user dismisses it, and the sidebar count says how much waits.

### Outcome

The Inbox holds notices and failed runs beside the questions, in one list, oldest first, until the user dismisses one.

### Approach

The Inbox gains a server facet with one document on conversation 1 that holds its notice and failure items, like upstream's `todos` document without the to-dos. Questions stay live in the Messages log and are never copied.

The host records every server notice as one `ultimate.notice` event. Today only an extension's `host.notice` is recorded; the core and extension-manager notices, such as "Extension reload failed", reach the browser and are lost. A notice raised before storage opens is kept until it opens. The Inbox reacts to the event and adds one open item per distinct text.

Watchdog emits one failure event in the commit that records a report, so the Inbox adds the item from it and the report never waits on the Inbox. A report that reached no conversation keeps its toast, and that one toast records no event, so the failure appears once, as a failure item.

One action removes an item. An extension can put its own rows on the Inbox through a web point that gathers every provider, as `AllProvided` does. The approved look is in [inbox-mock.png](../assets/ult-95.5/inbox-mock.png).

```mermaid
flowchart LR
  A["host.notice, core notice, manager notice"] -->|"ultimate.notice event"| R["Inbox reactor"]
  W["watchdog report"] -->|"failure event"| R
  R --> D["inbox.items document"]
  D --> I["Inbox rows"]
  Q["Messages: open questions"] --> I
  P["every provider: inbox.items point"] --> I
```

### Scope

**Size:** one branch. `extensions/inbox`, `extensions/watchdog`, the host's notice path in `server/`, and the docs. The `server/` change needs a restart. The new rows need preview approval.

**Follow-up ideas** (left out by the user):
- An app icon badge with the waiting count: the fork has no `setAppBadge` call; it is a browser capability of its own.
- Linking "card 125" or "message 125" in a transcript to that message: the fork has no card-link code; it is transcript work.

**Non-goals:**
- Do not add to-dos, an owner field, or upstream's For you / Questions / To-dos filter. The Inbox lists one set of items, so every reported failure is in it, as the user decided.
- Do not filter notices by severity.
- Do not change the watchdog card, its retry rules, its document or the push.
- Do not change what a toast shows or when it fades.
- Do not add a `?inbox=` key for a notice or a failure; the parameter stays a question's message id.
- Do not change the question card, answered or open.
- Do not push a notification for an Inbox item.

**Files:**
- `extensions/inbox/`: the server facet and its document, the browser-safe refs, the `inbox.items` point, the surface, the item list, the README, the tests.
- `extensions/watchdog/`: the failure event, its emission, the README, the tests.
- `server/events.ts`, `server/main.ts`, `server/extensions.ts`: record every notice once, and the toast-only form.
- `extensions/notices/README.md`: a notice is also kept in the Inbox.
- `extensions/questions/README.md`: the paragraph "Where open questions wait".
- `test/events.test.ts`, `test/extension-harness.ts`: the notice record and the fixture that mirrors it.

**Related tasks:**
- ULT-73 Keep a web build failure as a durable record instead of a live toast: the same class of notice. This task records a core notice, so ULT-73 gets smaller; it keeps its own scope.
- ULT-40 Explore one place for everything unread: explores the same surface. No order.

### Decisions

1. Which failed runs the Inbox lists: every reported one, also when an agent was told. No owner field, no filter. [user]
2. Which notices the Inbox keeps: every server notice, so the host records the core and manager notices too. [user]
3. A recorded notice keeps its toast for now; the user can remove it later. [user]
4. A failed run that reached no conversation keeps its toast and also appears in the Inbox, once, as a failed run. [user]
5. The look of the rows, the reading panes, **Dismiss**, **Open in branch #id**, the `All` / `Questions` control and `⇧D` on a notice or a failed run: the approved mock. [user]
6. An extension can provide its own Inbox rows through a point, and every provider's rows appear. [user]
7. A questions-only view, from the palette command "Show open questions". [user]
8. The app icon badge and the card links stay out of this task. [user]

### Choices I made

- The questions view is also a visible `All · N` / `Questions · N` control in the list header, and the command sets the same value: a hidden mode would leave no clear way back.
- The document keeps at most 200 open items and drops the oldest notice first: it is copied to every page, so a chatty extension must not grow it without a bound.
- A notice item carries the reporting extension, and its row shows it in the left slot: the text alone often does not say where it came from. A core or manager notice uses `core`.
- A failure item's text is the branch title, "failed" and the error; the row shows the conversation chip and `#id`, and the pane shows the error in the destructive tone. The step and the hint stay on the watchdog card.
- The reactor adds items from now on, not from the whole event log: a fresh Inbox must not import every notice the project ever recorded.
- A text is kept at most 300 characters, as upstream does; the full text stays in the log and the transcript.
- The item keeps no severity: the row and the pane do not colour by level, and the toast was the place that did.
- A dismissed extension notice returns only after its facet reloads: the host records one event per distinct message per facet load, as upstream does.
- A provided row's own buttons come from the provider's pane; the Inbox shows no Dismiss button and ignores `⇧D` on it.
- Rows carry a key of kind and id, and `inboxItems` stays questions-only: a notice id and a message id can be equal, and `?inbox=` and `data-inbox-row` stay question-only.
<!-- SECTION:PLAN:END -->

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

## Approved

Approved by the user on 2026-12-13 in #20066.

Rejected: one record only for a failed run that reached no conversation (the failure item without its toast), because the user wants the immediate signal as well as the durable one; the resolution keeps both, with the notice raised as a toast only so the Inbox holds one row.
Rejected: filing a failed run that reached no conversation as a notice row, because one failure should read the same everywhere.
Rejected: the app icon badge and card links in transcripts, because each is a separate feature; they are named as follow-up ideas, not tasks.
Rejected: one provider for `inbox.items`, because `AllProvided` exists and every provider's rows should appear.

## Refinement review report

The review ran as an independent agent over the first draft. Each finding and its result:

1. The earlier note claimed the fork's web points take one provider. Resolved as a correction: `AllProvided` (`web/src/app/boundary.tsx:271`) gathers every provider, and `docs/extensions/contracts.md` documents it for rows several extensions add. The Approach, Decision 6 and the files line now say every provider's rows appear; the one-provider non-goal is removed.
2. Removing the notice in the unreachable-report case contradicted the toast decision, and `extensions/watchdog/test/watchdog.test.ts` asserts that notice. User decision: both stay. Decision 4, the Approach sentence "that one toast records no event", criterion 9 and the toast-only part of criterion 8.
3. The host records a facet notice once per distinct message per facet load (`server/extensions.ts`), so a dismissed extension notice returns only after its facet reloads. No change: upstream keeps the same rule; stated in Choices I made and to be written in the Inbox README.
4. A notice raised before storage opens would be lost, and a test that raises one later cannot see it. Fixed: the Approach states the buffer, and criterion 8 raises a manager notice during load in `test/events.test.ts`, which already starts a server.
5. `⇧D` could be read as dismissing a question. No change: Decision 5 and the approved card text name a notice and a failed run; criteria 14 and 16 keep the question card as it is.
6. Criterion 7 named a trigger that is not the usual case, and the watchdog fixture's `emit` recorded nothing. Fixed: criterion 7 names the ownerless-chat scenario that exists there and its fixture's recording `emit`.
7. Criterion 11 could not be proved before submission: the mock was not in the ledger, and the Inbox has no way to add an item. Fixed: the mock is committed at `backlog/assets/ult-95.5/inbox-mock.png` (4770fba0f), and criterion 11 names the two states that produce a real notice and a real failed run in the preview.
8. A notice id and a message id can be equal, so `data-inbox-row`, `?inbox=` and the selection could pick the wrong row. Fixed: a choice states that rows key by kind and id, `inboxItems` stays questions-only, and `?inbox=` and `data-inbox-row` stay question-only; criterion 16 keeps today's tests.
9. Whether a provided row is dismissible. Fixed as a choice: the provider's pane owns its own buttons; the Inbox shows no Dismiss and ignores `⇧D` there.
10. A refresh-error notice bypasses the notice closure (`server/main.ts`), and core and manager notices need an extension name. Fixed: the files line and a choice name it and the `core` name.
11. Too much detail: criteria 1 to 6 prescribed the test boundary. Fixed: they name a fast test in `extensions/inbox/`.
12. Post-landing checks: none; no criterion mixes a pre-submit and a post-landing check. The restart the `server/` change needs is landing work, and no criterion depends on it.

Final criteria check: every criterion names a fast test, a static render, a screenshot, the preview or the recorded review; none needs a landing.
<!-- SECTION:NOTES:END -->

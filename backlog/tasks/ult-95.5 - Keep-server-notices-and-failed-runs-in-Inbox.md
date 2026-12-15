---
id: ULT-95.5
title: Keep server notices and failed runs in Inbox
status: Done
assignee: []
created_date: '2026-12-12T01:53:35Z'
updated_date: '2026-12-14T16:51:10Z'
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
- [x] #1 A server notice becomes one open item that carries the reporting extension and its text. Check: a fast test in `extensions/inbox/`: emitting a notice event adds one item with that extension and text.
- [x] #2 The same text while its item is open adds no item, and a new event after a dismissal adds a new one. Check: a fast test in `extensions/inbox/`: two same-text events add one item; dismiss it, emit again, and a second item appears.
- [x] #3 A reported failed run becomes one item that names the branch and its error and carries the failed conversation. Check: a fast test in `extensions/inbox/`: emitting the failure event adds one item with the title, the error and the conversation.
- [x] #4 Dismissing removes the item from the document. Check: a fast test in `extensions/inbox/`: the dismiss action leaves no item with that id.
- [x] #5 A long notice text and a long error are kept as their first 300 characters. Check: a fast test in `extensions/inbox/`: a 500-character text stores 300.
- [x] #6 The document keeps at most 200 open items and drops the oldest notice first. Check: a fast test in `extensions/inbox/`: the 201st item leaves 200, and the dropped one is the oldest notice.
- [x] #7 A report emits its failure event in the commit that records the report, also when no conversation was told. Check: a fast test in `extensions/watchdog/` over the ownerless-chat scenario that exists there, whose `emit` fixture records the events.
- [x] #8 A core or manager notice becomes exactly one `ultimate.notice` event, an extension's `host.notice` stays exactly one, and a toast-only notice records none. Check: a fast test in `test/events.test.ts`: a manager notice raised during load appears once, one `host.notice` appears once, and a toast-only notice leaves no event.
- [x] #9 A report that reached no conversation shows its toast and appears in the Inbox once, as a failed run. Check: in the preview, fail a run on an ownerless chat with no default conversation: the toast shows, and the list holds one `failure` row for it.
- [x] #10 The list holds questions, notices, failures and every provided row, oldest first, each with its own tag, and a provided row shows its title, its gist and its pane in the reading pane. Check: a fast test in `extensions/inbox/test/web/` over the merged list, and a static render of the rows.
- [x] #11 The reading pane of a notice and of a failed run matches the approved mock, with **Dismiss** and, for a failed run, **Open in branch #id**. Check: a desktop and a phone screenshot next to `backlog/assets/ult-95.5/inbox-mock.png`, taken with a notice from an invalid `.ultimate/settings.json` and a failed run from a conversation on an unconfigured provider.
- [x] #12 The `Questions` view shows only the question rows. Check: a fast test over the filter's effect on the merged list.
- [x] #13 The palette command "Show open questions" shows the Inbox on the questions view, as `?inbox=<message>` shows it at a message. Check: a fast test that runs the command with a fake context: the Inbox surface is asked for and the questions view is asked for.
- [x] #14 A notice or a failed run leaves on **Dismiss** and on `⇧D`, and its row leaves the list as the sidebar count falls by one. Check: in the preview, click **Dismiss** on a notice, then press `⇧D` on a failed run: each row leaves and the count falls.
- [x] #15 The sidebar row counts questions, notices, failures and provided rows, and shows the oldest wait. Check: a fast test in `extensions/inbox/test/web/` with one of each.
- [x] #16 A question row, its answer card and the `?inbox=<message>` link behave as today. Check: the inbox tests that exist today pass unchanged, and the preview opens a question from `?inbox=<message>`.
- [x] #17 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

## Evidence

Tip: 3128cc69 (`Record the Inbox's preview screenshots beside the approved mock`). Range `fac5d05e..3128cc69`.

Checks: `pnpm test --run extensions/inbox/ extensions/watchdog/ test/events.test.ts test/refs.test.ts` 100 passed in 8 files (inbox alone: 22 passed in 5 files, about 1.5 s); `pnpm exec vp check --no-fmt server/ test/ extensions/inbox/ extensions/watchdog/` passes; `pnpm exec vp lint` passes on the same paths; `pnpm deps` reports 58 extensions and no cycle (inbox → conversations messages questions sidebar subagents watchdog).

Preview: the project's `instance` extension is off in the user's settings, so the preview is the scratch supervised server of `docs/running.md`, on this branch: `HOME=<tmp>/fakehome ULTIMATE_HOME=<tmp> ULTIMATE_USER_HOME=<tmp>/user node bin/ultimate.ts --port 4811 --no-open`. The empty `HOME` leaves no provider logged in, so a conversation runs on its own unconfigured provider, which is criterion 11's fixture. Screenshots in `backlog/assets/ult-95.5/checks/` beside `backlog/assets/ult-95.5/inbox-mock.png`.

### Criteria

1. `extensions/inbox/test/inbox.test.ts` > "adds one item per notice, once per open text, and again after a dismissal": a notice event with extension `secrets` leaves one item `{kind: 'notice', extension: 'secrets', text}`. Passes.
2. The same test: two events of one text leave one item; after `inbox.dismiss` the next event adds a new item with a new key. Passes.
3. The same file > "adds the reported failed run with its branch, error and conversation": the `watchdog.run-failed` event leaves `{kind: 'failure', conversation: 7, text: 'Refine ULT-108 failed', error}`. Passes.
4. The same file > "dismisses an item from the document" and "refuses a dismiss without a key, and leaves a key no item has alone": the key is gone. Passes.
5. `extensions/inbox/test/open.test.ts` > "keeps the first 300 characters of a long notice and a long error": 500 characters store 300. Passes.
6. The same file > "keeps at most 200 items and drops the oldest notice first" and "drops the oldest item when no notice is left to drop": the 201st item leaves 200 and the oldest notice goes first. Passes.
7. `extensions/watchdog/test/watchdog.test.ts` > "recovers an ownerless failure without a default and records it without waking anyone": the fixture's `emit` records one `watchdog.run-failed` event with the conversation, title, error, step and `at`, and the notice it raises carries `{record: false}`. Passes.
8. `test/events.test.ts` > "records the manager notice raised during load and a facet notice once, and no toast-only notice": an invalid user `.ultimate/settings.json` leaves one `core` notice event; one `host.notice` twice leaves one; `host.notice(message, {record: false})` leaves none. Passes.
9. Preview: conversation #78, on the unconfigured `openai-codex` provider, showed its toast and one `failure` row for it (`desktop-failure.png`). Observed.
10. `extensions/inbox/test/web/rows.test.ts` > "lists questions, notices, failures and provided rows in one list, oldest first", "tags and titles each row by its kind", and the static render of a notice, a failed run, a question and a provided row. Passes.
11. Screenshots beside the mock: `desktop-notice.png` and `phone-list.png` (the notice from the invalid `.ultimate/settings.json`), `desktop-failure.png` and `phone-failure.png` (the failed run, with **Dismiss** and **Open in branch #78**), `desktop-light.png`. Observed.
12. The same file > "shows only the question rows on the questions view". Passes. Preview: `Questions · 1` and one row (`desktop-questions.png`).
13. `extensions/inbox/test/web/command.test.ts` > "shows the Inbox on the questions view from the palette command": the command asks for the `inbox` surface and emits `inbox:view` `questions`. Passes; the preview's ⌘K "Show open questions" switched an open Inbox to that view.
14. Preview: **Dismiss** on a notice left it and the sidebar count fell 5 → 4; `⇧D` on a selected failed run left it and the count fell 4 → 3. Observed.
15. `rows.test.ts` > "counts every row and takes the oldest wait for the sidebar" (one of each kind: 4 rows, oldest 100) and "draws the sidebar row with the count of every row and the oldest wait" (`Inbox · 4`, `oldest 2h`, amber past an hour, quiet at zero). Passes.
16. `extensions/inbox/test/web/inbox.test.ts` passes unchanged, as do the questions tests; preview: `?inbox=1` opened the Inbox at `question:1` and removed the parameter from the address. Observed.
17. The Review section below, against the submitted tip.

### Drift from the plan

- The document's kind is `inbox.open` (`extensions/inbox/refs.ts`), so the `inbox.items` point and the document never share a name; the plan named the point only.
- The plan did not name watchdog's event; it is `watchdog.run-failed` (`extensions/watchdog/refs.ts`).
- `react` gained `{ from: { after: Event } }` (`server/events.ts`, `docs/extensions/events.md`): "from now on" is read as "from this run's `ultimate.started`", so the notices the extensions raise while they load are listed and nothing older is. The plan's Files list did not name `docs/extensions/events.md`.
- The seed of a skipped reactor also handles the matching events the log already holds after its mark (`server/events.ts`), which criterion 8's path into the Inbox needs.
- `extensions/inbox` gains `items.tsx` (rows, tags, titles, selection), `row.tsx` (the list and sidebar rows, presentational), `show.ts` (the questions view a command asks for) and `ui.tsx` (the point), so the pure parts are fast-tested and the surface keeps the app's own components.
- `tsconfig.web.json` lists `extensions/inbox/show.ts`, as it lists every browser module a `web.tsx` imports.
- The plan's Files list named `extensions/notices/README.md` and `extensions/questions/README.md`; both changed, and so did `extensions/watchdog/README.md` and `extensions/inbox/README.md`.
- No `instance start`: that extension is off in the user's settings, so the scratch supervised server above stands in, as `docs/running.md` describes. The failed run's error reads "Provider is not configured: openai-codex" where the mock shows a rate limit: the content differs, the look is the mock's.
- The branch adds six screenshots under `backlog/assets/ult-95.5/checks/`; the approved mock is unchanged.

### Mutation

Run on the changed line ranges with `--ignoreStatic`; the budget was exceeded (7m50s, then 7m55s for a narrowed set). Dispositions kept: `extensions/inbox/web.tsx` is the surface, reached only by the browser (its rows, counts, tags and selection are tested through `items.tsx` and `row.tsx`, and its states are the criterion 11 screenshots); `server/main.ts:265` (the refresh error) and `server/main.ts:69`'s `if (opened)` need a failing refresh or a live settings reload; `server/extensions.ts:1363`'s `openState` reset shows only in a facet that opens twice with an on-open failure. The rest got assertions in f8ba534a and 1274bf8c: items.tsx reached 98.5 % and the server 85 % covered on the rerun.

## Review, #44359, range fac5d05e..1274bf8cc: NEEDS CHANGES

Findings and dispositions (this section is completed at the submit; a follow-up round is sent to #44359 for the new tip):

- [P1] `extensions/web/server.ts:71`: web build and listener notices bypass the recorder. Fix: raise them through `host.notice`.
- [P1] `server/events.ts:230`: the seed and the first handler share a transaction, so a failing handler plus a restart skips the event; an empty log leaves no cursor. Fix: seed the cursor in its own committed step, including 0.
- [P2] `server/extensions.ts:525`: a toast-only notice reserves its text and blocks a later recordable one; a facet that throws after a setup notice loses it on disposal. Fix: do not store toast-only text; keep pending records across disposal.
- [P2] startup order: a pre-open notice gets its timestamp when flushed, so an opener's notice can precede it. Disposition: pending.
- [P2] `extensions/inbox/open.ts:33`: notices sharing their first 300 characters are one item. Disposition: as the plan chose (one 300-character text per item, "a text is kept at most 300 characters, as upstream does").
- [P2] `extensions/inbox/items.tsx:39`: two providers can give one key. Fix: the point's contract asks for keys unique among all provided rows.
- [P2] `extensions/inbox/web.tsx:229,469`: a question no longer passes its message id to `messages:open`, and a provided row arriving early can steal the `?inbox=` target. Fix both.
- [P2] `extensions/inbox/web.tsx:538`: the header count ignores the view. Fix: the view's count.
- [P2] tests: the pagination test writes 130 entries (a page is 256), the Watchdog fixture cannot prove one commit, and the limit tests reuse the constants. Fix the page and the literals; the fixture's limit goes in the section.
- [P2] the mutation report predates the tip; the user asked to stop the mutation run (message "stop the mutation").

Next steps, in order: the P1s, then the cheap P2s, then checks and a follow-up review of the new range, then `workspace submit` once the user's look approval (card #212) is in.

## Review follow-up, #44359, range 1274bf8cc..705ce372d: NEEDS CHANGES

Reviewed whole range: `fac5d05e..705ce372d`.

- [P1] web build/listener notices changed level from `error` to `warning`: partly fixed, `extensions/web/server.ts:74`. Open: pass the level through the recorder.
- [P1] reactor cursor seed in its own commit: fixed in code, `server/events.ts:223`. Open: a regression test for a throwing first handler and for an empty log.
- [P2] toast-only notice no longer reserves its text: partly fixed, `server/extensions.ts:526`. Open: a facet that raises a notice and then throws during setup still loses it on disposal.
- [P2] startup order and time: not fixed, `server/extensions.ts:1363`, `server/main.ts:271`. Open: keep the arrival order and time across the startup flush.
- [P2] notices sharing their first 300 characters: not fixed, `extensions/inbox/open.ts:33`. Open: dedupe on a fingerprint of the full text, keep 300 characters for display.
- [P2] provided keys: contract only, `extensions/inbox/ui.tsx:7`, `items.tsx:39`, and the README still promises provider-local keys. Open: qualify each key by provider, test two providers with one local key.
- [P2] a question's message id: fixed for the button, open for `⇧O`; an early provided row can still replace a pending `?inbox=` target. `extensions/inbox/web.tsx:301,471,521`.
- [P2] header count: fixed, `extensions/inbox/web.tsx:539`. Open: the committed Questions screenshot predates the fix, and no phone notice pane is committed. Re-shoot both.
- [P2] tests: limits fixed; the pagination test still uses the newest landing as its mark (put another kind beyond the first page); the Watchdog fixture cannot prove one commit. `extensions/inbox/test/open.test.ts:56`, `test/events.test.ts:283`, `extensions/watchdog/test/watchdog.test.ts:128`.
- [P2] new: a reactor marks itself active before it awaits the cursor commit, so a failed commit leaves status `running` with no listener and no retry. `server/events.ts:318`. Open: make a startup failure visible and retryable, and check a stop during that commit.
- Mutation evidence predates the tip; the user asked to stop that run (their message "stop the mutation, it has been going for hours"). Record it as a gap, do not restart it.

State: the branch is implemented and its checks pass, and it is NOT submitted: the look approval (card #212) is still open, and this round is not approved. Remaining work is the list above.

## Decisions after the follow-up review (user, card #216)

1a. Startup notices keep the time they were written; the order of two notices raised during one startup is the write order, and the Inbox README says the order is the event's. No code change.
2a. A notice repeated while its item is open is compared on its whole text: the item keeps its first 300 characters for display and a 16-character digest of the whole text (`extensions/inbox/open.ts`). Two notices that differ only after character 300 stay two items. Tests: `extensions/inbox/test/open.test.ts`.
3a. The mutation gap is recorded, not rerun: the report predates the final tip, and the user asked to stop that run ("stop the mutation, it has been going for hours").

Also fixed after the follow-up: a facet notice may name its level and the web build or listener failure is recorded at `error` again; `⇧O` passes a question's message id; a `?inbox=` target is held until the Messages log delivers that row.

Still open from the follow-up review, with the reason:
- A facet that raises a notice during setup and then throws loses it on disposal (`server/extensions.ts`, the `facetNotices.delete` in dispose). A pending-notice list outside facet state fixes it; not done yet.
- The Watchdog fixture cannot prove that the report and its event share one commit; the event is emitted inside the report's `runtime.commit`, which the fixture's `emit` stub cannot observe.
- The committed screenshots still show the two-tab header; the `Questions` tab and the phone notice pane need a new round before the submit.

Tip: fbe614916. Checks: `pnpm test --run extensions/inbox/ extensions/questions/ test/events.test.ts extensions/watchdog/` 114 passed; `vp check` and `vp lint` pass on the changed folders.

## Scope change approved by the user (card #218, answered "yes")

Approved as part of ULT-95.5: docs/extensions/events.md (documents the reactor option), extensions/questions/ui.tsx (re-exports AnswerAction and DismissAction so the Inbox closes a question from its own tab), extensions/web/server.ts (raises its build and listener failures through host.notice, recorded at error), tsconfig.web.json (lists extensions/inbox/show.ts), and the screenshots under backlog/assets/ult-95.5/checks/ (criterion 11 evidence, retaken on tip 3ffbb0f95: three tabs, desktop notice, desktop failed run, Questions tab, light theme, phone list, phone notice, phone failed run).

## Review, #44359, range fac5d05e..50875d577: NEEDS CHANGES

Rounds: fac5d05e..1274bf8cc, 1274bf8cc..705ce372d, 705ce372d..59d106230, 59d106230..50875d577.

- [P1] Web notice severity: fixed. The toast and both startup queues keep error.
- [P1] Reactor cursor and a failing first handler: fixed in code by seed(); the regression test is still open.
- [P1] Dismiss all removed alerts the user never saw: fixed; it takes keys and removes only those, tested with a later alert.
- [P2] A facet notice lost when the facet fails during setup: fixed; the name is kept from the host creation (facetNames) and the notice is carried to the next open.
- [P2] Question navigation: fixed for the button, Shift+O, a cold link, and a notification tap on the Alerts tab.
- [P2] Header count: fixed; the screenshots show the three tabs and the phone notice pane.
- [P2] Notice dedupe: fixed in code (whole-text digest); a test with two real events that share their first 300 characters is still open.
- [P2] Open: the palette command tested only for its surface and event, not the tab on a cold open; the pagination test marks the newest landing; the Watchdog fixture cannot prove one commit; a failed reactor startup is not visible or retryable.
- Open by decision: startup notices keep write order (card #216 1a); the mutation run stays stopped (#216 3a); a provided key must be unique among every provided row, now documented in the README.

Not approved before this landing: the test-evidence gaps above and the three documented gaps. They are the next round.

## Review follow-up, #44359, range 50875d577..3ffbb0f95: NEEDS CHANGES (test evidence only)

Whole range reviewed: fac5d05e..3ffbb0f95.

Fixed and confirmed by this round: a notice from a facet that fails during setup is kept and recorded once after storage opens (the name is captured before setup); criterion 11 is met by the retaken desktop and phone screenshots (notice pane with Dismiss, failed run with Dismiss and Open in branch, the Questions tab counting one in the header and three in the sidebar); web notices keep the error level; dismissAll removes only the submitted keys; question links and Shift+O select the question; the initial cursor, whole-text dedupe and display limits are fixed in code.

Open and blocking, all test evidence:
- test/events.test.ts: the setup-notice test never makes setup throw; add one that raises a notice, throws during setup, and checks the event records once after storage opens.
- server/events.ts:223: test the initial cursor with an empty log and after a throwing first handler.
- extensions/inbox/test/open.test.ts:73: two real notice events that differ only after character 300.
- extensions/inbox/test/web/command.test.ts:62: the palette command selecting Questions when it opens an unmounted Inbox.

Open by decision: startup notices keep the order they were written (card #216 1a); the mutation run stays stopped (#216 3a); a provided key must be unique among every provided row.

Known gaps by decision: a failed reactor startup is not visible or retryable; the Watchdog fixture cannot prove one commit; the pagination test marks the newest landing. The user was asked on card #220 whether to land with these recorded or fix them first.

P3, not fixed: extensions/inbox/README.md:83, the example still says keys are unique only within one provider.

Screenshots: retaken on 3ffbb0f95 and committed under backlog/assets/ult-95.5/checks/ (desktop notice, desktop failed run, desktop questions, desktop light, phone list, phone notice, phone failed run).

## Decision on the open findings (card #221, answered "1a. Land now with the gaps recorded")

The user decided to land ULT-95.5 with these review findings recorded as known gaps rather than fixed first: a facet that raises a notice and then throws during setup has no test that proves the carried notice records once; the reactor starting cursor has no test for an empty log or a throwing first handler; no test uses two real notices that differ only after character 300; the palette command has no test that it selects Questions when it opens an unmounted Inbox; a failed reactor startup is not visible or retryable (status reports it as running with no listener); the Watchdog fixture cannot prove that a report and its event share one commit; the pagination test marks the newest landing rather than a mark beyond the first page; the mutation report predates the final tip because the user stopped that run. The stale example in the Inbox README is fixed in 42733d50a.

## Review, #44359, range fac5d05e..42733d50a: NEEDS CHANGES (test evidence only, gaps accepted by the user)

- [P1] Web notice severity, extensions/web/server.ts: fixed; the toast and both startup queues keep error.
- [P1] Reactor cursor seed, server/events.ts: fixed in code; its regression tests are the accepted gap.
- [P1] Dismiss all removing unseen alerts, extensions/inbox/server.ts: fixed; it removes only the submitted keys, tested.
- [P2] A facet notice lost on a failed setup: fixed; the name is kept before setup and the notice is carried to the next open. Its test is the accepted gap.
- [P2] Question navigation, header count: fixed for the button, Shift+O, a cold link and a notification tap; the screenshots show the three tabs and the phone notice pane.
- [P2] Notice dedupe: fixed in code (whole-text digest).
- [P2] Provided keys: the point asks for a key unique among every provided row; documented, example corrected.
- [P3] Inbox README example: fixed in 42733d50a.
- Open by the user decision in card #221: the four test-evidence gaps, the failed reactor startup visibility, the Watchdog single-commit assertion and the pagination mark.
- Open by the user decision in card #216: startup notices keep the order they were written; the mutation run stays stopped.

## Review of the merge, #44359, range 42733d50a..6ac6dd26f: NEEDS CHANGES

Whole range reviewed: fac5d05e..6ac6dd26f. The merge keeps the Inbox rows and mounts the app badge on every surface, with no unrelated source edits.

Open, not covered by card #221:
- [P2] extensions/inbox/badge.tsx:12 and extensions/inbox/items.tsx:25: the badge counts only questions, so an Inbox that holds alerts or provided rows but no question clears the badge while the sidebar shows a count. ULT-120 asks for the same count as the sidebar. Fix: give showOnAppIcon a count taken from rows(messages, items, provided) and test an Inbox with only alerts.
- [P2] extensions/inbox/web.tsx:64, :277, :506, :545: the .catch(reported) handlers consume a rejected Dismiss action, so the page's unhandled-rejection notice never shows. Fix: log and rethrow, and test that a rejected Dismiss shows a notice.

Lander note: the first submit was rejected for a conflict with ulti-agent-main in extensions/inbox (the app icon badge landed there while this branch rebuilt the surface); the merge at 6ac6dd26f keeps both. The submit after the merge was blocked only on criterion 17, which this review round answers.

## Review follow-up, #44359, range 03b12760e..3e5078c28 (merge findings): NEEDS CHANGES, one code fix and one test gap

Whole range reviewed: fac5d05e..3e5078c28.

- [P2] Badge count, extensions/inbox/badge.tsx: fixed. It counts questions, notices, failed runs and provided rows and waits for both the Messages log and the notices document, so a page that loads the messages first no longer clears the badge while alerts wait.
- [P2] A rejected Dismiss shows a notice: fixed in code (web.tsx rethrows after logging, so the page handler shows the notice). Its regression test is part of the test gaps the user accepted on card #221.
- Card #221 (1a) covers the rest: the test-evidence gaps, the failed reactor startup visibility, the Watchdog single-commit assertion and the pagination mark.
- Card #216: startup notices keep the order they were written; the mutation run stays stopped.

Checks: pnpm test --run extensions/inbox/ 33 passed in 7 files; vp check and vp lint pass on the folder. Tip: 3e5078c28.

## Review follow-up, #44359, range e58e2005e..83b771409: formatting confirmed, badge test fixed

Whole range reviewed: fac5d05e..83b771409.
- Formatting commit e58e2005e: confirmed formatting only (line breaks, punctuation, JSX space).
- [P2] extensions/inbox/test/web/app-badge-overlay.test.ts: fixed in 83b771409; the test reads the Messages log and the notices document apart and checks that the icon stays unchanged until both arrive, and that an alert alone counts.
- Card #221 covers the remaining known gaps; card #216 the write order and the stopped mutation run.

Checks: pnpm test --run extensions/inbox/ 33 passed in 7 files; vp check and vp lint pass. Tip 83b771409.

## Lander check failures after the merge, and their causes

- extensions/subagents/test/subagents.test.ts > provider error recovery > sends one watchdog card to the actual parent ... gives the action up: caused by this branch. Its stub watchdog host had no emit, so the failure event emitted in the report commit threw (TypeError: host.emit is not a function) and the commit rolled back. Fixed in 3ba5a062d by giving the stub an emit that writes nothing; the subagents and watchdog suites pass, 115 tests.
- extensions/workspaces/test/landing-notes.test.ts > leaves landings from before its first start alone, and handles a new one: not from this branch. With server/events.ts taken from the base commit fac5d05e the same failures reproduce; the workspaces landing-notes tests fail on this checkout independently of ULT-95.5.

## Scope change approved by the user (card #224, answered "1a. Approve adding the subagents test file")

extensions/subagents/test/subagents.test.ts is part of ULT-95.5: its stub watchdog host gains `emit: async () => {}`, because watchdog raises its failure event inside the commit that records a report. Without it the repository's own subagents test fails at the lander.

## Review, #44359, range fac5d05e..3ba5a062d: APPROVED

The final round (83b771409..3ba5a062d) adds only the stub emit and its comment; no production code changed. Across the rounds every finding is fixed or accepted by the user's decisions: cards #216 (write order, mutation stopped), #218 (files and screenshots), #221 (the test-evidence gaps and the startup/commit/pagination gaps recorded), #224 (the subagents test file).

## Lander check failure fixed: workspaces landing-notes

The workspaces landing-notes test deletes a running reactor's cursor mid-run and expects it to start after the newest event. My refactor moved the seeding into `start`, so a cursor that vanished later left the drain reading from the start of the log (3 past notes). Fixed in c7ad436cc: the drain seeds a missing cursor from its mark again, as before, and `start` seeds it in its own commit first. Whole range now fac5d05e..c7ad436cc; the reviewer approved up to 3ba5a062d and this commit restores behaviour that existed before the refactor (it reverts a regression of this branch, not new surface).

## Review, #44359, range fac5d05e..ec6d99c3d: APPROVED

Rounds after the merge: the reactor cursor is seeded in its own commit at start, and a cursor lost while a reactor runs (a restored or deleted document) is seeded again by the drain in its own commit before the handler, with a retry of the iteration when it vanishes between the seed and the handler. Workspaces landing-notes, events, inbox: 48 passed in 9 files; watchdog, subagents, questions, refs: 131 passed in 7 files; vp check passes.

The whole range fac5d05e..ec6d99c3d is approved. Decisions: card #216 (startup notice order kept, mutation stopped), #218 (five files and the screenshots), #221 (the remaining test-evidence gaps and the startup/commit/pagination gaps recorded), #224 (the subagents test file).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-14T13:56:17Z

---

Landing audit #45648 checked 59d1062: blocked.
- Criterion 1: met. `extensions/inbox/test/inbox.test.ts` > 'adds one item per notice, once per open text, and again after a dismissal' exists at the tip and asserts one item with the extension and text; commit 59d1062 records 35 tests passing in `test/events.test.ts` and `extensions/inbox/`.
- Criterion 2: met. The same test covers two same-text events leaving one item and a new item after a dismissal. Commit bafe986 changed the dedupe to a digest of the whole text, and its run of the inbox tests passed.
- Criterion 3: met. `inbox.test.ts` > 'adds the reported failed run with its branch, error and conversation' exists at the tip; the inbox tests pass in commit 59d1062's run.
- Criterion 4: met. `inbox.test.ts` > 'dismisses an item from the document' and 'refuses a dismiss without a key' exist at the tip; the inbox tests pass in commit 59d1062's run.
- Criterion 5: met. `extensions/inbox/test/open.test.ts` > 'keeps the first 300 characters of a long notice and a long error' exists at the tip; the inbox tests pass in commit 59d1062's run.
- Criterion 6: met. `open.test.ts` > 'keeps at most 200 items and drops the oldest notice first' and 'drops the oldest item when no notice is left to drop' exist at the tip; the inbox tests pass in commit 59d1062's run.
- Criterion 7: met. `extensions/watchdog/test/watchdog.test.ts` > 'recovers an ownerless failure without a default and records it without waking anyone' exists at the tip and asserts one `watchdog.run-failed` event from the recording `emit` fixture plus `{record: false}` on the notice; commit bafe986 records the watchdog tests passing, and the file is unchanged after it.
- Criterion 8: met. `test/events.test.ts` > 'records the manager notice raised during load and a facet notice once, and no toast-only notice' exists at line 322 with the manager notice from an invalid `~/.ultimate/settings.json`, one facet notice recorded once and the toast-only notice absent; commit 59d1062 records 35 tests passing in `test/events.test.ts` and `extensions/inbox/`.
- Criterion 9: met. The notes' Evidence entry 9 records the preview observation: conversation #78 on the unconfigured `openai-codex` provider showed its toast and one `failure` row. Later commits change the view filter and the notice dedupe only, not the failure item path, and the divergence says the tabbed preview listed each tab's rows.
- Criterion 10: met. `extensions/inbox/test/web/rows.test.ts` > 'lists questions, notices, failures and provided rows in one list, oldest first', 'tags and titles each row by its kind' and the `renderToStaticMarkup` renders of each row kind exist at the tip; the inbox tests pass in commit 59d1062's run.
- Criterion 11: unmet. The six committed screenshots come from commit 3128cc69, before commit cec5058 added the three tabs and Dismiss all. The notes' last section says the committed screenshots still show the two-tab header and that the Questions tab and the phone notice pane need a new round before the submit. No screenshot shows the notice's reading pane at phone width.
- Criterion 12: met. `rows.test.ts` > 'shows only the question rows on the questions tab, and only the server rows on the alerts tab' exists at the tip and asserts the questions view holds only the question row; the inbox tests pass in commit 59d1062's run.
- Criterion 13: met. `extensions/inbox/test/web/command.test.ts` > 'shows the Inbox on the questions view from the palette command' exists at the tip and asserts the `inbox` surface and the questions view; commit cec5058 records 39 tests passing in `extensions/inbox/` and `extensions/questions/`.
- Criterion 14: met. The notes' Evidence entry 14 records the preview observation: Dismiss on a notice left it and the sidebar count fell 5 to 4, then `⇧D` on a failed run left it and the count fell 4 to 3. The later commits change the view filter and add Dismiss all; the Dismiss and `⇧D` handlers in `extensions/inbox/web.tsx` are unchanged in the diff from 3128cc69 to the tip.
- Criterion 15: met. `rows.test.ts` > 'counts every row and takes the oldest wait for the sidebar' and 'draws the sidebar row with the count of every row and the oldest wait' exist at the tip; the inbox tests pass in commit 59d1062's run.
- Criterion 16: met. `git diff --name-only fac5d05e...59d10623` lists no change to `extensions/inbox/test/web/inbox.test.ts`, and commit fbe614916 records the inbox tests passing at 25 tests; the notes record the preview opening `?inbox=1` at `question:1`. Commit fbe614916 later holds the target until the row arrives, which keeps that behaviour.
- Criterion 17: unmet. The last review section is 'Review follow-up, #44359, range 1274bf8cc..705ce372d'. Commits 3ebdef384, 81c47d381, cec505807, bafe9860d, fbe614916 and 59d10623 follow that tip, and no review section covers them. That round also leaves its two P1 findings marked 'Open:' and no later section gives them a result.
- docs/extensions/events.md: extra file. The Files list does not name it; the Drift section states that the plan's Files list did not.
- extensions/questions/ui.tsx: extra file. The Files list names only extensions/questions/README.md; commit cec5058 re-exports the answer and dismiss actions from it.
- extensions/web/server.ts: extra file. The Files list does not name it; commits 705ce372 and bafe986 raise the web build and listener notices through host.notice in it.
- tsconfig.web.json: extra file. The Files list does not name it; the Drift explains that it lists every browser module a web.tsx imports.
- backlog/assets/ult-95.5/checks/desktop-failure.png: extra file. The Files list names no asset. Criterion 11 asks for screenshots beside the mock and the Drift names them, but the notes record no approved scope change that adds them.
- backlog/assets/ult-95.5/checks/desktop-light.png: extra file. The Files list names no asset, and the notes record no approved scope change that adds it.
- backlog/assets/ult-95.5/checks/desktop-notice.png: extra file. The Files list names no asset, and the notes record no approved scope change that adds it.
- backlog/assets/ult-95.5/checks/desktop-questions.png: extra file. The Files list names no asset, and the notes record no approved scope change that adds it.
- backlog/assets/ult-95.5/checks/phone-failure.png: extra file. The Files list names no asset, and the notes record no approved scope change that adds it.
- backlog/assets/ult-95.5/checks/phone-list.png: extra file. The Files list names no asset, and the notes record no approved scope change that adds it.

---

author: landing-audit
created: 2026-12-14T14:53:28Z

---

Landing audit #45648 checked 3ffbb0f: blocked.
- Criterion 1: met. My audit #45648 checked 59d1062. `extensions/inbox/test/inbox.test.ts` > 'adds one item per notice, once per open text, and again after a dismissal' is still present at the tip; commit 50875d57 changed `extensions/inbox/server.ts` and the inbox test, and commit 3ffbb0f9 records `pnpm test --run extensions/inbox/` 26 passed, which includes this test.
- Criterion 2: met. Audit #45648 checked 59d1062. The same test is unchanged in intent and ran in commit 3ffbb0f9's recorded 26 passing inbox tests; commit 50875d57 did not change `extensions/inbox/open.ts`.
- Criterion 3: met. Audit #45648 checked 59d1062. `inbox.test.ts` > 'adds the reported failed run with its branch, error and conversation' is present at the tip and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 4: met. Audit #45648 checked 59d1062. `inbox.test.ts` > 'dismisses an item from the document' and 'refuses a dismiss without a key' are present at the tip and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 5: met. Audit #45648 checked 59d1062. `extensions/inbox/test/open.test.ts` > 'keeps the first 300 characters of a long notice and a long error' is present at the tip, the file is unchanged, and it ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 6: met. Audit #45648 checked 59d1062. `open.test.ts` > 'keeps at most 200 items and drops the oldest notice first' and 'drops the oldest item when no notice is left to drop' are present and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 7: met. Audit #45648 checked 59d1062. `extensions/watchdog/test/watchdog.test.ts` > 'recovers an ownerless failure without a default and records it without waking anyone' is unchanged at the tip and commit 50875d57 records 115 tests passing in 11 files that include `extensions/watchdog/`; commit 3ffbb0f9 changes no watchdog file.
- Criterion 8: met. Audit #45648 checked 59d1062. `test/events.test.ts` > 'records the manager notice raised during load and a facet notice once, and no toast-only notice' is unchanged at the tip and commit 50875d57 records it passing (115 tests in 11 files). Commit 3ffbb0f9's `server/extensions.ts` change only keeps a disposed facet's name for a carried notice, which the criterion does not assert.
- Criterion 9: met. Audit #45648 checked 59d1062, whose notes recorded the preview observation of conversation #78's toast and one failure row. The retaken `desktop-failure.png` shows one failure row and its pane for conversation #140, and the failure item path in `open.ts` and `items.tsx` did not change after 59d1062.
- Criterion 10: met. Audit #45648 checked 59d1062. `extensions/inbox/test/web/rows.test.ts` > 'lists questions, notices, failures and provided rows in one list, oldest first', 'tags and titles each row by its kind' and the static renders are present at the tip and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 11: met. Commit 3ffbb0f9 retook the screenshots: `desktop-notice.png` shows the three tabs `All · 3`, `Questions · 1`, `Alerts · 2`, Dismiss all and the notice's reading pane with **Dismiss**; `phone-notice.png` shows the same pane at phone width; `desktop-failure.png` shows a failed run with **Dismiss** and **Open in branch #140**. The notice `Unknown extension: nope` is the manager's diagnostic on the settings file, and the failed run reads `Provider is not configured: openai-codex`. The user approved these files as criterion 11 evidence in the notes' card #218 section.
- Criterion 12: met. Audit #45648 checked 59d1062. `rows.test.ts` > 'shows only the question rows on the questions tab, and only the server rows on the alerts tab' is present at the tip and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 13: met. Audit #45648 checked 59d1062. `extensions/inbox/test/web/command.test.ts` > 'shows the Inbox on the questions view from the palette command' is present and ran in commit 50875d57's 115 passing tests across `extensions/inbox/` and `extensions/questions/`; the new review records the cold-open part as open evidence, but the criterion's own check passes.
- Criterion 14: met. Audit #45648 checked 59d1062, whose notes recorded the preview: Dismiss on a notice left it and the count fell 5 to 4, and `⇧D` on a failed run left it and the count fell 4 to 3. The two new commits change `dismissList` and the `inbox:show` handler in `extensions/inbox/web.tsx`, not the Dismiss button or the `⇧D` handler.
- Criterion 15: met. Audit #45648 checked 59d1062. `rows.test.ts` > 'counts every row and takes the oldest wait for the sidebar' and 'draws the sidebar row with the count of every row and the oldest wait' are present and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 16: met. Audit #45648 checked 59d1062. `extensions/inbox/test/web/inbox.test.ts` is unchanged at the tip and ran in commit 3ffbb0f9's 26 passing inbox tests; the notes record the preview opening `?inbox=1` at `question:1`.
- Criterion 17: unmet. The last review section is 'Review, #44359, range fac5d05e..50875d577'. Commit 3ffbb0f954 follows it and changes `server/extensions.ts` and the screenshots, and no review section covers it. That section also leaves P2 findings at 'Open:' with no fix, reason or user decision (cold palette tab, pagination mark, Watchdog single commit, failed reactor startup visibility) and says they are not approved before the landing.

---

author: landing-audit
created: 2026-12-14T15:13:48Z

---

Landing audit #45648 checked 42733d5: passed.
- Criterion 1: met. My audit of the previous tip 3ffbb0f marked this met. `extensions/inbox/test/inbox.test.ts` > 'adds one item per notice, once per open text, and again after a dismissal' is present, and commit 3ffbb0f9 records `pnpm test --run extensions/inbox/` 26 passed. The only new commit changes the README example, not the test or `server.ts`.
- Criterion 2: met. My audit of 3ffbb0f marked this met. The same test covers two same-text events leaving one item and a new item after a dismissal, and `open.ts` is unchanged by 42733d50.
- Criterion 3: met. My audit of 3ffbb0f marked this met. `inbox.test.ts` > 'adds the reported failed run with its branch, error and conversation' is present and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 4: met. My audit of 3ffbb0f marked this met. `inbox.test.ts` > 'dismisses an item from the document' and 'refuses a dismiss without a key' are present and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 5: met. My audit of 3ffbb0f marked this met. `extensions/inbox/test/open.test.ts` > 'keeps the first 300 characters of a long notice and a long error' is present and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 6: met. My audit of 3ffbb0f marked this met. `open.test.ts` > 'keeps at most 200 items and drops the oldest notice first' and 'drops the oldest item when no notice is left to drop' are present and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 7: met. My audit of 3ffbb0f marked this met. `extensions/watchdog/test/watchdog.test.ts` > 'recovers an ownerless failure without a default and records it without waking anyone' is unchanged and asserts one `watchdog.run-failed` event plus `{record: false}` on the notice; commit 50875d57 records 115 tests passing across the named folders.
- Criterion 8: met. My audit of 3ffbb0f marked this met. `test/events.test.ts` > 'records the manager notice raised during load and a facet notice once, and no toast-only notice' is unchanged and passed in commit 50875d57's 115-test run; 42733d50 changes only the Inbox README.
- Criterion 9: met. My audit of 3ffbb0f marked this met. The notes record the preview's toast and one failure row, `desktop-failure.png` shows the single failure row for conversation #140, and the failure item path did not change after 59d1062.
- Criterion 10: met. My audit of 3ffbb0f marked this met. `extensions/inbox/test/web/rows.test.ts` > 'lists questions, notices, failures and provided rows in one list, oldest first', 'tags and titles each row by its kind' and the static renders are present and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 11: met. My audit of 3ffbb0f marked this met. Commit 3ffbb0f9 retook the screenshots: `desktop-notice.png` shows the three tabs, Dismiss all and the notice pane with Dismiss, `phone-notice.png` shows the same pane at phone width, and `desktop-failure.png` shows the failed run with Dismiss and Open in branch #140. The user approved these files as criterion 11 evidence in the notes' card #218 section, and the review's latest round confirms it.
- Criterion 12: met. My audit of 3ffbb0f marked this met. `rows.test.ts` > 'shows only the question rows on the questions tab, and only the server rows on the alerts tab' is present and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 13: met. My audit of 3ffbb0f marked this met. `extensions/inbox/test/web/command.test.ts` > 'shows the Inbox on the questions view from the palette command' is present and ran in commit 50875d57's 115-test run; the review lists the unmounted-Inbox case as an accepted gap, which is a different case from the criterion's check.
- Criterion 14: met. My audit of 3ffbb0f marked this met. The notes record the preview: Dismiss on a notice left it and the count fell 5 to 4, and `⇧D` on a failed run left it and the count fell 4 to 3. Commits after that observation change the view filter and Dismiss all, not the Dismiss button or the `⇧D` handler.
- Criterion 15: met. My audit of 3ffbb0f marked this met. `rows.test.ts` > 'counts every row and takes the oldest wait for the sidebar' and 'draws the sidebar row with the count of every row and the oldest wait' are present and ran in commit 3ffbb0f9's 26 passing inbox tests.
- Criterion 16: met. My audit of 3ffbb0f marked this met. `extensions/inbox/test/web/inbox.test.ts` is unchanged in the whole range and ran in commit 3ffbb0f9's 26 passing inbox tests; the notes record the preview opening `?inbox=1` at `question:1`.
- Criterion 17: met. The last review section is 'Review, #44359, range fac5d05e..42733d50a', which ends at the submitted tip and covers commit 42733d50. Each P1 and P2 finding has a result: the three P1s and the P2s for question navigation, the header count and the dedupe are recorded fixed, the facet-notice and reactor-cursor tests are the accepted gap, and the provided-key finding is documented with the example corrected in 42733d50a. The remaining gaps are settled by the user's decision in the notes' card #221 section ('The user decided to land ULT-95.5 with these review findings recorded as known gaps rather than fixed first'), and the startup order and the stopped mutation run by card #216.

---

author: landing-audit
created: 2026-12-14T15:17:40Z

---

Landing audit #45648 checked 6ac6dd2: blocked.
- Criterion 1: met. My audit of 42733d50 marked this met. `extensions/inbox/test/inbox.test.ts` > 'adds one item per notice, once per open text, and again after a dismissal' is unchanged by the merge, and commit 6ac6dd26 records `pnpm test --run extensions/inbox/` 35 passed in 7 files.
- Criterion 2: met. My audit of 42733d50 marked this met. The same test covers two same-text events leaving one item and a new item after a dismissal, and `open.ts` and the test are unchanged by the merge.
- Criterion 3: met. My audit of 42733d50 marked this met. `inbox.test.ts` > 'adds the reported failed run with its branch, error and conversation' is present and ran in commit 6ac6dd26's 35 passing inbox tests.
- Criterion 4: met. My audit of 42733d50 marked this met. `inbox.test.ts` > 'dismisses an item from the document' and 'refuses a dismiss without a key' are present and ran in commit 6ac6dd26's 35 passing inbox tests.
- Criterion 5: met. My audit of 42733d50 marked this met. `extensions/inbox/test/open.test.ts` > 'keeps the first 300 characters of a long notice and a long error' is unchanged and ran in commit 6ac6dd26's 35 passing inbox tests.
- Criterion 6: met. My audit of 42733d50 marked this met. `open.test.ts` > 'keeps at most 200 items and drops the oldest notice first' and 'drops the oldest item when no notice is left to drop' are unchanged and ran in commit 6ac6dd26's 35 passing inbox tests.
- Criterion 7: met. My audit of 42733d50 marked this met. `git diff 42733d50..6ac6dd26` shows no change to `extensions/watchdog/` or `server/`, so the test 'recovers an ownerless failure without a default and records it without waking anyone' and its fixtures are unchanged.
- Criterion 8: met. My audit of 42733d50 marked this met. `git diff 42733d50..6ac6dd26` shows no change to `test/events.test.ts`, `server/events.ts`, `server/extensions.ts` or `server/main.ts`, so the notice recording test and the code it covers are unchanged.
- Criterion 9: met. My audit of 42733d50 marked this met. The notes record the preview's toast and one failure row, `desktop-failure.png` shows the single failure row for conversation #140, and the merge changes no failure item code.
- Criterion 10: met. My audit of 42733d50 marked this met. `extensions/inbox/test/web/rows.test.ts` and its static renders are unchanged by the merge and ran in commit 6ac6dd26's 35 passing inbox tests.
- Criterion 11: met. My audit of 42733d50 marked this met. The screenshots taken at 3ffbb0f95 show the three tabs, the notice pane with Dismiss at desktop and phone width and the failed run with Dismiss and Open in branch #140, and the user approved them as criterion 11 evidence in the notes' card #218 section. The merge changes the sidebar badge overlay and the action error handler, not the reading panes.
- Criterion 12: met. My audit of 42733d50 marked this met. `rows.test.ts` > 'shows only the question rows on the questions tab, and only the server rows on the alerts tab' is unchanged and ran in commit 6ac6dd26's 35 passing inbox tests.
- Criterion 13: met. My audit of 42733d50 marked this met. `extensions/inbox/test/web/command.test.ts` is unchanged by the merge and ran in commit 6ac6dd26's 35 passing inbox tests.
- Criterion 14: met. My audit of 42733d50 marked this met. The notes record the preview: Dismiss on a notice left it and the count fell 5 to 4, and `⇧D` on a failed run left it and the count fell 4 to 3. The merge changes only the error handler called when a dismiss action fails, not the dismiss handlers.
- Criterion 15: met. My audit of 42733d50 marked this met. `rows.test.ts` > 'counts every row and takes the oldest wait for the sidebar' and 'draws the sidebar row with the count of every row and the oldest wait' are unchanged and ran in commit 6ac6dd26's 35 passing inbox tests.
- Criterion 16: met. My audit of 42733d50 marked this met. `extensions/inbox/test/web/inbox.test.ts` is unchanged in the range and ran in commit 6ac6dd26's 35 passing inbox tests; the notes record the preview opening `?inbox=1` at `question:1`.
- Criterion 17: unmet. The last review section is 'Review, #44359, range fac5d05e..42733d50a'. Commit 6ac6dd26 follows it and changes source files relative to the reviewed tip: `extensions/inbox/web.tsx`, `extensions/inbox/items.tsx`, `extensions/inbox/badge.tsx` and both app-badge tests. No review section covers that commit.

---

author: landing-audit
created: 2026-12-14T15:33:52Z

---

Landing audit #45648 checked 3e5078c: passed.
- Criterion 1: met. My audit of 6ac6dd2 marked this met. `extensions/inbox/test/inbox.test.ts` > 'adds one item per notice, once per open text, and again after a dismissal' is unchanged by the two new commits, and commit 3e5078c28 records `pnpm test --run extensions/inbox/` 33 passed in 7 files.
- Criterion 2: met. My audit of 6ac6dd2 marked this met. The same test covers two same-text events leaving one item and a new item after a dismissal, and `open.ts` is unchanged at the tip.
- Criterion 3: met. My audit of 6ac6dd2 marked this met. `inbox.test.ts` > 'adds the reported failed run with its branch, error and conversation' is present and ran in commit 3e5078c28's 33 passing inbox tests.
- Criterion 4: met. My audit of 6ac6dd2 marked this met. `inbox.test.ts` > 'dismisses an item from the document' and 'refuses a dismiss without a key' are present and ran in commit 3e5078c28's 33 passing inbox tests.
- Criterion 5: met. My audit of 6ac6dd2 marked this met. `extensions/inbox/test/open.test.ts` > 'keeps the first 300 characters of a long notice and a long error' is unchanged and ran in commit 3e5078c28's 33 passing inbox tests.
- Criterion 6: met. My audit of 6ac6dd2 marked this met. `open.test.ts` > 'keeps at most 200 items and drops the oldest notice first' and 'drops the oldest item when no notice is left to drop' are unchanged and ran in commit 3e5078c28's 33 passing inbox tests.
- Criterion 7: met. My audit of 6ac6dd2 marked this met. `git diff 6ac6dd26..3e5078c28` touches only `extensions/inbox/`, so the watchdog test 'recovers an ownerless failure without a default and records it without waking anyone' and its fixtures are unchanged.
- Criterion 8: met. My audit of 6ac6dd2 marked this met. `git diff 6ac6dd26..3e5078c28` shows no change to `test/events.test.ts`, `server/events.ts`, `server/extensions.ts` or `server/main.ts`, so the notice recording test and the code it covers are unchanged.
- Criterion 9: met. My audit of 6ac6dd2 marked this met. The notes record the preview's toast and one failure row, `desktop-failure.png` shows the single failure row for conversation #140, and the two new commits change no failure item code.
- Criterion 10: met. My audit of 6ac6dd2 marked this met. `extensions/inbox/test/web/rows.test.ts` and its static renders are unchanged by the two new commits and ran in commit 3e5078c28's 33 passing inbox tests.
- Criterion 11: met. My audit of 6ac6dd2 marked this met. The screenshots taken at 3ffbb0f95 show the three tabs, the notice pane with Dismiss at desktop and phone width and the failed run with Dismiss and Open in branch #140, and the user approved them as criterion 11 evidence in the notes' card #218 section. The new commits change the badge count and the action error handler, not the reading panes.
- Criterion 12: met. My audit of 6ac6dd2 marked this met. `rows.test.ts` > 'shows only the question rows on the questions tab, and only the server rows on the alerts tab' is unchanged and ran in commit 3e5078c28's 33 passing inbox tests.
- Criterion 13: met. My audit of 6ac6dd2 marked this met. `extensions/inbox/test/web/command.test.ts` is unchanged by the two new commits and ran in commit 3e5078c28's 33 passing inbox tests.
- Criterion 14: met. My audit of 6ac6dd2 marked this met. The notes record the preview: Dismiss on a notice left it and the count fell 5 to 4, and `⇧D` on a failed run left it and the count fell 4 to 3. The new commits change only the handler called when a dismiss action rejects, not the successful dismiss path.
- Criterion 15: met. My audit of 6ac6dd2 marked this met. `rows.test.ts` > 'counts every row and takes the oldest wait for the sidebar' and 'draws the sidebar row with the count of every row and the oldest wait' are unchanged and ran in commit 3e5078c28's 33 passing inbox tests.
- Criterion 16: met. My audit of 6ac6dd2 marked this met. `extensions/inbox/test/web/inbox.test.ts` is unchanged in the range and ran in commit 3e5078c28's 33 passing inbox tests; the notes record the preview opening `?inbox=1` at `question:1`.
- Criterion 17: met. The last review section is 'Review follow-up, #44359, range 03b12760e..3e5078c28', which ends at the submitted tip and covers the whole range fac5d05e..3e5078c28; the round before it covers the merge commit 6ac6dd26f. Its two P2 findings have results: the badge count is fixed, and the rejected Dismiss rethrows with its regression test recorded as part of the test gaps the user accepted on card #221. The notes record that card #221 decision, and the remaining gaps and the card #216 items are recorded as open by user decision.

---

author: landing-audit
created: 2026-12-14T15:35:56Z

---

Landing audit #45648 checked e58e200: blocked.
- Criterion 1: met. My audit of 3e5078c marked this met. `extensions/inbox/test/inbox.test.ts` > 'adds one item per notice, once per open text, and again after a dismissal' is unchanged by the formatting commit, and commit e58e2005 records `pnpm test --run extensions/inbox/ test/events.test.ts` 68 passed in 8 files.
- Criterion 2: met. My audit of 3e5078c marked this met. The same test covers two same-text events leaving one item and a new item after a dismissal; `extensions/inbox/open.ts` is untouched by e58e2005, and the inbox tests pass at the tip.
- Criterion 3: met. My audit of 3e5078c marked this met. `inbox.test.ts` > 'adds the reported failed run with its branch, error and conversation' is present and ran in commit e58e2005's 68 passing tests.
- Criterion 4: met. My audit of 3e5078c marked this met. `inbox.test.ts` > 'dismisses an item from the document' and 'refuses a dismiss without a key' are present and ran in commit e58e2005's 68 passing tests.
- Criterion 5: met. My audit of 3e5078c marked this met. `extensions/inbox/test/open.test.ts` > 'keeps the first 300 characters of a long notice and a long error' is present; e58e2005 wraps lines in the file without changing the test, and commit e58e2005 records 68 passing tests.
- Criterion 6: met. My audit of 3e5078c marked this met. `open.test.ts` > 'keeps at most 200 items and drops the oldest notice first' and 'drops the oldest item when no notice is left to drop' are present and ran in commit e58e2005's 68 passing tests.
- Criterion 7: met. My audit of 3e5078c marked this met. e58e2005 wraps lines in `server/events.ts`, `server/extensions.ts`, `server/main.ts` and `test/extension-harness.ts` with no code change, and `extensions/watchdog/` and its test are untouched.
- Criterion 8: met. My audit of 3e5078c marked this met. `test/events.test.ts` > 'records the manager notice raised during load and a facet notice once, and no toast-only notice' is present, and commit e58e2005 records `test/events.test.ts` passing in its 68-test run.
- Criterion 9: met. My audit of 3e5078c marked this met. The notes record the preview's toast and one failure row, `desktop-failure.png` shows the single failure row for conversation #140, and e58e2005 changes no failure item code.
- Criterion 10: met. My audit of 3e5078c marked this met. `extensions/inbox/test/web/rows.test.ts` and its static renders are present; e58e2005 only wraps lines in the file, and the test ran in commit e58e2005's 68 passing tests.
- Criterion 11: met. My audit of 3e5078c marked this met. The screenshots taken at 3ffbb0f95 show the three tabs, the notice pane with Dismiss at desktop and phone width and the failed run with Dismiss and Open in branch #140, and the user approved them as criterion 11 evidence in the notes' card #218 section. e58e2005 changes no reading pane behaviour.
- Criterion 12: met. My audit of 3e5078c marked this met. `rows.test.ts` > 'shows only the question rows on the questions tab, and only the server rows on the alerts tab' is present and ran in commit e58e2005's 68 passing tests.
- Criterion 13: met. My audit of 3e5078c marked this met. `extensions/inbox/test/web/command.test.ts` is present; e58e2005 only wraps lines in it, and the test ran in commit e58e2005's 68 passing tests.
- Criterion 14: met. My audit of 3e5078c marked this met. The notes record the preview: Dismiss on a notice left it and the count fell 5 to 4, and `⇧D` on a failed run left it and the count fell 4 to 3. e58e2005 wraps lines in `extensions/inbox/web.tsx` with no code change.
- Criterion 15: met. My audit of 3e5078c marked this met. `rows.test.ts` > 'counts every row and takes the oldest wait for the sidebar' and 'draws the sidebar row with the count of every row and the oldest wait' are present and ran in commit e58e2005's 68 passing tests.
- Criterion 16: met. My audit of 3e5078c marked this met. `extensions/inbox/test/web/inbox.test.ts` is unchanged in the range and ran in commit e58e2005's 68 passing tests; the notes record the preview opening `?inbox=1` at `question:1`.
- Criterion 17: unmet. The last review section is 'Review follow-up, #44359, range 03b12760e..3e5078c28', with whole range fac5d05e..3e5078c28. Commit e58e2005 follows that tip and changes ten files, including `extensions/inbox/web.tsx`, `server/events.ts`, `server/extensions.ts`, `server/main.ts` and `test/extension-harness.ts`. No review section covers it.

---

author: landing-audit
created: 2026-12-14T15:38:10Z

---

Landing audit #45648 checked 83b7714: passed.
- Criterion 1: met. My audit of e58e200 marked this met. `extensions/inbox/test/inbox.test.ts` > 'adds one item per notice, once per open text, and again after a dismissal' is untouched by commit 83b771409, and commit 83b771409 records `pnpm test --run extensions/inbox/` 33 passed in 7 files.
- Criterion 2: met. My audit of e58e200 marked this met. The same test covers two same-text events leaving one item and a new item after a dismissal, and it ran in commit 83b771409's 33 passing inbox tests.
- Criterion 3: met. My audit of e58e200 marked this met. `inbox.test.ts` > 'adds the reported failed run with its branch, error and conversation' is present and ran in commit 83b771409's 33 passing inbox tests.
- Criterion 4: met. My audit of e58e200 marked this met. `inbox.test.ts` > 'dismisses an item from the document' and 'refuses a dismiss without a key' are present and ran in commit 83b771409's 33 passing inbox tests.
- Criterion 5: met. My audit of e58e200 marked this met. `extensions/inbox/test/open.test.ts` > 'keeps the first 300 characters of a long notice and a long error' is present and ran in commit 83b771409's 33 passing inbox tests.
- Criterion 6: met. My audit of e58e200 marked this met. `open.test.ts` > 'keeps at most 200 items and drops the oldest notice first' and 'drops the oldest item when no notice is left to drop' are present and ran in commit 83b771409's 33 passing inbox tests.
- Criterion 7: met. My audit of e58e200 marked this met. Commit 83b771409 changes only `extensions/inbox/test/web/app-badge-overlay.test.ts`, so the watchdog test 'recovers an ownerless failure without a default and records it without waking anyone' and its fixtures are unchanged.
- Criterion 8: met. My audit of e58e200 marked this met. `test/events.test.ts` and `server/events.ts`, `server/extensions.ts`, `server/main.ts` are unchanged by commit 83b771409, and the latest review confirms the formatting commit changed no behaviour.
- Criterion 9: met. My audit of e58e200 marked this met. The notes record the preview's toast and one failure row, `desktop-failure.png` shows the single failure row for conversation #140, and commit 83b771409 changes only a badge test.
- Criterion 10: met. My audit of e58e200 marked this met. `extensions/inbox/test/web/rows.test.ts` and its static renders are present and ran in commit 83b771409's 33 passing inbox tests.
- Criterion 11: met. My audit of e58e200 marked this met. The screenshots taken at 3ffbb0f95 show the three tabs, the notice pane with Dismiss at desktop and phone width and the failed run with Dismiss and Open in branch #140, and the user approved them as criterion 11 evidence in the notes' card #218 section. Commit 83b771409 changes only a test.
- Criterion 12: met. My audit of e58e200 marked this met. `rows.test.ts` > 'shows only the question rows on the questions tab, and only the server rows on the alerts tab' is present and ran in commit 83b771409's 33 passing inbox tests.
- Criterion 13: met. My audit of e58e200 marked this met. `extensions/inbox/test/web/command.test.ts` is present and ran in commit 83b771409's 33 passing inbox tests.
- Criterion 14: met. My audit of e58e200 marked this met. The notes record the preview: Dismiss on a notice left it and the count fell 5 to 4, and `⇧D` on a failed run left it and the count fell 4 to 3. Commit 83b771409 changes only a badge test.
- Criterion 15: met. My audit of e58e200 marked this met. `rows.test.ts` > 'counts every row and takes the oldest wait for the sidebar' and 'draws the sidebar row with the count of every row and the oldest wait' are present and ran in commit 83b771409's 33 passing inbox tests.
- Criterion 16: met. My audit of e58e200 marked this met. `extensions/inbox/test/web/inbox.test.ts` is unchanged in the range and ran in commit 83b771409's 33 passing inbox tests; the notes record the preview opening `?inbox=1` at `question:1`.
- Criterion 17: met. The last review section is 'Review follow-up, #44359, range e58e2005e..83b771409', with whole range fac5d05e..83b771409, which ends at the submitted tip. It confirms commit e58e2005e as formatting only and records its P2 finding on `extensions/inbox/test/web/app-badge-overlay.test.ts` as fixed in 83b771409, a commit in the range. The earlier P2 findings are fixed or settled by the user's card #221 decision recorded in the notes, and card #216 settles the write order and the stopped mutation run.

---

author: landing-audit
created: 2026-12-14T15:45:39Z

---

Landing audit #45648 checked 3ba5a06: blocked.
- Criterion 1: met. My audit of 83b7714 marked this met. Commit 3ba5a062d changes only a subagents test stub, so `extensions/inbox/test/inbox.test.ts` and the 33 passing inbox tests recorded at 83b771409 stand.
- Criterion 2: met. My audit of 83b7714 marked this met. The same test covers two same-text events leaving one item and a new item after a dismissal, and commit 3ba5a062d does not change `open.ts` or the test.
- Criterion 3: met. My audit of 83b7714 marked this met. `inbox.test.ts` > 'adds the reported failed run with its branch, error and conversation' is unchanged by commit 3ba5a062d.
- Criterion 4: met. My audit of 83b7714 marked this met. `inbox.test.ts` > 'dismisses an item from the document' and 'refuses a dismiss without a key' are unchanged by commit 3ba5a062d.
- Criterion 5: met. My audit of 83b7714 marked this met. `extensions/inbox/test/open.test.ts` > 'keeps the first 300 characters of a long notice and a long error' is unchanged by commit 3ba5a062d.
- Criterion 6: met. My audit of 83b7714 marked this met. `open.test.ts` > 'keeps at most 200 items and drops the oldest notice first' and 'drops the oldest item when no notice is left to drop' are unchanged by commit 3ba5a062d.
- Criterion 7: met. My audit of 83b7714 marked this met. Commit 3ba5a062d adds an `emit` stub to the subagents fixture only; `extensions/watchdog/test/watchdog.test.ts` is unchanged, and commit 3ba5a062d records `pnpm test --run extensions/subagents/test/subagents.test.ts extensions/watchdog/` 115 passed in 2 files.
- Criterion 8: met. My audit of 83b7714 marked this met. `test/events.test.ts` and `server/events.ts`, `server/extensions.ts`, `server/main.ts` are unchanged by commit 3ba5a062d.
- Criterion 9: met. My audit of 83b7714 marked this met. The notes record the preview's toast and one failure row, `desktop-failure.png` shows the single failure row for conversation #140, and commit 3ba5a062d changes only a subagents test stub.
- Criterion 10: met. My audit of 83b7714 marked this met. `extensions/inbox/test/web/rows.test.ts` and its static renders are unchanged by commit 3ba5a062d.
- Criterion 11: met. My audit of 83b7714 marked this met. The screenshots taken at 3ffbb0f95 show the three tabs, the notice pane with Dismiss at desktop and phone width and the failed run with Dismiss and Open in branch #140, and the user approved them as criterion 11 evidence in the notes' card #218 section. Commit 3ba5a062d touches no UI code.
- Criterion 12: met. My audit of 83b7714 marked this met. `rows.test.ts` > 'shows only the question rows on the questions tab, and only the server rows on the alerts tab' is unchanged by commit 3ba5a062d.
- Criterion 13: met. My audit of 83b7714 marked this met. `extensions/inbox/test/web/command.test.ts` is unchanged by commit 3ba5a062d.
- Criterion 14: met. My audit of 83b7714 marked this met. The notes record the preview: Dismiss on a notice left it and the count fell 5 to 4, and `⇧D` on a failed run left it and the count fell 4 to 3. Commit 3ba5a062d changes only a subagents test stub.
- Criterion 15: met. My audit of 83b7714 marked this met. `rows.test.ts` > 'counts every row and takes the oldest wait for the sidebar' and 'draws the sidebar row with the count of every row and the oldest wait' are unchanged by commit 3ba5a062d.
- Criterion 16: met. My audit of 83b7714 marked this met. `extensions/inbox/test/web/inbox.test.ts` is unchanged in the range and passed at 83b771409; the notes record the preview opening `?inbox=1` at `question:1`.
- Criterion 17: unmet. The last review section is 'Review follow-up, #44359, range e58e2005e..83b771409', with whole range fac5d05e..83b771409. Commit 3ba5a062d follows that tip and changes `extensions/subagents/test/subagents.test.ts`. No review section covers that commit.
- extensions/subagents/test/subagents.test.ts: extra file. The Files list does not name it and the card #218 approval does not add it; the notes record the fix without a user decision that adds the file.

---

author: landing-audit
created: 2026-12-14T16:50:09Z

---

Landing audit #45648 checked ec6d99c: passed.
- Criterion 1: met. My audit of 3ba5a06 marked this met. `extensions/inbox/test/inbox.test.ts` > 'adds one item per notice, once per open text, and again after a dismissal' is present; commit ec6d99c3d records `pnpm test --run extensions/workspaces/test/landing-notes.test.ts test/events.test.ts extensions/inbox/` 48 passed in 9 files, and the new commits change only `server/events.ts`.
- Criterion 2: met. My audit of 3ba5a06 marked this met. The same test covers two same-text events leaving one item and a new item after a dismissal, and it ran in commit ec6d99c3d's 48 passing tests.
- Criterion 3: met. My audit of 3ba5a06 marked this met. `inbox.test.ts` > 'adds the reported failed run with its branch, error and conversation' is present and ran in commit ec6d99c3d's 48 passing tests.
- Criterion 4: met. My audit of 3ba5a06 marked this met. `inbox.test.ts` > 'dismisses an item from the document' and 'refuses a dismiss without a key' are present and ran in commit ec6d99c3d's 48 passing tests.
- Criterion 5: met. My audit of 3ba5a06 marked this met. `extensions/inbox/test/open.test.ts` > 'keeps the first 300 characters of a long notice and a long error' is present and ran in commit ec6d99c3d's 48 passing tests.
- Criterion 6: met. My audit of 3ba5a06 marked this met. `open.test.ts` > 'keeps at most 200 items and drops the oldest notice first' and 'drops the oldest item when no notice is left to drop' are present and ran in commit ec6d99c3d's 48 passing tests.
- Criterion 7: met. My audit of 3ba5a06 marked this met. `extensions/watchdog/test/watchdog.test.ts` > 'recovers an ownerless failure without a default and records it without waking anyone' asserts one `watchdog.run-failed` event from the recording fixture; commit ec6d99c3d records the watchdog suite passing among 131 tests in 7 files.
- Criterion 8: met. My audit of 3ba5a06 marked this met. `test/events.test.ts` > 'records the manager notice raised during load and a facet notice once, and no toast-only notice' is present and ran in commit ec6d99c3d's 48 passing tests, which include `test/events.test.ts` after the `server/events.ts` change.
- Criterion 9: met. My audit of 3ba5a06 marked this met. The notes record the preview's toast and one failure row, `desktop-failure.png` shows the single failure row for conversation #140, and the new commits change only `server/events.ts`.
- Criterion 10: met. My audit of 3ba5a06 marked this met. `extensions/inbox/test/web/rows.test.ts` > 'lists questions, notices, failures and provided rows in one list, oldest first', 'tags and titles each row by its kind' and the static renders are present and ran in commit ec6d99c3d's 48 passing tests.
- Criterion 11: met. My audit of 3ba5a06 marked this met. The screenshots taken at 3ffbb0f95 show the three tabs, the notice pane with **Dismiss** at desktop and phone width, and the failed run with **Dismiss** and **Open in branch #140**, and the user approved them as criterion 11 evidence in the notes' card #218 section. The new commits touch no UI code.
- Criterion 12: met. My audit of 3ba5a06 marked this met. `rows.test.ts` > 'shows only the question rows on the questions tab, and only the server rows on the alerts tab' is present and ran in commit ec6d99c3d's 48 passing tests.
- Criterion 13: met. My audit of 3ba5a06 marked this met. `extensions/inbox/test/web/command.test.ts` > 'shows the Inbox on the questions view from the palette command' is present and ran in commit ec6d99c3d's 48 passing tests.
- Criterion 14: met. My audit of 3ba5a06 marked this met. The notes record the preview: Dismiss on a notice left it and the sidebar count fell 5 to 4, and `⇧D` on a failed run left it and the count fell 4 to 3. The new commits touch no UI code.
- Criterion 15: met. My audit of 3ba5a06 marked this met. `rows.test.ts` > 'counts every row and takes the oldest wait for the sidebar' and 'draws the sidebar row with the count of every row and the oldest wait' are present and ran in commit ec6d99c3d's 48 passing tests.
- Criterion 16: met. My audit of 3ba5a06 marked this met. `extensions/inbox/test/web/inbox.test.ts` is unchanged in the range and ran in commit ec6d99c3d's 48 passing tests; the notes record the preview opening `?inbox=1` at `question:1`.
- Criterion 17: met. The last review section is 'Review, #44359, range fac5d05e..ec6d99c3d: APPROVED', which ends at the submitted tip. It describes the rounds after the merge (the cursor seed at start, the drain reseed for a lost cursor and the retry of the iteration), records the checks passing, and states that every finding across the rounds is fixed or settled by the user's decisions: cards #216 (write order, mutation stopped), #218 (files and screenshots), #221 (the remaining test-evidence gaps) and #224 (the subagents test file).

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as beae38deeeb3b07581f9306655ba3bcc2071e6fe on ulti-agent-main (#23144), 28 commits.

The Inbox lists server notices and reported failed runs beside the questions, with three tabs, Dismiss, Dismiss all over the shown rows, whole-text notice dedupe, a reading pane per kind and a sidebar count. The app icon badge counts every Inbox row and waits for both documents, a failed Inbox action rethrows so the page shows its notice, and the reactor drain seeds a lost cursor in its own commit and retries the iteration when the cursor vanishes before the handler. The fast tests pass at the tip (48 tests across workspaces landing-notes, events and inbox, and 131 in the watchdog, subagents, questions and refs suites), the notes record the user's decisions on every added file and the remaining known gaps, and the review covers the whole range to the submitted tip with an approving verdict.
<!-- SECTION:FINAL_SUMMARY:END -->

# Inbox

Everything that waits on the user, oldest first, answered or dismissed in place: the `inbox` surface, first tab after
Agent. One list of four kinds of row:

- **Questions**: exactly the messages `waiting` (questions) returns over the Messages log, read live and never copied
  (`items.tsx`); a question row leaves the moment it is answered or dismissed, wherever that happened.
- **Notices**: one item per server notice, from the host's own (`core`) or an extension's.
- **Failed runs**: one item per run that Watchdog reported as failed, also one that reached no conversation.
- **Provided rows**: what other extensions add through the `inbox.items` point (`ui.tsx`).

The notices and failed runs are durable: they wait in `inbox.open`, a document on conversation 1, until the user
dismisses one, and a reload, a restart or another browser shows them again.

## Surface (`web.tsx`)

- **List**: one row per item, the asking branch's feature chip and `#id` as the sidebar draws them, a `preview` tag
  when the text links to a local preview (`http://127.0.0.1:…` or `localhost`), else the row's own tag: `question`,
  `notice`, `failure`, or a provided row's tag. A notice's row names the extension that raised it. The title is the
  message's bold lead or first line, the notice's, the failed run's (`<branch> failed`) or the provided title; the gist
  under it is the message's first question or the provider's gist. How long it has waited is amber past an hour.
- **Tabs**: `All · N`, `Questions · N` and `Alerts · N` filter the list; `Alerts` is the server's notices and failed
  runs. ⌘K **Show open questions** opens the questions tab, and so does a mounted Inbox when a command asks for it.
- **Dismiss all**, under the tabs, closes every row of the shown tab that the Inbox may close: on `Alerts` the server's
  items in one commit (`dismissAll`), on `Questions` every open question through questions' `dismiss`, on `All` both.
  A provided row stays: its own pane owns its buttons.
- **Reading pane** for the selected row:
  - a question: the title, the rest of the text (messages' `Body`), its forwarded images (`MessageImages`), its files
    (`MessageFiles`: media tiles and file rows), **Open
    preview** (a new tab) when it links one, **Open in branch #id** (messages' `messages:open {conversation, message}`),
    and the answer card itself (questions' `MessageQuestions`). When the shown item leaves, the one that took its
    place, the next oldest, shows.
  - a notice: its text and **Dismiss**.
  - a failed run: `<branch> failed`, the error in the destructive tone, **Dismiss** and **Open in branch #id**. The
    last step, the login hint and the retry outcome stay on Watchdog's card in the branch.
  - a provided row: its title, its gist and the provider's own pane, which owns its buttons: the Inbox shows no
    Dismiss for it.
- **Keys** (desktop): `j`/`k` move the selection, `⇧D` dismisses the selected notice or failed run, `⇧O` opens the
  branch, and the card's own keys (1–9, letters, ↵, ⇧↵) answer a selected question: the Inbox passes `keys` to the
  card. A question keeps its own card and a provided row its own buttons, so `⇧D` leaves both alone. A branch's
  transcript keeps its own rule (`keyCard`) when the Inbox is not on screen.
- **Phone**: the list full width; a tap shows the row full screen with a back arrow, the answer card after the text.
- **Zero**: "Nothing waits on you", the questions answered or dismissed today, and a link to the default conversation when configured.

`?inbox=<message>` on load opens the surface at that question and leaves the address; the `inbox:open {message}` event
does the same at runtime (a push notification's tap, `extensions/push`). Both name a question's message, never a notice
or a failed run: a notice's id and a message's id can be equal, so rows key by kind and id, and `data-inbox-row` stays
question-only.

## Server items (`server.ts`, `open.ts`, `refs.ts`)

A reactor on `ultimate.notice` and `watchdog.run-failed` writes one item per event into `inbox.open` on conversation 1:

```ts
type InboxItem =
  | { key: 'notice:<event>'; kind: 'notice'; at: number; extension: string; text: string }
  | {
      key: 'failure:<event>'
      kind: 'failure'
      at: number
      conversation: number
      text: string
      error: string
    }
```

Rules, all in `open.ts`:

- **From now on.** The reactor reads the event log from the moment it starts, so a fresh Inbox imports none of the
  notices the project recorded before. A facet reload keeps its cursor and continues.
- **One item per distinct notice text while it is open.** The whole text decides: an item keeps its first 300 characters
  and a short digest of the rest, so two notices that differ only after character 300 stay two items. After a dismissal,
  the next event with that text adds a new item. Two failed runs of one branch are two items: each report is its own
  event.
- **300 characters** of a notice's text and of an error are kept; the event log and the transcript keep the whole text.
- **200 open items** and no more: the document is copied to every page, so a chatty extension must not grow it without a
  bound. It drops the oldest notice first, then the oldest item, so repeated notices cannot push the questions and
  failures the user still has to act on out of it.
- **`dismiss { key }`** removes one item; an item another surface dismissed first is not an error. **`dismissAll
  { keys }`** removes the items with those keys in one commit, and only them: an alert raised after the list was read
  stays, and an empty list removes nothing.

The host records an extension's notice once per distinct message per facet load (`server/extensions.ts`), so a dismissed
extension notice returns only when its facet reloads. A notice that also describes a failed run records none itself:
Watchdog raises that one as a toast only.

## Rows other extensions add (`ui.tsx`)

```ts
type ProvidedItem = {
  key: string // unique among every provided row the Inbox lists
  at: number // when it started waiting: the list is oldest first
  conversation?: number // drawn as the row's chip
  tag: string // the row's tag, like `review`
  title: string
  gist?: string // one line under the title
  pane: ReactNode // what the reading pane shows, buttons included
}
```

`key` is unique among every provided row the Inbox lists, not only within one provider's own, because the Inbox keys
the selection and the row by it. `inbox.items` is a web point: every provider's rows appear, in discovery order, and a
provider that throws is left out behind its inline error card.

## Elsewhere

- **Sidebar**: the `inbox.row` contribution to `sidebar.header`, a row under @ultimate's, amber `Inbox · N · oldest 2h` while any row waits,
  a quiet `Inbox` at zero; a click opens the surface. `N` counts the questions, the notices, the failed runs and every
  provided row. @ultimate's own row says `waits on you` only for a card it asked itself.
- ⌘K **Open Inbox**, and **Show open questions** for the questions view.
- **App icon**: an installed app shows the count as a badge on its Dock, taskbar or home-screen icon
  (`navigator.setAppBadge`), on every surface and not only the Inbox. The badge is cleared at zero and left alone until
  the messages arrive, so a page load does not blank a count another window set; a browser without the Badging API
  shows nothing, and iOS shows it only once notifications are allowed. Only an open page updates it, so the last count
  stays after the last window closes; with this extension disabled the updates stop and the count stays.

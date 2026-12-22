The Agent surface's sidebar: the column with its three sections, the title row, the pinned chats, the ordinary
conversation list, and the points that let other extensions contribute to it. It depends only on core extensions.

## The column and its sections

The sidebar extension owns the column and registers it in the `sidebar` slot (`SidebarColumn`, `column.tsx`). The
column renders three section slots in order: `sidebar.header` at the top, `sidebar.main` taking the free height, and
`sidebar.footer` at the bottom; the whole column scrolls.

Each extension contributes its own part with `{ id, component }`, where the id starts with the extension's name. The
sidebar holds the default layout table and orders each section by the merged `sidebar.layout` point. The default table:

| Section                 | Id                              | Owner              |
| ----------------------- | ------------------------------- | ------------------ |
| `sidebar.header`        | `sidebar.title`                 | `sidebar`          |
| `sidebar.title.actions` | `memory.button`                 | `memory`           |
| `sidebar.header`        | `supercoordinator.ultimate-row` | `supercoordinator` |
| `sidebar.header`        | `inbox.row`                     | `inbox`            |
| `sidebar.header`        | `workspaces.lander`             | `workspaces`       |
| `sidebar.header`        | `subagents.standing`            | `subagents`        |
| `sidebar.main`          | `automations.section`           | `automations`      |
| `sidebar.main`          | `sidebar.pinned`                | `sidebar`          |
| `sidebar.main`          | `lineage.in-flight`             | `lineage`          |
| `sidebar.main`          | `conversations.summary`         | `conversations`    |
| `sidebar.footer`        | `lineage.history`               | `lineage`          |
| `sidebar.footer`        | `sidebar.chats`                 | `sidebar`          |

The title row (`sidebar.title`, `title.tsx`) shows the project's swatch, name and path from home, then the
`sidebar.title.actions` slot: `memory` contributes the memory count button there and opens the Memory surface. The
title row stays while no contribution fills the slot.

`sidebar.pinned` draws the chats pinned to the top of the sidebar, between the Automations section and In flight.
`sidebar.chats` is the ordinary conversation list at the bottom, below Earlier and Concluded.

A part shows only while its owner extension is enabled. The sections claim the conversations they list through
`conversations.listed`: this extension claims the chats, threads claims its threads, subagents claim standing agents,
supercoordinator claims the coordinator and workspaces claims landers. `lineage`'s fallback lists show every other
top-level conversation except conversation 1.

## Ordinary conversations

The list (`OrdinaryConversations`, `ordinary.tsx`) is the `sidebar.chats` contribution: it shows the conversations
that the user created as chats (`isChat`, `chats.ts`): the shared create operation marks them with the `chat` label,
and a chat has no parent and is not a branch. Branches, subagents, threads, standing agents and internal records do not
show here. The latest activity (input or answer) comes first; empty new chats sort by their creation order.

An idle row shows the chat title and the age of its latest input or answer. A solid amber dot marks a new answer
in a chat you are not viewing: the ordinary and pinned rows read the seen record and the unseen rule (`useSeenRecord`,
`isUnseen`) from `conversations`. Other states add a second line with the state, the last reply's activity if available, and the age. The
task graph and conversation overview determine whether a chat is working. The message board supplies open questions.
Under each chat row, the `subagents` extension renders that chat's subagent fold (`SubagentFold`), closed by default:
opening it shows the chat's children. Under the fold, `conversations.under-row` shows the rows other extensions add,
such as its open threads.

Hover over a row to read its full title and summary history, most recent first. Use the `…` menu to rename the
chat or compact its context. When the sidebar is docked, you can also double-click the row to rename it. The shown row has
`aria-current="page"`. Beside another surface (such as Memory), no row is marked.
**New conversation** runs `ultimate.new` to create a chat and show it.

Directly under **New conversation**, the most recent chats appear unfolded (up to 5 by default, `DEFAULT_RECENT` in
`chats.ts`). Any older chats overflow into a collapsible **Conversations** header with the overflow count (`Section`,
`section.tsx`, `defaultOpen={false}`): folded by default, its open state kept per user in
`ext.conversations.openSections`, hidden when there is no overflow, and showing a pulsing dot on the folded header when an overflow chat is working.
An amber dot marks an unread answer.

A pinned chat leaves this list for the pinned group (`splitPinned`, `chats.ts`), so its title shows once. The recent
slots and the overflow count apply to the unpinned chats. `No conversations yet.` tests the project's chat count, so
it stays hidden while the pinned group holds its only chats.

Set `"sidebar": { "recentConversations": 5 }` (or top-level `"recentConversations": 5`) in `~/.ultimate/settings.json`
or `<project>/.ultimate/settings.json` (project over user; `0` folds all chats into **Conversations**). The `sidebar`
server facet (`server.ts`, `reloadOnSettings = true`) exposes `config` (`ConfigAction`, `refs.ts`: no arguments →
`{ recent: number }`), which the sidebar refetches live whenever a settings file is saved.

## Pinned chats

A chat the user returns to stays at the top of the sidebar until they unpin it. `Pin to top` in its `…` menu pins it
and `Unpin` releases it; both go through `pinToggle` (`chats.ts`). A chat can also start pinned from the composer: while
New is chosen, its pin toggle creates an ordinary chat and adds it as the newest pin through `usePins`, which `ui.tsx`
exports for other extensions.

The group (`PinnedConversations`, `pinned.tsx`) is the `sidebar.pinned` contribution in `sidebar.main`, between
Automations and In flight, and draws nothing while no chat is pinned. A pinned id whose conversation is gone, or is no
longer an ordinary chat (a branch, a subagent, a thread), is skipped and stays in the list as an unused pin. Several
pinned chats show the newest pin first.

A pinned row copies the In flight branch row: the pin glyph, the state dot and the title, then its label tag, its state
word and the age. It always says where the chat stands, `idle` included, and its dot turns amber for an answer the user
has not read. It shows its subagents open when the page loads, as an In flight branch row does: the `subagents`
one-line child rows sit under a `Sub-agents · N` fold trigger that hides them when clicked and shows them again on a
second click. It also renders `conversations.under-row` for its conversation.

The pins are the user's own sidebar state, `ext.conversations.pinned` in `state.tsx` (`usePins`): a `number[]` whose
last entry is the newest pin. They survive a reload like `ext.conversations.seen` and `ext.conversations.openSections`,
and no settings key holds them. `ui.tsx` exports `usePins` so another extension, such as the composer's New mode, can
pin a chat it starts.

## A folding section

`section.tsx` is the sidebar's shared collapsible section: a quiet mono heading with a count bubble, and its rows. The
lineage In flight section and workspaces' Landed fold use it too (`@ultimate/ext/sidebar/section.tsx`).

## Where a page opens

`OpenLatest` (an overlay) opens a conversation only when none is selected, on a first load or when the remembered one
is gone (`landing`, `chats.ts`). It opens the latest ordinary chat. When there is no chat, the empty new-chat screen
stays. It never creates `@ultimate`, starts a model turn, or selects conversation 1, the project's keeper.

## Points

`ui.tsx` exports `usePins`, `useShell` and `useSidebarState` (`state.tsx`: the pins, switch conversations and surfaces,
run commands) and two points:

- `sidebar.layout` (`SidebarLayout`): a map of contribution id to priority for the sidebar sections. A provider adds a
  new id or overrides a built-in id; a later provider in discovery order wins an id. Contributions without an entry
  come after the mapped contributions of their section, in their own `order`.
- The title actions slot `sidebar.title.actions` takes `memory.button` from `memory`.

Rows under a conversation row and claimed conversations use the points of `conversations`: `conversations.under-row`
and `conversations.listed` (`extensions/conversations/README.md`).

The UI state keys keep the names they had as part of conversations (`ext.conversations.*`).

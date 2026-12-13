The Agent surface's sidebar: the ordinary conversation list with **New conversation**, the chats pinned above it, and the
points that let other extensions add sections to the sidebar. It depends only on core extensions. The optional coding
workflow's project tree is a separate section of the `sidebar` slot (`extensions/coding-workflow/README.md`); its tree
draws the `sidebar.top` slot that the pinned chats use.

## Ordinary conversations

The list (`OrdinaryConversations`, `ordinary.tsx`) is the last section of the sidebar, under the other sections: the
coding workflow's project tree stretches above it. It shows the conversations that
the user created as chats (`isChat`, `chats.ts`): the shared create operation marks them with the `chat` label, and a
chat has no parent and is not a branch. Branches, subagents, threads, standing agents and internal records do not
show here. The latest activity (input or answer) comes first; empty new chats sort by their creation order.

An idle row shows the chat title and the age of its latest input or answer. A solid amber dot marks a new answer
in a chat you are not viewing. The sidebar tracks which answers you have seen in `ext.conversations.seen`.
Other states add a second line with the state, the last reply's activity if available, and the age. The task graph
and conversation overview determine whether a chat is working. The message board supplies open questions.
The row does not list the chat's subagents.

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
and `Unpin` releases it; both go through `pinToggle` (`chats.ts`).

The group (`PinnedConversations`, `pinned.tsx`) draws in the coding workflow's tree, between the automations section and
**In flight**, and draws nothing while no chat is pinned. A pinned id whose conversation is gone, or is no longer an
ordinary chat (a branch, a subagent, a thread), is skipped and stays in the list as an unused pin. Several pinned
chats show the newest pin first. With the coding workflow disabled the group has no place to draw and stays hidden.

A pinned row copies the In flight branch row: the pin glyph, the state dot and the title, then its label tag, its state
word and the age. It always says where the chat stands, `idle` included, and its dot turns amber for an answer the user
has not read.

The pins are the user's own sidebar state, `ext.conversations.pinned` in `state.tsx` (`usePins`): a `number[]` whose
last entry is the newest pin. They survive a reload like `ext.conversations.seen` and `ext.conversations.openSections`,
and no settings key holds them.

## A folding section

`section.tsx` is the sidebar's shared collapsible section: a quiet mono heading with a count bubble, and its rows. The
coding workflow's In flight and Landed sections use it too (`@ultimate/ext/sidebar/section.tsx`).

## Where a page opens

`OpenLatest` (an overlay) opens a conversation only when none is selected, on a first load or when the remembered one
is gone (`landing`, `chats.ts`). It opens the latest ordinary chat. When there is no chat, the empty new-chat screen
stays. It never creates `@ultimate`, starts a model turn, or selects conversation 1, the project's keeper.

## Points

`ui.tsx` exports `useShell` and `useSidebarState` (`state.tsx`: switch conversations and surfaces, run commands) and
three points for other sidebar sections:

- `sidebar.unlisted` (`Unlisted`): conversations that no section lists as a row of its own. The sidebar provides it
  with the ordinary chats, so the coding tree leaves them to this list. `threads` adds every thread and the stored
  side chats of an earlier design ([threads](../threads/README.md)).
- `sidebar.under-ultimate` (`UnderUltimate`): rows that the coding tree nests under `@ultimate`'s row.
- `sidebar.under-source` (`UnderSource`): rows that another extension nests under the row of the conversation it
  receives, given as that conversation's id. `threads` provides an open thread under its source's row this way.

The UI state keys keep the names they had as part of conversations (`ext.conversations.*`).

---
id: ULT-81
title: Move the ordinary chat list into an extension of its own
status: To refine
assignee: []
created_date: '2026-12-09T23:55:20Z'
labels:
  - ui
  - sidebar
  - refactor
milestone: m-6
dependencies: []
priority: medium
type: task
ordinal: 96000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create another task to move the ordinary chat, so the the normal conversations at the bottom of the sidebar to its own extension. Right now it's part of the sidebar and it seems to be wrong to have it coupled there and actually there is no way to disable, for example, those if you don't want them. So the goal here would be to move it into its own extension that has all those behaviors self-contained."

How the ordinary chat list is built today (`extensions/sidebar/`):

- `ordinary.tsx` holds `OrdinaryConversations` (the list with New conversation, the 5 recent chats and the folded **Conversations** section), `useChatIds` for the `Unlisted` point, and `OpenLatest` on the overlay. `web.tsx` registers the list in the `sidebar` slot at order 200.
- The `sidebar` extension is a core extension with no switch, so the ordinary list always shows.
- The same extension also holds parts that other extensions import and that must stay reachable: `Section` and `More` (`section.tsx`, used by the coding workflow's In flight and Landed sections), `OrdinaryRow` (`row.tsx`), `useShell` and `useSidebarState` (`state.tsx`, imported by seven extensions), the `Unlisted` and `UnderUltimate` points (`ui.tsx`), the chat rules `isChat` and `splitChats` (`chats.ts`), and the `recentConversations` setting facade with its `config` action (`server.ts`, `refs.ts`).

The task moves the list and its behaviors into an extension of its own that the user can disable, and leaves the shared parts where the other extensions can still import them.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

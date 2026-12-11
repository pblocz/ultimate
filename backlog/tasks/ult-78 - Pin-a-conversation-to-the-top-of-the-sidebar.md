---
id: ULT-78
title: Pin a conversation to the top of the sidebar
status: Done
assignee: []
created_date: '2026-12-09T21:09:38Z'
updated_date: '2026-12-11T02:59:30Z'
labels:
  - ui
  - sidebar
milestone: m-6
dependencies: []
priority: medium
type: feature
ordinal: 93000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "let's create a task for pinning a conversation in the sidebar. The reason for that is that right now conversations are all at the bottom and they can just get lost. Conversations are supposed to be more of a temporary thing, but if it's kind of a longer conversation when we are when I'm discussing an idea, I might want to pin it to the top to kind of be As a kind of proxy standing conversation for a bit, so I can then finish the conversation and unpin it."

A pinned chat stays at the top of the sidebar list, above the chats sorted by latest activity, until the user unpins it.

Today the ordinary chat list is the last section of the sidebar (`extensions/sidebar/ordinary.tsx`). It sorts the chats by their latest input or answer, shows up to 5 recent chats unfolded, and folds the older ones under a **Conversations** header. Nothing holds a chat in place, so a chat that the user returns to moves down as other chats get activity.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A chat pinned from its `…` menu appears in the group, below the automations section and above In flight. Check: observe the running app at `http://127.0.0.1:4747`; `extensions/sidebar/test/web/pinned.test.ts` proves the group renders its rows.
- [x] #2 A pinned row starts with a pin glyph, then the state dot and the title. Check: `pnpm test extensions/sidebar/` runs `extensions/sidebar/test/web/pinned.test.ts`.
- [x] #3 A pinned row's second line shows the message's label tag when the chat has one, the state word and the age. Check: `pnpm test extensions/sidebar/` runs `extensions/sidebar/test/web/pinned.test.ts`.
- [x] #4 The state word is present in every state: `idle`, the phase word while working, `waits on you`, `failed`. Check: `pnpm test extensions/sidebar/` runs `extensions/sidebar/test/web/pinned.test.ts`.
- [x] #5 The row menu offers `Pin to top` on an unpinned chat and `Unpin` on a pinned one. Check: observe the running app, because a static render does not open the menu.
- [x] #6 A pinned chat does not appear in the ordinary list, and unpinning returns it to its sorted place. Check: `pnpm test extensions/sidebar/` runs `extensions/sidebar/test/sidebar.test.ts`; observe the unpin.
- [x] #7 Several pinned chats show the newest pin first. Check: `pnpm test extensions/sidebar/` runs `extensions/sidebar/test/sidebar.test.ts`.
- [x] #8 The group draws nothing when no chat is pinned, and skips a pinned id whose conversation is gone or is no longer a chat. Check: `pnpm test extensions/sidebar/` runs `extensions/sidebar/test/sidebar.test.ts` and `test/web/pinned.test.ts`.
- [x] #9 The pins survive a page reload. Check: observe the running app: pin a chat, reload the page, the chat is still in the group.
- [ ] #10 The ordinary list shows `No conversations yet.` only when the project has no chat. Check: observe the running app with the only chat pinned: `New conversation` stands alone.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

Today the ordinary chats live only at the bottom of the sidebar (`extensions/sidebar/ordinary.tsx`, slot order 200), sorted by their latest input or answer: up to 5 unfolded, the rest folded under a **Conversations** heading. A chat that the user returns to keeps sinking as other chats get activity, so a longer conversation about an idea is hard to find again.

**Why:** in the user's words, "conversations are all at the bottom and they can just get lost ... if it's kind of a longer conversation when I'm discussing an idea, I might want to pin it to the top ... as a kind of proxy standing conversation for a bit, so I can then finish the conversation and unpin it." Success: a pinned chat holds a fixed place above the branches until the user unpins it.

### Outcome

A pinned chat shows between the automations section and the In flight branches, in the In flight branch row's shape, with a pin glyph, the chat's label tag, its state word and its age, and stays there until the user unpins it from its row menu.

### Approach

`extensions/sidebar` adds a `sidebar.top` contribution at order 0. The coding workflow's tree draws that slot (`extensions/coding-workflow/sidebar.tsx:659`), so the group renders after `AutomationsSection` (order -20) and directly before `<InFlight>`.

`PinnedRow` copies the In flight branch row's shape (`PhasedFlightRow`, `extensions/coding-workflow/root.tsx:150`): a title line with a state dot, and a mono second line with the feature tag, the state word and the age. It adds the pin glyph at the start of the title line. The state comes from `conversationState` and `stateWord` (`extensions/messages/data.tsx`), the phase word through the `ConversationPhase` point, the feature through `useOverview`, and the seen record through `useSidebarState('seen')`. The coding workflow's own `useBranchState` cannot be imported: `extensions/sidebar/api.ts` sets `tier = 'core'`, and the coding workflow is optional.

The row context that `ChatList` computes today (overview, message log, coordinator, parked runs, seen timestamps, clock) moves into one hook that both `ChatList` and the group use. The chat menu becomes one component, so `OrdinaryRow` and `PinnedRow` offer the same Rename and Compact context, plus `Pin to top` or `Unpin`.

The pin list is durable UI state under `ext.conversations.pinned`, a `number[]` whose last entry is the newest pin, read and written through the existing `useSidebarState` helper in `state.tsx`. A pure helper in `chats.ts` splits the sorted chats into the pinned rows (pin order, newest first) and the rest, and drops ids that are gone or are no longer ordinary chats. `ordinary.tsx` renders only the rest.

### Scope

**Size:** one branch, one component: `extensions/sidebar` (6 source files, the README and 2 test files).

**Non-goals:**
- Do not pin anything but ordinary chats: branches, subagents, side chats, standing agents and the lander stay in the tree. The branch rows already hold a fixed place, and they are not in the bottom list.
- Do not reorder the other sidebar sections: dream stays at -30 and -25, automations at -20, the coding workflow's section at 100 and the ordinary list at 200.
- Do not store the pins in `settings.json` or through a new server action. They are per-project interaction state, like `seen` and `openSections`.
- Do not cap the number of pins. A cap needs its own rule for the chat that falls beyond it.
- Do not show a chat twice in the sidebar.

**Unchanged:** the ordinary list's sort, the 5 recent limit and its `recentConversations` setting, the folded Conversations section and its open state, the unseen dot on ordinary rows, the double-click rename, and `OpenLatest`'s landing choice.

**Files:**
- `extensions/sidebar/web.tsx`: the `sidebar.top` contribution at order 0.
- `extensions/sidebar/pinned.tsx` (new): `PinnedConversations`, the group, and `PinnedRow`, the two-line row.
- `extensions/sidebar/ordinary.tsx`: the shared row context hook; renders only the unpinned chats; the empty text tests the full chat count.
- `extensions/sidebar/row.tsx`: the shared chat menu with `Pin to top` or `Unpin`.
- `extensions/sidebar/chats.ts`: the split helper.
- `extensions/sidebar/state.tsx`: `usePins`.
- `extensions/sidebar/README.md`: the group, the row's shape, the menu item, the state key, the pin order, and the hidden state while the coding workflow is disabled.
- `extensions/sidebar/test/sidebar.test.ts`: the helper cases.
- `extensions/sidebar/test/web/pinned.test.ts` (new): the row's two lines and the group's empty state.

**Related tasks:**
- ULT-58 (Promote a conversation into a branch): a promoted chat stops being a chat, so the group drops it while the pin list keeps its id.

### Decisions

1. One task, one branch; all work stays in `extensions/sidebar`. Rejected: two tasks, the stored pins and the helper first and the group and the row second, because the sidebar would show an unfinished half between them. [user]
2. The group renders in the `sidebar.top` slot at order 0, below the automations section and above In flight. Rejected: a `sidebar` slot order below the coding workflow's 100 (above the Project row) and a new point inside the coding workflow's tree, because this place needs no change in another extension. [user]
3. Each pinned row starts with a pin glyph, as the first element of the row. [user]
4. Pin and unpin from the chat's `…` menu only, as `Pin to top` and `Unpin`. Rejected: a hover pin button and a ⌘K command, for a second trigger on a short row. [user]
5. A pinned chat leaves the ordinary list, so no title shows twice; the 5 recent slots and the overflow count apply to the unpinned chats. Rejected: keeping it in both places, because the second copy reads as a duplicate. [user]
6. Several pinned chats show the newest pin first. Rejected: oldest first, and latest activity first, because a fresh pin must appear at the top at once. [user]
7. The group has no heading and no fold; the pin glyph marks the rows. Rejected: a `Pinned` heading with a count, and a foldable section, because a pin that a fold can hide defeats itself. [user]
8. With the coding workflow extension disabled the pins are hidden, because `sidebar.top` has no renderer then. [user]
9. The pins are durable UI state under `ext.conversations.pinned`, not a `settings.json` key and not a new server action or document. [user]
10. The text `No conversations yet.` tests the full chat count, so it does not show while the group holds the project's only chats. [user]
11. A pinned id whose conversation is gone or is no longer an ordinary chat is skipped, and the group draws nothing when no chat is pinned. [user]
12. A pinned row takes the In flight branch row's two lines: the pin glyph, the state dot and the title; then the label tag, the state word and the age. Rejected: the ordinary chat row with its second line only while working, and the project tree row's third activity line. [user]
13. A pinned row always shows the state word, including `idle`. Rejected: the ordinary row's silence while idle, because the group is meant to be watched. [user]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-09 in #88504.

Rejected: two tasks (the stored pins and the helper, then the group and the row), because the sidebar would show an unfinished half between them.

The approved look, drawn from the app's own compiled stylesheet on the running host. It is a mock, not a build of the feature.

![The pinned group between automations and In flight, and the menu on an ordinary chat and on a pinned chat](../assets/ult-78/pinned-chats.png)

Panel A: the group in place, between the automations section and In flight, with the In flight branch row's two lines. Panel B: the menu of an ordinary chat, with `Pin to top`. Panel C: the menu of a pinned chat, with `Unpin`.

Implemented in 895a0592, then observed in the running app of a throwaway e2e fixture booted from that commit: the full app on the faux provider, three chats with the `Sidebar pins` feature tag, driven by Playwright. The fixture file was deleted after the run; `pnpm test extensions/sidebar/` holds the committed tests.

The group between the @ultimate block and the rest of the sidebar, the newest pin first, with the label tag, the state word and the age:

![The pinned group in the running app](../assets/ult-78/pinned-group.png)

`Pin to top` on an ordinary chat, `Unpin` on a pinned chat:

![The menu of an ordinary chat](../assets/ult-78/pin-menu.png)

![The menu of a pinned chat](../assets/ult-78/unpin-menu.png)

Every chat pinned: the ordinary list is empty, `No conversations yet.` is not shown, and New conversation stands alone:

![Every chat pinned](../assets/ult-78/all-pinned.png)

At phone width (390 px) the group keeps its two lines and the title truncates; each row measured 315 px wide with no overflow, and the menu trigger stays visible there:

![The group at phone width](../assets/ult-78/pinned-phone.png)

The pins are durable UI state: after pinning, the root's `ultimate.ui` document held `{"ext.conversations.pinned":[41]}`, and the group still held the pin after a reload. Renaming from both menus still works.

Divergence from the approved mock: the second line starts under the title, not about 30 px further right. Everything else follows the mock.

Final commit of the branch: bd946aca (the menu reads the pins only while it is open, so `test/web/ordinary-row.test.ts` is unchanged and the Files list holds nine files). The screenshots above come from that commit.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as e19e0981b4ed9d5bfff878dc174688b65331efa5 on ulti-agent-main (#89773), 2 commits: bd946acad "Sidebar: pin a conversation to the top" and the merge e19e0981. The task stayed In progress because the branch came from the parent repository, so no landing closed it.

Evidence, at this close:
- `pnpm test extensions/sidebar/` prints 4 files and 14 tests passed, which covers criteria 2, 3, 4, 6, 7 and 8 by their named test files.
- Criteria 1, 3 and 5 were observed on the running host at http://127.0.0.1:4747. The pinned chat "Stop ask_user from advertising option fields on questions" replaced the Automations-to-In-flight gap and showed its label tag, `idle` and its age. Its `...` menu reads `Pin to top` before the pin and `Unpin` after it.
- Criterion 9: a page reload showed the pinned row again from the stored key `ext.conversations.pinned`. An agent-driven page is detached and never writes UI state, so the write leg of this check went through the same `/api/ui` route that an ordinary page uses. The test pin and one probe key were written back to their earlier values after the check.
- Criterion 10 is not checked: this project holds 130 conversations, so the empty-list case does not exist here. `extensions/sidebar/ordinary.tsx:107` draws `No conversations yet.` for an empty list and `extensions/sidebar/README.md:32` states that it tests the project's chat count.
<!-- SECTION:FINAL_SUMMARY:END -->

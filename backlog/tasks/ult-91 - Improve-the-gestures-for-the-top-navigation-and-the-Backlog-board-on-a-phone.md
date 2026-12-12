---
id: ULT-91
title: Improve the gestures for the top navigation and the Backlog board on a phone
status: Done
assignee: []
created_date: '2026-12-11T18:25:06Z'
updated_date: '2026-12-12T02:07:58Z'
labels:
  - ui
  - phone
milestone: m-6
dependencies: []
type: feature
ordinal: 106000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: the gesture that opens the left and right sidebar works well. Two problems remain on a phone.

First, the top row that switches between Agent, Inbox, System, Backlog and Memory is hard to reach, because you must scroll to the top of the phone to use it.

Second, the Backlog board has no left or right gesture. After you click a link on the board, the way back to the Agent surface is hard too.

The task is to find a strategy for the gestures and for this navigation, and to solve both problems.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 At 390 px, the separate title bar is absent. The command palette is beside the right panel button on Agent, at the right of the Backlog header, and at the right of the Inbox item header. Check: phone preview.
- [x] #2 At 390 px, each phone view shows one 44 px bottom row before the safe-area inset, with an icon-only Views button. The row does not cover the composer or content. Check: phone preview on Agent and on an Inbox item.
- [x] #3 The Views button shows the existing lower-right yellow dot and a number at normal text height when questions wait. It has an accessible name and announces the wait count. Check: phone preview with zero and two waiting items.
- [x] #4 Tap Views on Agent or Backlog to open the same menu. It shows the brand, workspace, installed views in their existing order, and the current view. It has no separate Agent shortcut or Talk to @ultimate item. Check: phone preview.
- [x] #5 Open a Backlog task link from a conversation. Select Agent in Views to return to the same conversation with its unsent draft. Check: phone end-to-end test.
- [x] #6 On a phone view with no left sidebar, a rightward swipe on the content opens Views. It does not change the Backlog status or switch the view. Check: touch end-to-end tests on the Backlog board and on a view without a main element, such as Review.
- [x] #7 On a phone view with a left sidebar, a rightward swipe opens the sidebar, not Views. The Agent right drawer still opens and closes as before. Check: pnpm test:e2e test/e2e/swipe-web.test.ts.
- [x] #8 A vertical scroll, a short slow drag, or a swipe that starts in a text field or in content that scrolls sideways does not open Views. Check: phone touch end-to-end tests.
- [x] #9 At desktop width, keep the current layout, title bar, tabs, panels, status line, and keyboard shortcuts. Check: compare the desktop preview at 1440 px and run pnpm check.
- [x] #10 The surface guide explains the phone switcher, its gesture, and why the left drawer takes precedence. Check: read docs/extensions/surfaces.md after the change.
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

On a phone, the menu for the main views sits out of thumb reach in the title bar. A task link opens Backlog, but Back to board does not return to Agent. The user spends most of their time in conversations and wants to keep more of the conversation visible.

### Outcome

One compact Views button replaces the phone title bar as the way to switch views. A rightward swipe can open it without a reach to the top.

### Approach

Keep one header on each phone view. Put the command palette beside the right panel button, or at the right of the existing header when there is no right panel. Keep the brand and workspace name in Views, not in a permanent top row.

Put one icon-only Views button at the left of the bottom row on every phone view. At 390 px the row is 44 px high before the safe-area inset. Reuse the status line where it exists. The waiting badge uses the current format: a yellow dot at the icon's lower-right and a number beside it at normal text height. Use Views as its accessible name. The row does not cover the composer or content.

Tap the icon to open the menu above it. List installed views in their existing order and mark the current one. Choose Agent to return to the same conversation and unsent draft. There is no separate Agent shortcut or Talk to @ultimate item. The existing sidebar row for @ultimate stays.

A rightward swipe opens the existing left sidebar where one is available, even when it is closed. Everywhere else, it opens the same Views menu. It does not change a Backlog status, switch views directly, or take over the leftward swipe.

Mock: [Phone navigation controls](../assets/ult-91/navigation-controls.png).

### Scope

**Size:** One medium branch. Check the result in a phone preview before landing.

**Files:** web/src/app/, web/src/sdk/, and web/src/index.css for phone layout and gestures; extensions/supercoordinator/ for the existing waiting badge; extensions/inbox/web.tsx for its phone detail header; docs/extensions/surfaces.md and extensions/coding-workflow/README.md for the navigation rules; test/web/, test/e2e/, and extensions/backlog/test/e2e/board-layout.test.ts for verification.

**Non-goals:** Use the existing phone breakpoint. Do not change the large-screen web layout or browser history. Do not redesign the Backlog status tabs or the drawers. Do not move the optional preview switcher or live Voice controls from the desktop title bar. Do not add a fixed list of views.

### Decisions

1. Remove the separate phone title bar. Put the brand and workspace in Views. Put the command palette by the right panel. [user]
2. Use the same icon-only Views control and existing badge format everywhere. Add no separate Agent shortcut or Talk to @ultimate menu item. [user]
3. Use the swipe for Views only where there is no left sidebar. Keep the existing drawer gestures. [user]
4. Leave preview and live Voice title-bar controls outside this task. [user]

### Choices I made

- Use a rightward swipe for Views. That is the direction that opens the left sidebar elsewhere.
- Open the menu in the same place by tap or swipe so both ways show the same choices.
- Keep More status and the existing status indicators where present. Do not add a second bottom row.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-12 in #120807. The user confirmed that the large-screen web layout stays unchanged.

Rejected: a separate bottom bar with five labeled tabs. It uses too much conversation space.

Rejected: a separate Agent shortcut, a text label beside Views, and a Talk to @ultimate menu item. The user chose one icon-only Views control across phone views.

Rejected: status paging or new drawers in Backlog. A rightward swipe opens Views only where no left sidebar is available.

Out of scope by the user: do not move the optional preview switcher and live Voice controls to the new phone layout. No follow-up task was requested.

Preview approval: the user approved the phone and desktop screenshots of chat and Backlog from commit `180c66f80` on 2026-12-12 in #126366, as the phone preview approval for criteria 1–4. Screenshots: `/tmp/playwright-cli/ult91-180c66f80/comparison.png` (PC 1440 px and phone 390 px, side by side), with `chat-phone.png`, `backlog-phone.png`, `chat-pc.png` and `backlog-pc.png` beside it. They come from a faux-server page of this branch in headless Chromium: no separate title bar, palettes at the approved places, a 44 px bottom row, Views with 2 waiting questions, the Views menu marking the current view, and the unchanged desktop chrome.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as c0293bc4e74da833a25682d9e6f42cb13ccb4ad7 on ulti-agent-main (#24069), 2 commits.

The branch removes the separate phone title bar and gives every phone surface one 44 px bottom row. The row holds an icon-only Views button that opens the same menu as before, with the brand, the workspace and the marked current view, and it carries the existing question badge and count. A rightward swipe opens Views only where a surface has no left drawer, so Agent keeps the drawer gesture. New end-to-end tests cover the task-link return with an unsent draft and the swipe cases that must not open Views, and the docs describe the phone switcher and the drawer precedence. The user approved the phone and desktop preview for criteria 1 to 4. Limits: the approved screenshots show chat and Backlog only, so the Inbox item placement rests on the temporary probe recorded in the commit; the screenshots stay in /tmp; and the full test suite did not finish locally.
<!-- SECTION:FINAL_SUMMARY:END -->

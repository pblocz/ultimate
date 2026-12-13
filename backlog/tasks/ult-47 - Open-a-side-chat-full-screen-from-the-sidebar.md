---
id: ULT-47
title: Open a side chat full screen from the sidebar
status: Done
assignee: []
created_date: '2026-12-06T18:23:04Z'
updated_date: '2026-12-13T17:27:24Z'
labels:
  - ui
milestone: m-5
dependencies: []
priority: medium
type: feature
ordinal: 58000
complexity: 2
effort: 2
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task to open side chats full screen when you click on the side bar, but keep current minimize view on the main chat."

A click on a side chat in the sidebar opens that side chat full screen, and the main chat keeps the minimized view it has now.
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
## Triage 2026-12-09, checked at 77816178

Origin: #18269, "Create a task to open side chats full screen when you click on the side bar, but keep current minimize view on the main chat". Created in 7b0cf91f5. Siblings: ULT-44.

Record: type feature; no criteria and no plan; no open points in the task.

Estimate: complexity 2, effort 2, uncertainty 3; one branch.
- One owner folder, `extensions/side-chat`: `web.tsx` (the depth view and the sidebar row), `README.md` and `test/web/side-chat.test.ts`. The point for the user is the meaning of "full screen" beside a main chat that must stay visible and reduced.

Claims tested:
- "A click on a side chat in the sidebar opens that side chat full screen": holds. Evidence: `sed -n 232,244p extensions/side-chat/web.tsx` shows the desktop sheet at `top-3 right-5 bottom-3` with width `min(44rem, 60%)`, and the phone sheet at `inset-x-0 top-11 bottom-0`, which leaves a top strip. `grep -n -iE 'fullscreen|full-screen|maximize|expand' extensions/side-chat/web.tsx` prints nothing.
- "the main chat keeps the minimized view it has now": holds today. Evidence: `sed -n 200,285p extensions/side-chat/web.tsx` sets `scale(0.88)`, `opacity 0.62` and `saturate(0.7)` on main's layers while a side chat is in front.
- Title: claims more than the code shows: `useSideRows` in `extensions/side-chat/web.tsx` already calls `setFront(item.id)` on a row click, so only the full-screen size is missing.

Paths checked: `extensions/side-chat/web.tsx`, `extensions/side-chat/README.md`, `extensions/side-chat/test/web/side-chat.test.ts`, `extensions/sidebar/row.tsx`.

Context:
- Today: a click on a side chat row under @ultimate brings that chat in front as a sheet; main's transcript and composer slide left, scale to 0.88 and dim, and a second click parks the chat. `README.md` names the state `ext.side-chat.front`, kept across a reload.
- Decided: ULT-47 belongs to m-5, "Side chat improvements" (commit b0c20933e, "add the Side chat improvements milestone with ULT-47 and ULT-51").
- Related: ULT-52 (To refine), same `Stage` and `front` state in `extensions/side-chat/web.tsx`, different outcome: minimize on a click outside.
- Related: ULT-51 (To refine), same `web.tsx` sheet footer, different outcome: keep Discard.
- Milestone: m-5; it fits, because ULT-51, ULT-52 and ULT-58 in it are side chat work in the same owner folder.

Questions for the user:
- What stays visible when a side chat fills the screen, because a full-screen layer hides main's reduced view?
- Does the full-screen view also apply on a phone, because the phone sheet already spans the width and keeps a strip for main?

Not checked: the rendered layout. No test renders the sheet or the row, so the evidence is the code and the README.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed without implementation. ULT-95.2 replaces side chat with threads: a thread is an ordinary conversation shown in the right panel beside its source, so a "full screen" view of a side chat has no subject. What this task asked for now lives in the panel that ULT-95.2 builds.
<!-- SECTION:FINAL_SUMMARY:END -->

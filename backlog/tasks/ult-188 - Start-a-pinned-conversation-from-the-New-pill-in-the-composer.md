---
id: ULT-188
title: Start a pinned conversation from the New pill in the composer
status: To refine
assignee: []
created_date: '2026-12-22T01:48:37Z'
updated_date: '2026-12-22T02:31:12Z'
labels:
  - ui
  - sidebar
  - conversations
milestone: m-6
dependencies: []
type: feature
ordinal: 225000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "what about adding an option to branch or new that we can start a conversation as pinned. That would be similar to the flow for branches, but keeping them separate. In that case the equivalent of concluding it is unpinning"

"ordinary conversations do not have a conclude action, as far as I know, nor they are isolated, so there is no real need of concluding them."

"for the standing coordinators where + New is already there, to just add a tickbox you can tick a new pinned conversation, (maybe just the icon of a pin and a checkbox to save space), that way we have both behaviours without oversaturating the pills (there are already 4) in ultimate. The behaviour of the pinned tick would be consistent in all, create a pinned conversation, seeded with the message, or just empty if you click +"

"I would just leave it the default behavior for the persona that I think right now is no persona. This is to be fair an open point that we need to decide at some point, but for now it's fine. And just the family and the thinking that you can select, those should go to the new conversation." The tick goes back to off after a send.

Open: the keyboard shortcut for the tick.

Came from the refinement of ULT-144 (A branch with no clear goal asks the user for the goal before it concludes) in #349000 and the discussion in #350048. ULT-144 stays open until the user tests this workflow.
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
Refinement in progress, #350048. User decision: refine ULT-188 in #350048 without a separate refinement branch. Each design document that must change goes in the Files list, and the implementation branch writes it. The other refinement steps stay.

Refinement in progress, #350048. Settled decisions from #350048 before refinement (user): the toggle sits with the New pill wherever New shows (the current standing conversation and ordinary chats); with the toggle on, Send creates a pinned ordinary chat seeded with the draft, or an empty one; Unpin is the only end action, because an ordinary chat has no Conclude and no worktree; the new chat uses the default persona and takes the family and thinking level of the composer; the toggle goes back to off after each Send; the keyboard shortcut is open.

Related task (no order requirement): ULT-81, Move the ordinary chat list into an extension of its own, touches the same pin code in `extensions/sidebar`.

Refinement in progress, #350048. User decision: the pin toggle shows only while New is selected, to the left of the mode pills; in Normal, Thread and Branch the bar does not change. Approved look from the mock in `/home/node/refine/ULT-188/` (ult188-desktop.png, ult188-phone.png), to attach after approval: a checkbox with a pin icon; when on, it takes the selected-pill highlight (`text-brand ring-1 ring-brand/40`), the hint reads `starts a pinned conversation`, the placeholder reads `Write a first message, or press ↵ to start an empty pinned conversation…`, and the Send button shows the pin icon. Rejected: show the toggle whenever New is offered, because it takes space in every mode and has no effect outside New.

Refinement in progress, #350048. User decision: the keyboard path is `Alt+P` (`Option+P` on macOS), only in the composer and only while New is selected. It turns the toggle on and off, the handler reads the physical key so macOS does not type `π`, and the toggle's tooltip names the key. Rejected: a New-with-pin step in the `Tab` cycle (one more step in every cycle) and no shortcut.

Refinement in progress, #350048. User decision: while the pin toggle is on, the composer's family and thinking controls show and change the settings of the new pinned chat only, through the model target mechanism that Branch mode uses (`ModelTargetPoint` in `extensions/models`, `useBranchTarget` in `extensions/lineage/branchmode.tsx`). The controls start at the shown conversation's family and thinking level; the shown conversation (for example `@ultimate`) stays unchanged. Rejected: copy the shown conversation's settings with no model target, because a change in the controls would also change `@ultimate`.
<!-- SECTION:NOTES:END -->

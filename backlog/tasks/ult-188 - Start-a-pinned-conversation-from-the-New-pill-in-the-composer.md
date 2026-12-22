---
id: ULT-188
title: Start a pinned conversation from the New pill in the composer
status: Done
assignee: []
created_date: '2026-12-22T01:48:37Z'
updated_date: '2026-12-22T11:08:19Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The mode switch shows a mode's control to the left of the pills only while that mode is selected, and keeps the hint. Check: a fast composer test with a mode that has a control: the control renders with the mode selected and not with Normal selected, and the hint text renders in both; it fails before the change.
- [x] #2 The control's key works only in the composer that shows the control. Check: a fast composer test: `Alt+P` (`code: 'KeyP'`, `altKey`) on that composer's textarea calls the control's toggle and prevents the default; the same key on another input, or with the mode not selected, calls nothing.
- [x] #3 The New mode offers the pin toggle wherever it offers New, off by default, with a tooltip that names `Alt+P`. Check: a fast test: the New mode for a chat and for a current standing agent has the control with the toggle off and the tooltip text.
- [x] #4 With the toggle on, Send on a current standing agent creates an ordinary chat, pins it as the newest pin, submits the draft text and images to it, opens it, and never calls `clearConversation`. Check: a fast test with a mocked `api`: `createConversation` is called once, the pins end with the new id, `submit` gets the text and image references for the new id, the view switches to it, and `ClearConversationAction` is not called.
- [x] #5 With the toggle on, Send does not open the new chat when the user moved to another conversation while it was created. Check: a fast test that changes the shown conversation before `createConversation` resolves: the chat is created and pinned, and the view stays on the other conversation.
- [x] #6 With the toggle on, an empty Send creates, pins and opens an empty chat, and submits nothing. Check: a fast test: `createConversation`, the pin write and the switch happen; `submit` is not called.
- [x] #7 With the toggle on, Send on an ordinary chat takes the same path and leaves the source chat unchanged. Check: a fast test on a chat: `createConversation` with no `definition`, the pin, `submit` to the new id, the switch to it, and no `ClearConversationAction` or `configure` call for the source chat.
- [x] #8 The new chat gets the family or model and the thinking level that the controls show. Check: fast tests: with a family chosen, `createConversation` gets that `preset` and thinking level; from a source with a model and no family, it gets that `model`.
- [x] #9 While the toggle is on, the agent extension provides a model target that starts at the shown conversation's settings, and the composer's controls use it; a change does not configure the shown conversation. Check: a fast test that composes the New mode and the models provider: with the toggle off there is no target; with it on, the controls show the shown conversation's family and thinking level, and a thinking change calls no `api.configure`.
- [x] #10 With the toggle on, the hint reads `starts a pinned conversation`, the placeholder reads `Write a first message, or press ↵ to start an empty pinned conversation…`, and the empty-send label is `Start a pinned conversation` with the pin icon. With it off, they stay `starts a new conversation`, `Write a first message, or press ↵ to start empty…` and `Start a new conversation` with the plus icon. Check: a fast test on the returned mode in both states.
- [x] #11 The toggle goes back to off after a successful Send and when the user leaves New. Check: a fast test for each case: the toggle reads off afterwards.
- [x] #12 A failed create keeps the toggle on and the draft, and writes no pin; a failed submit after the create keeps the toggle on and the draft, and the created chat stays pinned. Check: a fast test for each failure point: the toggle state, the draft text and the pins afterwards.
- [x] #13 With the toggle off, New behaves as today. Check: the existing New tests pass unchanged before and after the change, and a new fast test that turns the toggle on and off again and then sends shows the `ClearConversationAction` call and no `createConversation` call.
- [x] #14 The look matches the approved mock at desktop width and at 390 px: the pin checkbox left of the pills while New is selected, the selected-pill highlight when on, no toggle in the other modes. Check: preview screenshots of the three states at both widths, recorded in the task notes.
- [x] #15 The documents describe the toggle and the contract field: `extensions/agent/README.md`, `extensions/sidebar/README.md`, `extensions/subagents/README.md` and `docs/extensions/renderers.md`. Check: read each file; each names the behaviour that this task adds.
- [x] #16 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A topic that starts with a question or a report, and can grow into a longer discussion, has no good place to start. A branch can conclude by itself after its report. An ordinary chat stays open, but it starts empty from the sidebar and drops into the recent list. To start a chat from the composer, the user has only **New**, and on `@ultimate` New moves the `@ultimate` address to a fresh conversation.

**Why:** "what about adding an option to branch or new that we can start a conversation as pinned. That would be similar to the flow for branches, but keeping them separate. In that case the equivalent of concluding it is unpinning." The user wants both behaviours "without oversaturating the pills (there are already 4)". Success: from any composer that shows New, the user starts a pinned chat, seeded with the draft or empty, and Unpin is its end.

### Outcome

While New is selected, a pin toggle next to the mode pills makes Send create a pinned ordinary chat with the draft as its first message (or empty), and the shown conversation stays as it is.

### Approach

- The composer mode contract (`ComposerMode`, `web/src/sdk/types.ts`) gains an optional control with an optional key. The mode switch shows the control to the left of the pills only while that mode is selected, and the hint stays. The composer editor handles the control's key in its own key handler, so the key works only in that composer. `aside` cannot do this: it replaces the hint and shows in every mode. A global command cannot do it either: `web/src/app/keyboard.ts` fires every `alt+` shortcut in any input and in dialogs.
- The New mode (`extensions/agent/newmode.tsx`) gives the control: a checkbox with a pin icon, key `alt+p`. The composer matches the physical key, so macOS does not type `π`.
- With the toggle on, the New mode changes its hint, placeholder and empty-send label and icon. Send creates an ordinary chat with `api.createConversation` (the chosen family as `preset`, or the model, and the thinking level; no persona), adds it as the newest pin, submits the draft text and images to it as New does today, and opens it unless the user moved away, as New does today. It never calls `clearConversation`, so `@ultimate` keeps its address and an ordinary chat stays unchanged.
- The pin goes through the sidebar's `usePins` hook, which `extensions/sidebar/ui.tsx` exports. The New mode hook calls it, and Send uses its setter.
- While the toggle is on, the agent extension provides `ModelTargetPoint` (`extensions/models/ui.tsx`), as `useBranchTarget` (`extensions/lineage/branchmode.tsx`) does for Branch. The family and thinking controls start at the shown conversation's family, or its model when it has no family, and its thinking level, and change only the new chat's.

Approved look (mock):

![Desktop mock](../assets/ULT-188/ult188-desktop.png)

![Phone mock, 390 px](../assets/ULT-188/ult188-phone.png)

### Scope

**Size:** one branch.

**Non-goals:**
- Do not add the toggle to Normal, Thread or Branch, or add a fifth pill.
- Do not change New with the toggle off. It still calls `clearConversation`.
- Do not add Conclude to a chat. Unpin stays the only end action.
- Do not choose a persona for the new chat. The persona is an open point for later (user).
- Do not reuse a chat that a failed submit left behind. As with New today, a retry after a failed submit creates another chat.
- Do not add `Alt+P` to the command palette or make it work outside the composer.
- Do not change ULT-144 (A branch with no clear goal asks the user for the goal before it concludes). It waits for the user to test this workflow.

**Files:**
- `web/src/sdk/types.ts`, `web/src/app/composer.tsx`: the optional mode control beside the pills and its key in the composer.
- `extensions/agent/`: the pin toggle, the pinned Send, the model target, and the README.
- `extensions/sidebar/ui.tsx`, `extensions/sidebar/README.md`: export `usePins`; document that a chat can start pinned from the composer.
- `docs/extensions/renderers.md`: the new `ComposerMode` field.
- `extensions/subagents/README.md`: the New pill paragraph names the pin toggle, which does not clear the standing agent.

**Related tasks:**
- ULT-81 Move the ordinary chat list into an extension of its own: it moves the same pin code. Either task can go first.

### Decisions

1. The end action: Unpin; a chat has no Conclude and no worktree. [user]
2. Where the toggle lives: next to New, as a pin checkbox, not a fifth pill. [user]
3. When it shows: only while New is selected, to the left of the pills. Rejected: whenever New is offered, because it takes space in every mode and has no effect outside New. [user]
4. Persona: the default persona (none) for now. [user]
5. Family and thinking: the composer controls change only the new chat, through Branch mode's model target. Rejected: copy the shown conversation's settings, because a change would also change `@ultimate`. [user]
6. After Send: the toggle goes back to off. [user]
7. Shortcut: `Alt+P` while New is selected, only in the composer. Rejected: a step in the `Tab` cycle, and no shortcut. [user]

### Choices I made

- The pinned Send takes the same path on `@ultimate` and on an ordinary chat. The user asked for the same behaviour everywhere, and the default persona applies on both.
- The toggle also goes back to off when the user leaves New, so a return to New starts from today's behaviour.
- A failed create keeps the toggle on, with the draft, and writes no pin, as a failed mode Send keeps its mode today. A failed submit after the create also keeps the toggle and the draft; the created chat stays pinned, as New today leaves its fresh conversation.
- The key is handled by the composer, not by a global command, because the user asked for "only in the composer" and the global handler fires `alt+` keys in every input.
- The model target says `the new pinned chat`, and its default choice returns to the shown conversation's family or model.
- The toggle state is not durable: it lives per conversation until Send, a mode change or a reload.
- The work spans the core composer, `agent`, `sidebar` and docs (three modules or more), but the parts serve one change and the contract field has no use alone, so it stays one task.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #350048. User decision: refine ULT-188 in #350048 without a separate refinement branch. Each design document that must change goes in the Files list, and the implementation branch writes it. The other refinement steps stay.

Refinement in progress, #350048. Settled decisions from #350048 before refinement (user): the toggle sits with the New pill wherever New shows (the current standing conversation and ordinary chats); with the toggle on, Send creates a pinned ordinary chat seeded with the draft, or an empty one; Unpin is the only end action, because an ordinary chat has no Conclude and no worktree; the new chat uses the default persona and takes the family and thinking level of the composer; the toggle goes back to off after each Send; the keyboard shortcut is open.

Related task (no order requirement): ULT-81, Move the ordinary chat list into an extension of its own, touches the same pin code in `extensions/sidebar`.

Refinement in progress, #350048. User decision: the pin toggle shows only while New is selected, to the left of the mode pills; in Normal, Thread and Branch the bar does not change. Approved look from the mock in `/home/node/refine/ULT-188/` (ult188-desktop.png, ult188-phone.png), to attach after approval: a checkbox with a pin icon; when on, it takes the selected-pill highlight (`text-brand ring-1 ring-brand/40`), the hint reads `starts a pinned conversation`, the placeholder reads `Write a first message, or press ↵ to start an empty pinned conversation…`, and the Send button shows the pin icon. Rejected: show the toggle whenever New is offered, because it takes space in every mode and has no effect outside New.

Refinement in progress, #350048. User decision: the keyboard path is `Alt+P` (`Option+P` on macOS), only in the composer and only while New is selected. It turns the toggle on and off, the handler reads the physical key so macOS does not type `π`, and the toggle's tooltip names the key. Rejected: a New-with-pin step in the `Tab` cycle (one more step in every cycle) and no shortcut.

Refinement in progress, #350048. User decision: while the pin toggle is on, the composer's family and thinking controls show and change the settings of the new pinned chat only, through the model target mechanism that Branch mode uses (`ModelTargetPoint` in `extensions/models`, `useBranchTarget` in `extensions/lineage/branchmode.tsx`). The controls start at the shown conversation's family and thinking level; the shown conversation (for example `@ultimate`) stays unchanged. Rejected: copy the shown conversation's settings with no model target, because a change in the controls would also change `@ultimate`.

Draft 1 (unapproved), #350048

### Problem

A topic that starts with a question or a report, and can grow into a longer discussion, has no good place to start. A branch can conclude by itself after its report. An ordinary chat stays open, but it starts empty from the sidebar and drops into the recent list. To start a chat from the composer, the user has only **New**, and on `@ultimate` New moves the `@ultimate` address to a fresh conversation.

**Why:** "what about adding an option to branch or new that we can start a conversation as pinned. That would be similar to the flow for branches, but keeping them separate. In that case the equivalent of concluding it is unpinning." The user wants both behaviours "without oversaturating the pills (there are already 4)". Success: from any composer that shows New, the user starts a pinned chat, seeded with the draft or empty, and Unpin is its end.

### Outcome

While New is selected, a pin toggle next to the mode pills makes Send create a pinned ordinary chat with the draft as its first message (or empty), and the shown conversation stays as it is.

### Approach

- The composer mode contract (`ComposerMode`, `web/src/sdk/types.ts`) gains an optional control with an optional key. The mode switch shows the control to the left of the pills only while that mode is selected, and the hint stays. The composer editor handles the control's key in its own key handler, so the key works only in that composer. `aside` cannot do this: it replaces the hint and shows in every mode. A global command cannot do it either: `web/src/app/keyboard.ts` fires every `alt+` shortcut in any input and in dialogs.
- The New mode (`extensions/agent/newmode.tsx`) gives the control: a checkbox with a pin icon, key `alt+p`. The composer matches the physical key, so macOS does not type `π`.
- With the toggle on, the New mode changes its hint, placeholder and empty-send label and icon. Send creates an ordinary chat with `api.createConversation` (the chosen family as `preset`, or the model, and the thinking level; no persona), adds it as the newest pin, submits the draft text and images to it as New does today, and opens it unless the user moved away, as New does today. It never calls `clearConversation`, so `@ultimate` keeps its address and an ordinary chat stays unchanged.
- The pin goes through the sidebar's `usePins` hook, which `extensions/sidebar/ui.tsx` exports. The New mode hook calls it, and Send uses its setter.
- While the toggle is on, the agent extension provides `ModelTargetPoint` (`extensions/models/ui.tsx`), as `useBranchTarget` (`extensions/lineage/branchmode.tsx`) does for Branch. The family and thinking controls start at the shown conversation's family, or its model when it has no family, and its thinking level, and change only the new chat's.

Approved look (mock, attach after approval): `ult188-desktop.png`, `ult188-phone.png`.

### Scope

**Size:** one branch.

**Non-goals:**
- Do not add the toggle to Normal, Thread or Branch, or add a fifth pill.
- Do not change New with the toggle off. It still calls `clearConversation`.
- Do not add Conclude to a chat. Unpin stays the only end action.
- Do not choose a persona for the new chat. The persona is an open point for later (user).
- Do not reuse a chat that a failed submit left behind. As with New today, a retry after a failed submit creates another chat.
- Do not add `Alt+P` to the command palette or make it work outside the composer.
- Do not change ULT-144 (A branch with no clear goal asks the user for the goal before it concludes). It waits for the user to test this workflow.

**Files:**
- `web/src/sdk/types.ts`, `web/src/app/composer.tsx`: the optional mode control beside the pills and its key in the composer.
- `extensions/agent/`: the pin toggle, the pinned Send, the model target, and the README.
- `extensions/sidebar/ui.tsx`, `extensions/sidebar/README.md`: export `usePins`; document that a chat can start pinned from the composer.
- `docs/extensions/renderers.md`: the new `ComposerMode` field.
- `extensions/subagents/README.md`: the New pill paragraph names the pin toggle, which does not clear the standing agent.

**Related tasks:**
- ULT-81 Move the ordinary chat list into an extension of its own: it moves the same pin code. Either task can go first.

### Decisions

1. The end action: Unpin; a chat has no Conclude and no worktree. [user]
2. Where the toggle lives: next to New, as a pin checkbox, not a fifth pill. [user]
3. When it shows: only while New is selected, to the left of the pills. Rejected: whenever New is offered, because it takes space in every mode and has no effect outside New. [user]
4. Persona: the default persona (none) for now. [user]
5. Family and thinking: the composer controls change only the new chat, through Branch mode's model target. Rejected: copy the shown conversation's settings, because a change would also change `@ultimate`. [user]
6. After Send: the toggle goes back to off. [user]
7. Shortcut: `Alt+P` while New is selected, only in the composer. Rejected: a step in the `Tab` cycle, and no shortcut. [user]

### Choices I made

- The pinned Send takes the same path on `@ultimate` and on an ordinary chat. The user asked for the same behaviour everywhere, and the default persona applies on both.
- The toggle also goes back to off when the user leaves New, so a return to New starts from today's behaviour.
- A failed create keeps the toggle on, with the draft, and writes no pin, as a failed mode Send keeps its mode today. A failed submit after the create also keeps the toggle and the draft; the created chat stays pinned, as New today leaves its fresh conversation.
- The key is handled by the composer, not by a global command, because the user asked for "only in the composer" and the global handler fires `alt+` keys in every input.
- The model target says `the new pinned chat`, and its default choice returns to the shown conversation's family or model.
- The toggle state is not durable: it lives per conversation until Send, a mode change or a reload.
- The work spans the core composer, `agent`, `sidebar` and docs (three modules or more), but the parts serve one change and the contract field has no use alone, so it stays one task.

### Acceptance criteria

1. The mode switch shows a mode's control to the left of the pills only while that mode is selected, and keeps the hint. Check: a fast composer test with a mode that has a control: the control renders with the mode selected and not with Normal selected, and the hint text renders in both; it fails before the change.
2. The control's key works only in the composer that shows the control. Check: a fast composer test: `Alt+P` (`code: 'KeyP'`, `altKey`) on that composer's textarea calls the control's toggle and prevents the default; the same key on another input, or with the mode not selected, calls nothing.
3. The New mode offers the pin toggle wherever it offers New, off by default, with a tooltip that names `Alt+P`. Check: a fast test: the New mode for a chat and for a current standing agent has the control with the toggle off and the tooltip text.
4. With the toggle on, Send on a current standing agent creates an ordinary chat, pins it as the newest pin, submits the draft text and images to it, opens it, and never calls `clearConversation`. Check: a fast test with a mocked `api`: `createConversation` is called once, the pins end with the new id, `submit` gets the text and image references for the new id, the view switches to it, and `ClearConversationAction` is not called.
5. With the toggle on, Send does not open the new chat when the user moved to another conversation while it was created. Check: a fast test that changes the shown conversation before `createConversation` resolves: the chat is created and pinned, and the view stays on the other conversation.
6. With the toggle on, an empty Send creates, pins and opens an empty chat, and submits nothing. Check: a fast test: `createConversation`, the pin write and the switch happen; `submit` is not called.
7. With the toggle on, Send on an ordinary chat takes the same path and leaves the source chat unchanged. Check: a fast test on a chat: `createConversation` with no `definition`, the pin, `submit` to the new id, the switch to it, and no `ClearConversationAction` or `configure` call for the source chat.
8. The new chat gets the family or model and the thinking level that the controls show. Check: fast tests: with a family chosen, `createConversation` gets that `preset` and thinking level; from a source with a model and no family, it gets that `model`.
9. While the toggle is on, the agent extension provides a model target that starts at the shown conversation's settings, and the composer's controls use it; a change does not configure the shown conversation. Check: a fast test that composes the New mode and the models provider: with the toggle off there is no target; with it on, the controls show the shown conversation's family and thinking level, and a thinking change calls no `api.configure`.
10. With the toggle on, the hint reads `starts a pinned conversation`, the placeholder reads `Write a first message, or press ↵ to start an empty pinned conversation…`, and the empty-send label is `Start a pinned conversation` with the pin icon. With it off, they stay `starts a new conversation`, `Write a first message, or press ↵ to start empty…` and `Start a new conversation` with the plus icon. Check: a fast test on the returned mode in both states.
11. The toggle goes back to off after a successful Send and when the user leaves New. Check: a fast test for each case: the toggle reads off afterwards.
12. A failed create keeps the toggle on and the draft, and writes no pin; a failed submit after the create keeps the toggle on and the draft, and the created chat stays pinned. Check: a fast test for each failure point: the toggle state, the draft text and the pins afterwards.
13. With the toggle off, New behaves as today. Check: the existing New tests pass unchanged before and after the change, and a new fast test that turns the toggle on and off again and then sends shows the `ClearConversationAction` call and no `createConversation` call.
14. The look matches the approved mock at desktop width and at 390 px: the pin checkbox left of the pills while New is selected, the selected-pill highlight when on, no toggle in the other modes. Check: preview screenshots of the three states at both widths, recorded in the task notes.
15. The documents describe the toggle and the contract field: `extensions/agent/README.md`, `extensions/sidebar/README.md`, `extensions/subagents/README.md` and `docs/extensions/renderers.md`. Check: read each file; each names the behaviour that this task adds.
16. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

The `refinement-review` subagent read the draft against the code. Results:

- Criteria 3 and 4 (old numbers) did not cover a move away during the create, or the open of an empty chat. **Fixed:** criteria 5 and 6.
- Criterion 5 (old) did not prove the submit, the open or an unchanged source. **Fixed:** criterion 7.
- Criteria 6 and 7 (old) used mocks only and did not cover family resolution. **Fixed:** criteria 8 and 9 compose the models provider and test a family and a model-only source.
- Criterion 8 (old) named no values. **Fixed:** criterion 10 names the on and off values and icons.
- Criterion 9 (old) did not say what to assert or cover a failed submit. **Fixed:** criteria 11 and 12.
- Criterion 10 (old) inspected a command only and missed the tooltip. **Fixed:** the key moved into the composer (criterion 2), and criterion 3 checks the tooltip.
- Criterion 11 (old) did not exercise the toggle in its off state. **Fixed:** criterion 13.
- Gap: a failed submit after the create, and a retry that creates a second chat. **No change:** New today leaves its fresh conversation in the same case (`extensions/agent/newmode.tsx`, clear then submit). Rule: copy the existing behaviour. Recorded as a non-goal and in criterion 12.
- Gap: `web/src/app/keyboard.ts` fires `alt+` shortcuts in any input and in dialogs. **Fixed (draft fix):** the composer handles the control's key in its own key handler, inside `web/src/app/composer.tsx`, which the Files list already holds. This keeps the user's decision "only in the composer". Criterion 2.
- Gap: family resolution in `createConversation`. **Fixed:** the approach uses `preset` for a family and `model` otherwise; criterion 8.
- Gap: how Send writes the pin. **Answered:** `usePins` is a hook; export it from `extensions/sidebar/ui.tsx`, call it in the mode hook, use its setter in Send. `extensions/sidebar/state.tsx` left the Files list.
- Too much: test file names, the module store and the pin-before-submit order. **Fixed:** removed.

Documentation check: the lasting facts are the `ComposerMode` control field, the pin toggle on New, and a chat that starts pinned. Each document is in the Files list with criterion 15. No design principle changes, so `docs/architecture/` needs no change.

Approved by the user on 2026-12-22 in #350048, draft "Draft 1 (unapproved), #350048", with the option "Approve, without the ULT-144 dependency". ULT-144 keeps no dependency on ULT-188.

Rejected: show the pin toggle whenever New is offered: it takes space in every mode and has no effect outside New.
Rejected: a fifth pill for a pinned chat: the user does not want more than the four pills.
Rejected: a New-with-pin step in the Tab cycle, and no shortcut: the user chose Alt+P while New is selected.
Rejected: copy the shown conversation's family and thinking with no model target: a change would also change @ultimate.
Rejected: Alt+P as a global command: web/src/app/keyboard.ts fires alt+ shortcuts in every input and dialog, and the user asked for the composer only.

Refinement review outcome (refinement-review subagent, Draft 1): 7 evidence gaps fixed (criteria 2, 3, 5 to 13); failed-submit retry: no change, copies New today (non-goal, criterion 12); keyboard scope: fixed by a composer key handler (criterion 2); family resolution: fixed (preset or model, criterion 8); pin writer: answered (export usePins from extensions/sidebar/ui.tsx); excess detail removed. Documentation: the four documents are in the Files list with criterion 15. The full report is in the draft note.

Implementation evidence, commit 04e23cb59.

Drift:
- Added `extensions/models/ui.tsx` re-export of `FamilyDoc` so `extensions/agent` reaches the models contract through `ui.tsx` (core lint `ultimate/api-only-imports`). No behavior change.
- Updated `web/src/app/composer-modes.ts` refresh key to include `hint`, `emptySend.label`, `emptySend.icon` presence and `control.key` so the composer editor's view updates when a mode control or its wording changes. Not named in the Files list; required for the approved control field.
- Pinned Send's model choices reset when the pin toggle turns off and after a successful Send, and `useNewTarget` supplies `defaultLabel: 'This conversation’s model'`. The approved plan required the default choice to return to the shown conversation's family or model.
- `ComposerModeControl` is `{ content: ReactNode; key?: { code; altKey?; ctrlKey?; metaKey?; shiftKey?; toggle } }`.

Checks run on the final tree before commit:
- `pnpm exec vp check --no-fmt` on the 10 changed TS/TSX files: pass.
- `pnpm exec vp check web/src/sdk/types.ts web/src/app/composer.tsx web/src/app/composer-modes.ts`: formats and passes.
- `node scripts/deps.ts`: 55 extensions, 110 edges, no cycles.
- `pnpm test extensions/agent/ extensions/sidebar/ extensions/models/ test/web/composer.test.ts test/web/composer-modes.test.ts test/web/composer-send.test.ts -- --run`: 18 files, 103 tests pass.
- Pre-change failing runs: `pnpm test test/web/composer.test.ts -- --run` failed 2 new tests ("expected ... to contain 'data-test-control'", "expected vi.fn() to be called 1 times, but got 0 times"); `pnpm test extensions/agent/test/web/newmode.test.ts -- --run` failed 11 new tests (no control/target) before the implementation.

Mutation run:
`pnpm test:mutation:ranges fefe1da48477081c1aca886048dfc5e59da0cb3a` (working tree) then `pnpm test:mutation --force --mutate <changed ranges> --testFiles test/web/composer.test.ts,extensions/agent/test/web/newmode.test.ts,test/web/composer-modes.test.ts`: 191 killed, 0 survived, 0 no coverage, 0 timeout. Ignored static mutants on `extensions/models/ui.tsx:18` and `extensions/sidebar/ui.tsx:4` per `ignoreStatic: true`; `usePins` is exercised through the real `sidebar/ui.tsx` export in `extensions/agent/test/web/newmode.test.ts`.

Acceptance criteria evidence:
1. `test/web/composer.test.ts` → "shows a chosen mode’s control left of the pills and keeps the hint in every mode": selected control + hint; Normal hides control and keeps hint; labels/classes asserted. Failed before the change.
2. `test/web/composer.test.ts` → "handles the control’s key in the composer editor only while its mode is chosen": Alt+P (code KeyP, altKey) calls toggle and preventDefault; Shift+Alt+P does not; file input has no handler; Normal calls nothing. Failed before the change.
3. `extensions/agent/test/web/newmode.test.ts` → "offers the pin toggle off by default wherever New is offered, with a tooltip that names Alt+P": chat and standing agent control aria-checked false, title includes Alt+P, key KeyP altKey.
4. newmode test "creates, pins, sends to and opens a pinned ordinary chat as the newest pin on a standing agent, never clearing it": createConversation once without definition, ClearConversationAction not called, pins [99], submit text + image ref to 99, switch to 99.
5. newmode test "does not open the pinned chat when the user moved away while it was created": create + pin + submit; switchConversation not called.
6. newmode test "creates, pins and opens an empty pinned chat and submits nothing on an empty Send".
7. newmode test "takes the pinned path on an ordinary chat and leaves the source chat unchanged": create {model, thinkingLevel}, no definition, pin, submit, switch, no clear action, no configure.
8. newmode test "starts the new chat on the chosen family and thinking level, or on the source model without a family": preset fast + thinking low; model-only source gets model + thinking medium.
9. newmode tests "provides a model target for the new pinned chat while the toggle is on, and a change configures nothing", "starts the target at the shown conversation when no family is recorded, and at the chosen family when families load later", "falls back to the shown model and thinking for a chosen family without a model or thinking": target off → undefined; on shows family/ref/thinking; useCurrentModel reads the override; chooseThinking/chooseFamily call no api.configure.
10. newmode test "changes the hint, placeholder and empty-send label and icon with the pin toggle": exact on/off hint, placeholder, labels and Plus/Pin icons plus on/off control classes.
11. newmode test "turns the pin toggle off after a successful Send and when the user leaves New".
12. newmode test "keeps the pin toggle on and writes no pin when the create fails, and keeps it on with the chat pinned when the submit fails"; composer integration tests "keeps the pin toggle and the draft and writes no pin when creating the pinned chat fails" and "keeps the pin toggle and the draft and the pin when the pinned chat’s submit fails" (editor draft text, aria-checked/pinned hint, uiState pins).
13. Existing New tests pass unchanged; newmode test "clears the conversation when the pin toggle is turned on and off again before Send" shows ClearConversationAction and no createConversation.
14. Preview screenshots at 1280x720 and 390x844, dark theme, from the running worktree preview (instance preview server on :4799, @ultimate conversation #49):
   - Desktop New selected pin off: [ult188-preview-desktop-new-off.png](../assets/ULT-188/ult188-preview-desktop-new-off.png)
   - Desktop New selected pin on: [ult188-preview-desktop-new-on.png](../assets/ULT-188/ult188-preview-desktop-new-on.png)
   - Desktop Normal selected: [ult188-preview-desktop-normal.png](../assets/ULT-188/ult188-preview-desktop-normal.png)
   - Phone 390 New selected pin off: [ult188-preview-phone-new-off.png](../assets/ULT-188/ult188-preview-phone-new-off.png)
   - Phone 390 New selected pin on: [ult188-preview-phone-new-on.png](../assets/ULT-188/ult188-preview-phone-new-on.png)
   - Phone 390 Normal selected: [ult188-preview-phone-normal.png](../assets/ULT-188/ult188-preview-phone-normal.png)
   Observed against the approved mock: pin checkbox left of pills only in New, brand ring/highlight when on, no toggle in Normal; console had 0 errors/warnings.
15. Documents updated: `extensions/agent/README.md`, `extensions/sidebar/README.md`, `extensions/subagents/README.md`, `docs/extensions/renderers.md`.
16. Code review pending.

Before-change and base-revision evidence recorded for review:
- Composer tests (updated test file run against base fefe1da48477081c1aca886048dfc5e59da0cb3a before the composer change): 24 existing tests passed, 2 new tests failed: "shows a chosen mode’s control left of the pills and keeps the hint in every mode" (expected html to contain data-test-control; missing) and "handles the control’s key in the composer editor only while its mode is chosen" (expected toggle once, got 0).
- New mode tests (updated newmode.test.ts run against base extensions/agent/newmode.tsx before the New mode change): 7 existing New tests passed unchanged, 11 new tests failed (no control and no target on the mode; 11 failed | 7 passed).
- After the change: pnpm test extensions/agent/ extensions/sidebar/ extensions/models/ test/web/composer.test.ts test/web/composer-modes.test.ts test/web/composer-send.test.ts -- --run passed (18 files, 103 tests), and after the review fix pnpm test test/web/composer.test.ts extensions/models/test/web/ui.test.ts extensions/agent/test/web/newmode.test.ts -- --run passed (52 tests).
- Regression test for the review fix ("calls the latest control toggle when the mode provider replaces it") was run against the unfixed handler: failed with expected second toggle once, got 0; passes with the fix.
- Static mutant on extensions/models/ui.tsx:18 is covered by extensions/models/test/web/ui.test.ts "re-exports FamilyDoc, LoginChanged and SetDefaultAction from the models refs" (added in c027c56c3). Static mutant on extensions/sidebar/ui.tsx:4 (usePins re-export) is covered through the real export by extensions/agent/test/web/newmode.test.ts.

Review, #351237, range fefe1da48477081c1aca886048dfc5e59da0cb3a..04e23cb596939b79826a5687b9d462664121bb63: NEEDS CHANGES
- [P2] The composer can call an outdated control callback, web/src/app/composer.tsx:627: fixed in c027c56c3 (key handler reads composerModes.mode(id) latest; regression test added).
- [P2] Failure tests do not prove the draft stays, extensions/agent/test/web/newmode.test.ts:727: no code change: the composer integration tests test/web/composer.test.ts "keeps the pin toggle and the draft and writes no pin when creating the pinned chat fails" and "keeps the pin toggle and the draft and the pin when the pinned chat’s submit fails" exercise the real New mode through ComposerEditor and assert the draft text (editorValue 'Keep me'), the toggle state (pinned hint and aria-checked true) and the pins after both failures; the newmode.test tests cover the mode-level pins and toggle state.
- [P2] Preview evidence missing from task notes, backlog/tasks/ult-188: no change: the six preview screenshot links are in the implementation notes above (assets ult188-preview-*.png); the reviewer read the worktree's stale copy of the ledger.
- [P2] Per-criterion before/after evidence: recorded above (base runs 24+2 and 7+11; post-change passing runs and new regression failing run).
- [P2] Mutation record omitted a test for the omitted FamilyDoc static mutant, extensions/models/ui.tsx:18: fixed in c027c56c3 with extensions/models/test/web/ui.test.ts.
- Files outside the task Files list: web/src/app/composer-modes.ts and extensions/models/ui.tsx are recorded as drift in the implementation notes above; the reviewer read the worktree's stale ledger copy.
Decisions: none

Review follow-up, #351237, range c027c56c37611f351f50fed8a10d5f62c3977d2d..1e7e930e8e8da4eb0222e5f4f548b20f607b9fec:
- [P2] The before-change evidence remains incomplete, extensions/agent/test/web/newmode.test.ts:194-198: fixed in 1e7e930e8. The test toggle helper no longer asserts the control's presence, and broken target lookups tolerate a missing provider, so the tests reach their behavior assertions on base. Split the family/model, Send/leave reset and create/submit failure cases one behavior per test.
  Base run (updated newmode.test.ts against base fefe1da48 in a temporary worktree, then removed): 7 existing New tests pass unchanged; 17 new tests fail at behavior assertions:
  - pin off default control: expected '<div></div>' to contain 'aria-checked="false"'
  - pin listener notify: listener expected 1 call, got 0
  - standing create/pin/submit/open: state.create expected 1 call, got 0
  - moved away: state.create expected 1 call, got 0
  - empty pinned send: state.create expected 1 call, got 0
  - ordinary chat pinned path: state.create expected 1 call, got 0
  - chosen family: target expected to match {family:'fast', ...}, got undefined
  - source model: create request expected {model, thinkingLevel}, got undefined
  - target while on: target expected to match {label:'the new pinned chat', ...}, got undefined
  - target base/later family: expected to match {family:null, ref, thinking:'high'}, got undefined
  - bare-family fallback: expected to match {family:'bare', ...}, got undefined
  - hint/placeholder/empty-send pin wording: expected 'starts a new conversation' to be 'starts a pinned conversation'
  - toggle off after Send: same pinned-hint assertion failed
  - toggle off on leaving New: same pinned-hint assertion failed
  - failed create: expected send promise to reject, it resolved undefined
  - failed submit: pins expected [99], got []
  - toggle on/off then Send: pinned-hint assertion failed before the Clear path.
  After 1e7e930e8: pnpm test extensions/agent/test/web/newmode.test.ts -- --run passes (24 tests). Final mutation run on changed ranges with --force and testFiles test/web/composer.test.ts,extensions/agent/test/web/newmode.test.ts,test/web/composer-modes.test.ts,extensions/models/test/web/ui.test.ts: 192 killed, 0 survived, 0 no coverage, 0 timeout.
- Earlier findings: all remain fixed/resolved as recorded above.
Decisions: none

Review follow-up, #351237, range 1e7e930e8e8da4eb0222e5f4f548b20f607b9fec..78fcfb7a2c67f63a2dd41156d0e70c382389e62c:
- [P2] Chosen-family create test stopped at the target assertion before the create request; both reset tests stopped at the pinned-hint assertion before Send or leaving New: fixed in 78fcfb7a2 (test-only, extensions/agent/test/web/newmode.test.ts).
  - Split "shows the chosen family and its thinking level on the model target" from "starts the new chat on the chosen family and thinking level"; the create test now runs Send and fails on base at the create request assertion: expected undefined to deeply equal {preset:'fast', thinkingLevel:'low'}. The separate target test fails on base at expected undefined to match object {family:'fast', ref: ..., thinking:'low'}.
  - Combined the before/after hint expectations in "turns the pin toggle off after a successful Send" and "turns the pin toggle off when the user leaves New" after the send/mode change: on base both fail with expected ['starts a new conversation','starts a new conversation'] to deeply equal ['starts a pinned conversation','starts a new conversation'].
  Base run (updated newmode.test.ts against base fefe1da48 in a temporary worktree, removed after): 7 existing New tests pass unchanged; 18 new tests fail at behavior assertions (the 18: pin control aria-checked missing, pin listener not notified, standing create 0, moved away create 0, empty send create 0, ordinary chat create 0, chosen-family create request undefined, chosen-family target undefined, source-model create request undefined, target while on undefined, target base/later undefined, bare-family fallback undefined, pinned wording hint mismatch, reset after Send [new,new], reset after leaving New [new,new], failed create did not reject, failed submit pins [], toggle on/off then Send pinned hint mismatch).
  After 78fcfb7a2: pnpm test extensions/agent/test/web/newmode.test.ts -- --run passes (25 tests). Final mutation run (changed ranges, --force, testFiles test/web/composer.test.ts,extensions/agent/test/web/newmode.test.ts,test/web/composer-modes.test.ts,extensions/models/test/web/ui.test.ts): 192 killed, 0 survived, 0 no coverage, 0 timeout.
- Earlier findings remain fixed/resolved.
Decisions: none

Review follow-up, #351237, range 1e7e930e8e8da4eb0222e5f4f548b20f607b9fec..78fcfb7a2c67f63a2dd41156d0e70c382389e62c: APPROVED.
- Earlier evidence finding fixed: the base run reaches the create-request and reset assertions; recorded base failures: 7 existing New tests pass, 18 new tests fail at behavior assertions. Post-change newmode.test.ts passes 25 tests; final mutation run 192 killed, 0 survived.
- Whole covered range fefe1da48477081c1aca886048dfc5e59da0cb3a..78fcfb7a2c67f63a2dd41156d0e70c382389e62c is APPROVED by #351237. Blocking findings: none; non-blocking: none; unrecorded scope changes: none.
Acceptance criteria 1-16: all verified in the evidence and preview notes above; criterion 16 review approved.

Scope decision, #350497 (user message 3392): The landing gate blocked web/src/app/composer-modes.ts and extensions/models/ui.tsx as outside the Files list. The user approved both files for the ULT-188 scope.
- User decision: Approve both files (recommended). Both are added to the task's Files list/scope: web/src/app/composer-modes.ts (refresh key tracks hint, emptySend label/icon and control key so the editor view updates) and extensions/models/ui.tsx (re-exports FamilyDoc for the import boundary so the agent extension reads the shown conversation's recorded family).

Review follow-up, #351237, range 78fcfb7a2c67f63a2dd41156d0e70c382389e62c..502307098f1f3ab6ae3ec7adf693b48f55cc4cc6: APPROVED.
- Formatting-only commit after the landing check failed on formatting; earlier findings remain resolved. Whole covered range fefe1da48477081c1aca886048dfc5e59da0cb3a..502307098f1f3ab6ae3ec7adf693b48f55cc4cc6 APPROVED by #351237; blocking findings: none; non-blocking: none; unrecorded scope changes: none.
- pnpm check passes; pnpm test on newmode, composer, composer-modes and models ui tests passes (61 tests); mutation changed ranges --force: 192 killed, 0 survived.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-22T10:49:07Z

---

Landing audit #351651 checked 78fcfb7: blocked.
- Criterion 1: met. Commit 04e23cb59 records that 'shows a chosen mode’s control left of the pills and keeps the hint in every mode' in test/web/composer.test.ts failed on base and passes after the change.
- Criterion 2: met. Commit 04e23cb59 records the base failure and passing run of 'handles the control’s key in the composer editor only while its mode is chosen'; c027c56c3 adds the test for a replaced toggle.
- Criterion 3: met. extensions/agent/test/web/newmode.test.ts 'offers the pin toggle off by default wherever New is offered, with a tooltip that names Alt+P' fails on base and passes after 04e23cb59.
- Criterion 4: met. newmode test 'creates, pins, sends to and opens a pinned ordinary chat as the newest pin on a standing agent, never clearing it' covers createConversation, pins, submit, switch and no ClearConversationAction; the review note records its base failure at create.
- Criterion 5: met. newmode test 'does not open the pinned chat when the user moved away while it was created' covers the create, the pin and that no switch happens.
- Criterion 6: met. newmode test 'creates, pins and opens an empty pinned chat and submits nothing on an empty Send' covers the create, the pin, the switch and no submit call.
- Criterion 7: met. newmode test 'takes the pinned path on an ordinary chat and leaves the source chat unchanged' checks createConversation without definition, the pin, submit, switch, no clear call and no configure call.
- Criterion 8: met. Tests 'starts the new chat on the chosen family and thinking level' and 'starts the new chat on the source model and thinking level when no family is named' check the preset with thinking, and the model with thinking; 78fcfb7a2 records their base failures.
- Criterion 9: met. Tests 'provides a model target for the new pinned chat while the toggle is on, and a change configures nothing', 'starts the target at the shown conversation when no family is recorded, and at the chosen family when families load later' and 'falls back to the shown model and thinking for a chosen family without a model or thinking' cover the target and no api.configure call.
- Criterion 10: met. newmode test 'changes the hint, placeholder and empty-send label and icon with the pin toggle' checks the exact on and off hint, placeholder, labels and icons.
- Criterion 11: met. Tests 'turns the pin toggle off after a successful Send' and 'turns the pin toggle off when the user leaves New' cover both resets; 78fcfb7a2 records their base failures.
- Criterion 12: met. The newmode failure tests and test/web/composer.test.ts integration tests 'keeps the pin toggle and the draft and writes no pin when creating the pinned chat fails' and 'keeps the pin toggle and the draft and the pin when the pinned chat’s submit fails' check the toggle, the draft and the pins.
- Criterion 13: met. The review note records that 7 existing New tests pass unchanged on base and after the change; newmode test 'clears the conversation when the pin toggle is turned on and off again before Send' checks ClearConversationAction and no createConversation.
- Criterion 14: met. The task notes link six preview screenshots of the three states at 1280x720 and 390x844, and the files exist under backlog/assets/ULT-188/.
- Criterion 15: met. The diff of extensions/agent/README.md, extensions/sidebar/README.md, extensions/subagents/README.md and docs/extensions/renderers.md describes the pin toggle, the pinned Send and the ComposerMode control field.
- Criterion 16: met. Review follow-up #351237, range 1e7e930e8..78fcfb7a2, gives APPROVED and covers the tip; every P0 to P2 finding has a result.
- web/src/app/composer-modes.ts: extra file. The Files list names web/src/app/composer.tsx, not this file. The drift note records the change, but the task notes hold no decision of the user that approves it.
- extensions/models/ui.tsx: extra file. The Files list does not cover extensions/models/. The drift note records the FamilyDoc re-export, but the task notes hold no decision of the user that approves it.

---

author: landing-audit
created: 2026-12-22T11:03:06Z

---

Landing audit #351651 checked 5023070: passed.
- Criterion 1: met. Commit 04e23cb59 records that 'shows a chosen mode’s control left of the pills and keeps the hint in every mode' in test/web/composer.test.ts failed on base and passes after the change. Commit 502307098 reformats the test only.
- Criterion 2: met. Commit 04e23cb59 records the base failure and passing run of 'handles the control’s key in the composer editor only while its mode is chosen'; c027c56c3 adds the test for a replaced toggle.
- Criterion 3: met. extensions/agent/test/web/newmode.test.ts 'offers the pin toggle off by default wherever New is offered, with a tooltip that names Alt+P' fails on base and passes after 04e23cb59. Commit 502307098 reformats the test only.
- Criterion 4: met. newmode test 'creates, pins, sends to and opens a pinned ordinary chat as the newest pin on a standing agent, never clearing it' covers createConversation, pins, submit, switch and no ClearConversationAction; the review note records its base failure at create.
- Criterion 5: met. newmode test 'does not open the pinned chat when the user moved away while it was created' covers the create, the pin and that no switch happens.
- Criterion 6: met. newmode test 'creates, pins and opens an empty pinned chat and submits nothing on an empty Send' covers the create, the pin, the switch and no submit call.
- Criterion 7: met. newmode test 'takes the pinned path on an ordinary chat and leaves the source chat unchanged' checks createConversation without definition, the pin, submit, switch, no clear call and no configure call.
- Criterion 8: met. Tests 'starts the new chat on the chosen family and thinking level' and 'starts the new chat on the source model and thinking level when no family is named' check the preset with thinking, and the model with thinking; 78fcfb7a2 records their base failures.
- Criterion 9: met. Tests 'provides a model target for the new pinned chat while the toggle is on, and a change configures nothing', 'starts the target at the shown conversation when no family is recorded, and at the chosen family when families load later' and 'falls back to the shown model and thinking for a chosen family without a model or thinking' cover the target and no api.configure call.
- Criterion 10: met. newmode test 'changes the hint, placeholder and empty-send label and icon with the pin toggle' checks the exact on and off hint, placeholder, labels and icons.
- Criterion 11: met. Tests 'turns the pin toggle off after a successful Send' and 'turns the pin toggle off when the user leaves New' cover both resets; 78fcfb7a2 records their base failures.
- Criterion 12: met. The newmode failure tests and test/web/composer.test.ts integration tests 'keeps the pin toggle and the draft and writes no pin when creating the pinned chat fails' and 'keeps the pin toggle and the draft and the pin when the pinned chat’s submit fails' check the toggle, the draft and the pins.
- Criterion 13: met. The review note records that 7 existing New tests pass unchanged on base and after the change; newmode test 'clears the conversation when the pin toggle is turned on and off again before Send' checks ClearConversationAction and no createConversation.
- Criterion 14: met. The task notes link six preview screenshots of the three states at 1280x720 and 390x844, and the files exist under backlog/assets/ULT-188/.
- Criterion 15: met. The diff of extensions/agent/README.md, extensions/sidebar/README.md, extensions/subagents/README.md and docs/extensions/renderers.md describes the pin toggle, the pinned Send and the ComposerMode control field.
- Criterion 16: met. Review follow-up #351237, range 78fcfb7a2..502307098, gives APPROVED and covers the tip; every P0 to P2 finding has a result.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 4b06bf253785e013778faff61d2b4e84d70683b8 on ulti-agent-main (#24069), 6 commits.

The New mode gains a pin checkbox left of the mode pills, toggled by Alt+P in the composer. With it on, Send creates, pins, seeds and opens an ordinary pinned chat, and the model target starts at the shown conversation's settings. All 16 criteria have evidence in the commit messages, the task notes and the preview screenshots. The final commit 502307098 is formatting only, and review #351237 approved the range up to the tip. The user approved `web/src/app/composer-modes.ts` and `extensions/models/ui.tsx` as a scope addition in the task notes.
<!-- SECTION:FINAL_SUMMARY:END -->

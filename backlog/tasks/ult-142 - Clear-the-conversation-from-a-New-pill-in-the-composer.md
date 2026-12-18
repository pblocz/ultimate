---
id: ULT-142
title: Clear the conversation from a New pill in the composer
status: Done
assignee: []
created_date: '2026-12-16T21:08:52Z'
updated_date: '2026-12-17T01:26:07Z'
labels:
  - ui
  - conversations
milestone: m-6
dependencies: []
type: feature
ordinal: 175000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I want to add a new pill to the list of pills that we have or maybe another system. So basically right now on a standing agent we can clear the conversation, but it's a bit cumbersome because you need to do the Ctrl-K clear conversation. Would be nicer to just have a button on the UI. I was thinking to have maybe a button somewhere or even one of the pills that is Normal, Thread and Branch, and then when you click New to put a message and it automatically clears the conversation and then starts with a new message."

Today the Clear conversation action is in the Ctrl-K command palette (`agent.clear`). The mode switch above the composer offers the pills Normal, Thread and Branch.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The New pill is offered wherever Clear conversation applies: on an ordinary chat and on the current conversation of a standing agent, after Normal and before Thread and Branch. It is absent on a branch, a thread, conversation 1 and an old conversation of a standing agent. Check: one fast web test over the real New mode provider: it returns the mode for the ordinary chat and current standing agent, with an order before Thread, and returns none for each other conversation.
- [x] #2 With New selected and text in the draft, Send clears the conversation, sends that text as the first message of the fresh conversation, and opens the fresh conversation. Check: one fast web test over the New mode provider with the action, submit and switch APIs mocked: Send with `Review the ledger layout` calls Clear conversation for the current conversation, submits that text to the fresh conversation, and switches to it.
- [x] #3 With New selected and an empty draft, Send is enabled with the label and title `Start a new conversation`, even while the conversation is busy or has no usable model; a New draft with text and no usable model is blocked. Check: one fast web test over the New mode and composer Send state: an empty New Send reports enabled with that label while busy and without a usable model, and a New draft with text and no usable model reports blocked.
- [x] #4 With New selected and an empty draft, invoking Send clears the conversation and opens the empty fresh conversation in Normal, with no input sent. Check: one fast web test over the New mode provider: an empty Send calls Clear conversation for the current conversation, makes no submit call, and switches to the fresh conversation, whose composer starts in Normal.
- [x] #5 If Clear conversation fails before the fresh conversation opens, the New mode rejects with that error and does not open another conversation. Check: one fast web test over the New mode provider with a failing Clear conversation action: Send rejects with the error and the shown conversation does not change.
- [x] #6 The look matches the approved mocks `new-pill-desktop.png` and `new-pill-phone.png`: the New pill with its plus icon and active style, the order Normal, New, Thread, Branch where all modes are offered, the placeholder `Write a first message, or press ↵ to start empty…`, and the plus Send icon. Check: screenshots at desktop and 390 px width next to those mocks.
- [x] #7 The documentation explains the New pill and the composer mode empty Send. Check: read the Composer renderers section of `docs/extensions/renderers.md` for the mode option that accepts an empty Send and the Send button label and icon; read the Clear conversation text in `extensions/agent/README.md` and `extensions/subagents/README.md` for the New pill, where it appears, its standing-agent and ordinary-chat behavior, and empty Send.
- [x] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

To clear a standing agent's conversation, the user must open the command palette and run Clear conversation. The composer has no nearby control. Starting a fresh conversation with a standing agent or an ordinary chat takes the same detour.

**Why:** "right now on a standing agent we can clear the conversation, but it's a bit cumbersome because you need to do the Ctrl+K clear conversation. Would be nicer to just have a button on the UI ... when you click new to put a message and it automatically clears the conversation and then starts with a new message." Success: New in the composer mode switch clears the conversation and starts a fresh one with the drafted message, or with no message.

### Outcome

In a composer where Clear conversation is available, the mode switch offers a New pill; Send clears the conversation and starts a fresh one with the draft as its first message, or empty when the draft is empty.

### Approach

This uses the existing Web point for composer modes (`ComposerModes`) and the existing Action for Clear conversation. The New pill is another mode provider in `extensions/agent`, beside the Clear conversation command, and it shows where that command applies: on an ordinary chat and on the current conversation of a standing agent. It calls the existing Clear conversation action unchanged, then sends the draft to the fresh conversation with the existing submit API when text is present, and opens it. An empty Send clears the conversation, opens the fresh conversation in Normal, and sends no input. Clear conversation keeps its current result: a standing agent's address moves to the fresh conversation; an ordinary chat's fresh conversation keeps its persona, model and thinking; the old conversation keeps its history in the sidebar. The composer mode contract gains the option to accept an empty Send and the Send button's label and icon for that state.

The approved look is in the attached mocks `../assets/ULT-142/new-pill-desktop.png` and `../assets/ULT-142/new-pill-phone.png`:
- Where all modes are offered, the switch reads Normal, New, Thread, Branch; New uses the plus icon and the active mode style.
- New's hint is `starts a new conversation`; its placeholder is `Write a first message, or press ↵ to start empty…`.
- With New selected and an empty draft, Send stays enabled, shows a plus icon and has aria-label and title `Start a new conversation`. With text, Send shows the usual arrow.

### Scope

**Size:** one branch.

**Non-goals:**
- Do not change what Clear conversation does to the old conversation: keep its history.
- Do not offer New on a branch, a thread, conversation 1 or an old conversation of a standing agent.
- Do not add a confirmation dialog. A click on the New pill only selects it; Send acts.
- Do not carry inline images or uploaded files into the fresh conversation with New. They stay with the current conversation, as composer modes do today.
- Do not change the Clear conversation command in the command palette.
- Do not roll back a successful Clear conversation when the first-message submit fails. The fresh conversation stays in the sidebar.

**Files:**
- `extensions/agent/`: New mode provider, shared availability with the Clear conversation command, and README.
- `extensions/subagents/README.md`: the Clear conversation section names the New pill, where it appears, and its standing-agent and ordinary-chat behavior.
- `web/src/app/`: composer support for an empty Send in a mode, the Send state while busy or without a usable model, and the Send button label and icon.
- `web/src/sdk/types.ts`: `ComposerMode` fields for the empty Send and its Send label and icon.
- `docs/extensions/renderers.md`: the composer mode contract for an empty Send.

### Decisions

1. New is a pill in the composer mode switch, shown on both a standing agent and an ordinary chat, labeled New. A click on it only selects New; nothing clears until Send. [user]
2. With text, Send clears and sends that text as the first message of the fresh conversation. With an empty draft, Send clears and opens the empty fresh conversation in Normal. [user] (Rejected: immediate clear on clicking New, because it clears without a second action; keeping empty start only in the palette, because the user wanted to start empty from New.)
3. New appears only where Clear conversation applies: on an ordinary chat and the current standing conversation, not on a branch, a thread, conversation 1 or an old standing conversation. The user chose to keep the Clear conversation scope and behavior rather than add a new behavior for other conversation kinds. [user]

### Choices I made

- New sits after Normal and before Thread and Branch, uses the plus icon (matching the sidebar's New conversation button), and follows the approved mock for its hint, placeholder and Send state.
- The palette Clear conversation command stays.
- An empty New Send stays available while the current conversation is busy or has no usable model; a missing model blocks only a New Send with text, because clearing needs no model.
- A failed first-message submit after a successful clear leaves the draft and error in the current composer; the fresh conversation is already in the sidebar. Clear and submit are not one transaction.
- New calls the existing Clear conversation action unchanged and then the existing submit API; `extensions/subagents` source stays unchanged.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #265211. Decision (user, message 2613): The New control is a pill in the composer mode switch, after Normal and before Thread and Branch. A click on the pill only selects New; nothing clears yet. Press Send to act. With text, Send clears the conversation and sends that text as the first message of the fresh conversation. With an empty composer, Send clears the conversation and opens the empty fresh conversation in Normal. Rejected: an immediate clear on clicking the pill (Option B), because it clears without a second action; rejected: keeping empty start only in the Clear conversation palette command, because the user asked to start an empty conversation from New. The approved direction uses the mocks in `/home/node/refine/ULT-142/mock.html` and `/home/node/refine/ULT-142/mock-empty.html`.

Refinement in progress, #265211. Decision (user, message 2621): New appears on both a standing agent and an ordinary chat, labeled New. It reuses today's Clear conversation behavior: on a standing agent, the @name address moves to a fresh conversation; on an ordinary chat, a fresh chat with the same persona, model and thinking opens. The old conversation keeps its history under Earlier. New does not appear on a branch, a thread, conversation 1 or an old conversation of a standing agent, because Clear conversation does not apply there today. Reason recorded for the One path for every conversation rule: the user chose to keep the existing Clear conversation scope and behavior rather than add a new behavior for other conversation kinds.

Refinement in progress, #265211. Refinement review findings and results:
- Evidence gap: fast web tests cannot call Composer Send today. Fixed: criteria 2 to 4 use the New mode provider and the composer Send-state rule; criterion 5 tests a failed clear action at the New mode provider; the core draft and error behavior stays with the composer.
- Evidence gap: a regression criterion for Clear conversation cannot fail without the change. Fixed: removed that criterion; the non-goal and existing clear tests keep the behavior.
- Evidence gap: the look criterion mixed the dashed brand border, which the core already applies for every mode. Fixed: criterion 6 now checks only the approved look values against the mock images.
- Evidence gap: the review criterion wording. No change: refine-task requires that criterion word for word.
- Documentation gap: the one-path exception. User decision (message 2621): New appears on both a standing agent and an ordinary chat, labeled New, and reuses Clear conversation's behavior. The task notes record the approved scope and its reason. No architecture document change is in this task.
- Documentation gap: docs coverage. Answered: the Files list covers `docs/extensions/renderers.md` and the extension READMEs; `extensions/threads/README.md` stays true.
- Gap: Clear succeeds and the first-message submit fails. Minor, settled in Choices: the mode calls the existing Clear conversation action and then submits the draft to the fresh conversation. A failed first-message submit leaves the draft and error in the current composer, and the fresh conversation is already in the sidebar; clear and submit are not one transaction.
- Gap: empty Send while busy or without a usable model. Minor, settled in criterion 3: an empty New Send is enabled while the current conversation is busy or has no usable model; a missing model blocks only a New Send with text.
- Gap: mock image paths. Fixed: the images stay in `/home/node/refine/ULT-142/` and the branch attaches them to the task ledger after approval.
- Gap: whether `extensions/subagents/` changes. Minor, settled: the existing Clear conversation action stays unchanged; the New mode calls it and then submits the draft with the existing submit API. The Files list names only `extensions/subagents/README.md`.
- Too much: the Files list named tests in the folder descriptions. Fixed: removed the test mentions.

Approved by the user on 2026-12-16 in #265211.

Rejected: a separate New button in the composer footer, because the user chose the pill in the mode switch.
Rejected: New clearing at once on a click, because the user chose Send to clear.
Rejected: keeping empty start only in the Clear conversation palette command, because the user wanted to start an empty conversation from New.
Rejected: showing New only on standing agents, because the user chose New on both a standing agent and an ordinary chat.
Rejected: different labels (Clear on a standing agent, New on an ordinary chat), because the user chose New on both.

Refinement review report shown with the approved draft:
- Evidence gap: fast web tests cannot call Composer Send today. Fixed: criteria 2 to 5 use the New mode provider and the composer Send state; criterion 5 tests a failed clear action at the provider. The core draft and error behavior stays with the composer.
- Evidence gap: a regression criterion for Clear conversation cannot fail without the change. Fixed: the criterion was removed; the non-goal and existing clear tests keep the behavior.
- Evidence gap: the look criterion mixed the dashed brand border, which the core already applies for every mode. Fixed: criterion 6 now checks only the approved look values against the mock images.
- Evidence gap: the review criterion wording. No change: refine-task requires that criterion word for word.
- Documentation gap: the one-path exception. User decision: message 2621 chose New on both a standing agent and an ordinary chat, labeled New, with Clear conversation's scope and behavior. The task records the decision and reason; no architecture document change is in this task.
- Documentation gap: docs coverage. No change: the Files list and criterion 7 cover the renderer docs and the extension READMEs; `extensions/threads/README.md` stays true.
- Gap: Clear succeeds and the first-message submit fails. Fixed: the non-goal and Choices state that the fresh conversation stays in the sidebar, and the draft and error stay in the current composer. Clear and submit are not one transaction.
- Gap: empty Send while busy or without a usable model. Fixed: criterion 3 requires the empty New Send enabled while busy or without a usable model, and blocks only a New draft with text and no usable model.
- Gap: mock image paths. Fixed: both approved mocks are attached to this task, `../assets/ULT-142/new-pill-desktop.png` and `../assets/ULT-142/new-pill-phone.png`.
- Gap: whether `extensions/subagents/` changes. Fixed: the existing Clear conversation action stays unchanged; the Files list names only `extensions/subagents/README.md`, and the Approach names the existing action and submit API.
- Excess detail: the Files list named tests. Fixed: the folder descriptions name only areas that change; tests stay out.

Post-landing checks: none.
Documentation check: the composer mode empty-Send contract goes in `docs/extensions/renderers.md` and criterion 7; the New pill goes in the agent and subagents READMEs and criterion 7. No architecture document changes.

Implementation evidence, branch ultimate/2d418b-268464, commit bfac78a78d3701da172ec68d3a0b31a91626548d.

Acceptance criteria:
1. Met. extensions/agent/test/web/newmode.test.ts "offers New on a chat and a current standing agent, before Thread, and nowhere else" uses the real agent facet ComposerModes provision and the agent.clear command when: asserts mode id agent.new, label New, order < 10 (Thread is 10; actual order 0), placeholder and hint, and the same clear rule for ordinary chat, current standing agent and standing index not streamed; asserts absence for branch, thread, conversation 1, old standing conversation, not-shown, missing summary, parent conversation and task-owned conversation. Run after change: 6 tests passed.
2. Met. newmode.test.ts "clears the current conversation, submits the draft to the fresh one, and opens it" mocks Clear action, submit and switch; asserts ClearConversationAction with { id: 40 } and { conversationId: 40 }, submit("Review the ledger layout", undefined, 99), switch(99), and call order clear, submit, switch. Run: passed. Companion test "does not open the fresh conversation when the user moved away while it cleared" passed.
3. Met. newmode.test.ts "keeps an empty New Send enabled from a cold start and blocks a New draft without a usable model" covers composerSend with the real New mode: empty draft busy and with modelBlocked reports shown/enabled true, label and title "Start a new conversation", blocked undefined; draft with text and modelBlocked reports enabled false and blocked. test/web/composer-send.test.ts covers the composerSend contract; test/web/composer.test.ts "shows the empty New Send as enabled with its label, title and icon without a usable model" renders the real Composer with New selected and model {} and asserts no "No model yet", the label, title and title "Start a new conversation", the Send icon and no disabled attribute. Run: passed.
4. Met. newmode.test.ts "sends an empty New draft through Clear conversation only and opens the fresh conversation in Normal" asserts Clear action for conversation 40, no submit call, switch(99), call order clear, switch, and composerModes.view(99) selected and mode undefined. test/web/composer.test.ts "submits a Normal draft when the form is submitted and sends nothing for an empty draft" passes the composer form path. Run: passed. Preview empty Send on standing conversation #46 cleared and opened #60 with data-composer-mode normal.
5. Met. newmode.test.ts "rejects with the clear error and stays on the shown conversation when Clear conversation fails" with a failing Clear action asserts mode.send rejects with the exact error, no submit call and no switch call. Run: passed.
6. Met. Preview screenshots at 1240x760 and 390x844 beside the approved mocks: observed the New pill with plus icon and active brand style, order Normal, New, Thread, Branch, hint "starts a new conversation", placeholder "Write a first message, or press ↵ to start empty…", and the plus Send icon with label and title Start a new conversation when empty and the arrow with text. Console showed 0 errors and 0 warnings. Attached evidence: ../assets/ULT-142/new-pill-desktop-actual.png, new-pill-desktop-actual-typed.png, new-pill-phone-actual.png, new-pill-phone-actual-typed.png. Also observed empty Send clear standing conversation #46 and open fresh #60 in Normal.
7. Met. docs/extensions/renderers.md Composer renderers section documents emptySend { label, icon }, send(''), Send label and title, and that a missing model blocks only a draft with text. extensions/agent/README.md documents the New pill, where it appears, standing-agent and ordinary-chat behavior, and empty Send. extensions/subagents/README.md Clear conversation section names the New pill, where it appears, standing-agent and ordinary-chat behavior, and empty Send.
8. Met. Review below covers tip bfac78a78 and is APPROVED with no P0 to P2 findings.

Checks:
- pnpm exec vp check --no-fmt extensions/agent web/src/app/composer-send.ts web/src/app/composer.tsx web/src/sdk/types.ts test/web/composer-send.test.ts test/web/composer.test.ts: passed.
- pnpm exec vp lint on the same paths: 0 errors.
- pnpm exec vp check web/src/app/composer-send.ts web/src/app/composer.tsx web/src/sdk/types.ts: formatted and passed.
- pnpm test --run extensions/agent/test/web/newmode.test.ts test/web/composer-send.test.ts test/web/composer.test.ts test/web/composer-modes.test.ts extensions/threads/test/web/threads.test.ts extensions/lineage/test/web/branchmode.test.ts extensions/subagents/test/web/command.test.ts: 7 files, 38 tests passed.
- Mutation with the changed line ranges and the covering test files: killed 139, survived 2, no coverage 0, timeout 0. Both survivors are equivalent and were applied by hand with newmode.test.ts passing 6/6: extensions/agent/newmode.tsx:27:7 (conversationId === undefined to false) and extensions/agent/newmode.tsx:66:5 (conversation === undefined to false).
- New tests cover behavior absent on base (New provider, emptySend and composerSend), so they were run only after the change.

Drift: None from the approved plan. Added fast tests under test/web for the composer Send state and rendered composer. The New provider does not switch when the user moved to another conversation while Clear ran; the reviewer listed it as a diff decision for awareness and does not recommend changing it.

Review, #269274, range ba0e9bec04b49d46514f52cbd91a6dcf34d398f4..bfac78a78d3701da172ec68d3a0b31a91626548d: APPROVED
- [P3] Normal-path tests cannot run on base, test/web/composer.test.ts: no change: the file imports composerSend and the new empty-Send contract, so the base revision cannot run it; the changed-line mutation run kills the Normal-path lines it covers.
- [P3] No test for failing submit after a successful clear, extensions/agent/newmode.tsx:81: no change: the Clear and submit calls are not one transaction per the task Choices; the awaited submit rejects before switch, and the existing composer catch keeps the draft and error.
- [P3] Preview ran empty Send end to end; typed Send is shown only in the typed screenshot: no change: criterion 6 asks for the approved look screenshots, and criterion 2's check is a fast web test over the provider.
- [P3] Screenshot paths in /tmp: fixed: attached the four screenshots to the task.
Decisions: none.

Criterion 6 screenshot evidence:
![New pill desktop empty](../assets/ULT-142/new-pill-desktop-actual.png)
![New pill desktop with message](../assets/ULT-142/new-pill-desktop-actual-typed.png)
![New pill phone empty](../assets/ULT-142/new-pill-phone-actual.png)
![New pill phone with message](../assets/ULT-142/new-pill-phone-actual-typed.png)
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T01:19:21Z

---

Landing audit #269917 checked bfac78a: blocked.
- Criterion 1: met. extensions/agent/test/web/newmode.test.ts 'offers New on a chat and a current standing agent, before Thread, and nowhere else' checks id agent.new, label New, order below Thread, and the mode for a chat and a current standing agent, and none for a branch, a thread, conversation 1 and an old standing conversation. The commit message records the run passed.
- Criterion 2: met. newmode.test.ts 'clears the current conversation, submits the draft to the fresh one, and opens it' checks Clear conversation for conversation 40, submit('Review the ledger layout', undefined, 99), switch(99) and the call order clear, submit, switch. The commit message records the run passed.
- Criterion 3: met. newmode.test.ts 'keeps an empty New Send enabled from a cold start and blocks a New draft without a usable model' checks enabled with label and title 'Start a new conversation' while busy and without a usable model, and blocked for a draft with text and no usable model. The commit message records the run passed.
- Criterion 4: met. newmode.test.ts 'sends an empty New draft through Clear conversation only and opens the fresh conversation in Normal' checks the Clear call, no submit call, switch(99) and the fresh composer in Normal. The commit message records the run passed.
- Criterion 5: met. newmode.test.ts 'rejects with the clear error and stays on the shown conversation when Clear conversation fails' checks the rejection, no submit call and no switch call. The commit message records the run passed.
- Criterion 6: unmet. The notes name the four attached screenshots as plain paths and hold no Markdown image link, so the screenshot evidence is not in the notes in the form the audit requires. The files exist and match the mocks.
- Criterion 7: met. The diff adds emptySend { label, icon } and the Send label and title to the Composer renderers section of docs/extensions/renderers.md, the New pill to extensions/agent/README.md, and the New pill with its behavior and empty Send to the Clear conversation section of extensions/subagents/README.md.
- Criterion 8: met. Review #269274 covers range ba0e9bec..bfac78a7, which ends at the submitted tip bfac78a7. The findings are P3 only, each with a result, so no P0 to P2 finding is open.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 82696188a7a97f076be5e0e8020789b3a39268b7 on ulti-agent-main (#24069), 2 commits.

The branch adds a New pill to the composer mode switch wherever Clear conversation applies. Send clears the conversation, sends a draft with text as the first message of the fresh conversation, and opens it; an empty Send clears and opens an empty fresh conversation in Normal. Fast web tests prove criteria 1 to 5 and passed, and the docs cover the New pill and the empty-Send contract. The notes now hold the four preview screenshots as Markdown image links; they show the approved look at desktop width and at 390 px. The recorded review covers the tip with no P0 to P2 findings. No landing or push has happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->

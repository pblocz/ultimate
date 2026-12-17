---
id: ULT-142
title: Clear the conversation from a New pill in the composer
status: To refine
assignee: []
created_date: '2026-12-16T21:08:52Z'
updated_date: '2026-12-17T00:38:59Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->

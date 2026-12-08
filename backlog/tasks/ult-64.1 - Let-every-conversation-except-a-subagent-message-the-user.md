---
id: ULT-64.1
title: Let every conversation except a subagent message the user
status: In progress
assignee: []
created_date: '2026-12-08T00:11:32Z'
updated_date: '2026-12-08T00:51:10Z'
labels:
  - messages
  - questions
  - coding-workflow
milestone: m-1
dependencies: []
parent_task_id: ULT-64
ordinal: 78000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Task A of the ULT-64 epic. The user's words, from the ULT-64 refinement (#48318): "we should bring that PR that allows ask user from anywhere except subagents, that makes sense. That was one of the goals here, is to allow ask user from anywhere." The plan holds the approved scope.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 An ordinary chat can call `ask_user`. Check: a test in `test/questions.test.ts`.
- [ ] #2 An ordinary chat can call `report_user`. Check: a test in `extensions/messages/test/messages.test.ts`.
- [ ] #3 A side chat can call `ask_user`, and the message is from the side chat. Check: `pnpm test extensions/side-chat/`.
- [ ] #4 A side chat can call `report_user`, and the message is from the side chat. Check: `pnpm test extensions/side-chat/`.
- [ ] #5 An automation run, owned by a task and not in a `Subagents` record, can call `ask_user`. Check: a test in `extensions/messages/test/messages.test.ts`.
- [ ] #6 A branch with no `Started.by` can call `ask_user`. Check: a test in `extensions/messages/test/messages.test.ts`.
- [ ] #7 A subagent's `ask_user` fails with the subagent error and writes no message to `user`. Check: a test in `extensions/messages/test/messages.test.ts`.
- [ ] #8 A subagent's `report_user` fails with the subagent error and writes no message to `user`. Check: a test in `extensions/messages/test/messages.test.ts`.
- [ ] #9 With `coding-workflow` and `questions` disabled, an ordinary chat can call `ask_user`. Check: a test in `test/questions.test.ts`.
- [ ] #10 The `messages` section of a conversation that is not a subagent states the rule, with or without `coding-workflow`. Check: a test in `extensions/messages/test/messages.test.ts`.
- [ ] #11 No code or doc names the removed points or the old rules. Check: `grep -rn "canMessageUser\|UserQuestionPermission\|user-question-permission\|Ordinary chats can ask_user\|cannot use main's permission" extensions lib server shared web test docs` prints nothing.
- [ ] #12 The `messages` README "Who can park" says that an automation run can wait on a card and that its later fires are skipped while it waits. Check: read `extensions/messages/README.md`.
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

Today three rules decide who can reach the user. `messages/send.ts:146-161` refuses every conversation with an owner, then allows a conversation that `coding-workflow`'s `canMessageUser` grants (the standing coordinator, or any conversation with a starter record `Started.by`) or that `questions`' `UserQuestionPermission.canAsk` grants (label `chat`, no owner, no parent, only for a message with questions). Side chats, automation runs and a branch with no starter record cannot ask the user, and an ordinary chat cannot use `report_user`. The permission depends on the starter record and on the standing coordinator, so a branch that the Board (ULT-34.10) starts with no starter could not ask.

**Why:** the user's words: "we should bring that PR that allows ask user from anywhere except subagents, that makes sense. That was one of the goals here, is to allow ask user from anywhere." The overarching goal: "get closer to decoupling branches from the supercoordinator."

### Outcome

Every conversation except a subagent can use `ask_user` and `report_user`, by one rule in `messages`.

### Approach

Port upstream `3aed7ab8c` ("Messages: any conversation except a subagent may message the user", `HazAT/ultimate`). In `messages/send.ts`, a message to `user` is refused only for a listed subagent: a conversation in its owner's `Subagents` record (`parentIn`, `messages/addresses.ts:10`). `checkParent` already refuses that case with `Subagents can message only #<parent>. Your final answer reaches it anyway.` Remove the `canMessageUser` grant from `MessagesWorkflow` and remove the `UserQuestionPermission` point with its `questions` implementation. The permission sentence of the prompt moves from `coding-workflow`'s `instructions` to the `messages` section's protocol text, so it holds with or without `coding-workflow`.

### Scope

**Size:** one branch: `messages`, `questions`, `coding-workflow` (`server.ts` only), and the READMEs and tests of `side-chat`.

**Non-goals:**
- Do not change branch starts, the starter record, `conclude`, the watchdog, the question pointer or the branch prompt lines. ULT-64.2 owns them.
- Do not remove `report_user` or change when it ends the turn. ULT-49 owns that.
- Do not change @ultimate's `primary`, `questionContext` or `settle`.
- Do not change where messages go after the standing agent rotates. ULT-42 owns that.
- Do not add an unblock or a shorter limit for a waiting `ask_user` call. ULT-66 owns that.
- Do not let a subagent reach the user.

**Unchanged:** a subagent's `ask_user` and `report_user` calls fail and write no message to `user`. A side chat's other tools still act as its main conversation (`lib/acting-as.ts`); `ask_user` and `report_user` send as the side chat itself (`messages/tools.ts:18`).

**Files:**
- `extensions/messages/send.ts`: one rule for a message to `user`; remove the two grants.
- `extensions/messages/api.ts`: remove `canMessageUser` from `MessagesWorkflowService`; remove `UserQuestionPermission`.
- `extensions/messages/server.ts`: the permission sentence in the `messages` section's protocol text.
- `extensions/messages/README.md`: "Who may message whom", and "Who can park" with the skipped fires of a waiting automation run.
- `extensions/messages/test/messages.test.ts`: tests for the new rule.
- `extensions/questions/server.ts`: remove the `UserQuestionPermission` implementation.
- `extensions/questions/README.md`: remove the permission paragraph.
- `extensions/coding-workflow/server.ts`: remove `canMessageUser`; remove the permission sentence from `instructions`.
- `extensions/coding-workflow/README.md`: the permission line in "What it owns".
- `extensions/side-chat/README.md`: a side chat asks and reports as itself.
- `extensions/side-chat/test/side-chat.test.ts`: the two refusal tests become success tests.
- `test/questions.test.ts`: the ordinary chat tests.

### Decisions

1. Who can ask the user: every conversation except a subagent, as upstream `3aed7ab8c`. Side chats and automation runs can ask. Rejected: every conversation without an owner, because the user chose the upstream rule. [user, #48318 message 833]
2. `report_user` follows the same rule as `ask_user`. Whether to remove `report_user` goes to ULT-49 (note added). [user, #48318 message 846]
3. The rule lives in `messages/send.ts`, as upstream. `canMessageUser` and `UserQuestionPermission` are removed. Rejected: keeping both points, because two extensions would keep a rule that says the same thing. [user, #48318 message 850]
4. An automation run can ask and wait like any conversation. While it waits, its automation's later fires are skipped (`automations/scheduler.ts:168-170`). The `messages` README says so in "Who can park". An unblock for a waiting run is out of scope. [user, #48318 message 912]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-08 in #48318 (message 948).

Scope change approved by the user on 2026-12-08 in #54490 (message 953): fix two stale lines outside the Files list that described the old rule, `extensions/sounds/README.md` ("Needs input" line) and the comment in `extensions/messages/tools.ts` (`deliver`). Text only, no behaviour change.
<!-- SECTION:NOTES:END -->

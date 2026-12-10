---
id: ULT-42
title: A branch still messages the old conversation after the standing agent rotates
status: To refine
assignee: []
created_date: '2026-12-06T15:31:07Z'
updated_date: '2026-12-09T23:57:55Z'
labels:
  - lineage
  - agents
milestone: m-6
dependencies: []
priority: medium
type: bug
ordinal: 53000
complexity: 3
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The branch talks to a conversation that is no longer the standing agent.

The user's words: "We need to identify when you are branching out if the branch is pointing to a parent conversation or to a standing agent. So for example, if I rotate the conversation, any reply or message should now go to the new standing agent rather than the previous one."

## Expected

A reply, a note or a question from a branch reaches the standing agent, also after the standing agent moved to a new conversation.

## Actual

- The `branch` tool takes a `root` conversation id, and the lineage tree records `#<branch> started by <caller> from #<source>/<at>`. A branch holds the id of the conversation that started it.
- A reply, a note or a question from that branch goes to that id.
- The agent extension holds a `Standing` document that names the current standing agent conversation. A clear on the standing agent (`agent.clear`) starts a new conversation and moves that document to it. The old conversation keeps its `agent` label.
- A branch started before the rotation keeps talking to the old conversation. The user does not see its answer.

## Open

One of two fixes: a branch addresses a role that resolves when it sends, or it holds an id and follows a rotation event.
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
## Triage 2026-12-09, checked at df5c6dee

Origin: #21826, "Create a task that is a bag. We need to identify when you are branching out if the branch is pointing to a parent conversation or to a standing agent. So for example, if I rotate the conversation, any reply or message should now go to the new standing agent rather than the previous one." Created in 5dee8a72 as "Keep a branch pointed at the standing agent when the conversation rotates"; retitled in 832cbd89. Siblings: ULT-35, ULT-36, ULT-38.

Record: type bug; no criteria and no plan; 1 open point in the task.

Estimate: complexity 3, effort 3, uncertainty 4; likely split.
- Two owner folders at least: `extensions/messages` (where a branch's message finds its recipient: `send.ts`, `tools.ts`, `addresses.ts`, `api.ts`) and `extensions/coding-workflow` (`server.ts` names the starter in the branch prompt, `conclude.ts` sends the note and the wake). `extensions/subagents` holds the `Standing` document and `extensions/lineage` holds the tree line. The task names no path, so these folders come from its own names.

Claims tested:
- "The `branch` tool takes a `root` conversation id": holds. Evidence: `extensions/coding-workflow/branch.ts:255` declares `root: opt(num())`.
- "the lineage tree records `#<branch> started by <caller> from #<source>/<at>`": holds. Evidence: `grep -n "started by" extensions/lineage/server.ts` returns line 756, `` `#${branch} started${caller ? ` by ${caller}` : ''} from #${from}/${at}: ${intent}` ``.
- "The agent extension holds a `Standing` document that names the current standing agent conversation": holds, but the document is defined in `extensions/subagents/api.ts:63`; `extensions/agent/web.tsx:69` only reads it.
- "A clear on the standing agent (`agent.clear`) starts a new conversation and moves that document to it": holds. Evidence: `npx vitest run --config test/e2e/vitest.config.ts test/e2e/clear-conversation-routing.test.ts` passes, and it asserts `Standing.research` is the fresh id and the fresh history is empty.
- "The old conversation keeps its `agent` label": holds. Evidence: `grep -n "label: 'agent'" extensions/subagents/server.ts` returns line 781 only, at creation; the clear path calls `replaceStanding` and does not edit the old conversation.
- "A branch started before the rotation keeps talking to the old conversation": holds. Evidence: the same test sends to `#<old>` after the clear, and asserts the old history holds "fixed message after clear" and the fresh history does not.
- "The user does not see its answer": holds. Evidence: the same test, and `extensions/messages/delivery.ts:207` submits a message into a conversation only when `m.to !== 'user'`, so the old conversation holds it.
- "A reply, a note or a question from that branch goes to that id": false. Evidence: `extensions/messages/tools.ts:89` sends `report_user` with `to: 'user'` and `extensions/messages/ask-user.ts:110` sends `ask_user` with `to: 'user'`, so the user reads them. Only `conclude` (`extensions/coding-workflow/conclude.ts:41`, `leaveNote`) and `agent_message {to: '#<id>'}` use the recorded id.
- Title: claims more than the code shows. After ULT-64.1 a branch reaches the user with `report_user` and `ask_user`, and `@<name>` already resolves to the new standing conversation (the same test asserts the named delivery lands in the fresh conversation).

Paths checked: `extensions/messages/tools.ts`, `extensions/messages/ask-user.ts`, `extensions/messages/send.ts`, `extensions/messages/delivery.ts`, `extensions/messages/addresses.ts`, `extensions/messages/api.ts`, `extensions/coding-workflow/branch.ts`, `extensions/coding-workflow/conclude.ts`, `extensions/coding-workflow/server.ts`, `extensions/subagents/api.ts`, `extensions/subagents/server.ts`, `extensions/agent/web.tsx`, `extensions/lineage/server.ts`, `test/e2e/clear-conversation-routing.test.ts`.

Context:
- Today: a branch records its starter in `Started.by` (`extensions/messages/api.ts:18`) and its prompt names that starter as `#<starter>` (`extensions/coding-workflow/server.ts:117`). `conclude {text, wake: true}` and `conclude {text}` write to that id. `report_user` and `ask_user` write to the user instead. `agent_message` to `@<name>` resolves through `Standing` at send time (`extensions/messages/addresses.ts:33`), so that path already follows a rotation.
- ULT-64 (Done) leaves the rotation to this task: "ULT-42 separately tracks where messages go after the standing conversation rotates."
- ULT-64.1 (Done) leaves the rotation to this task: "Do not change where messages go after the standing agent rotates. ULT-42 owns that." It closed on 2026-12-08, after this task was filed on 2026-12-06.
- ULT-64.2 (Done) leaves the rotation to this task: "Do not follow a rotation of the standing agent. ULT-42 owns that."
- related: ULT-64.1, the destination of a branch's message, in the shared folder `extensions/messages`.
- related: ULT-65, the `Started.by` record of who started a branch, in the shared folder `extensions/lineage`.
- Milestone: none. m-1 "Decoupling coding and Git workflows" fits better, because ULT-64, ULT-64.1 and ULT-64.2 there have the same subject: how a branch depends on the standing coordinator.

Suggestions:
- milestone: m-1, because the Done tasks in it, ULT-64, ULT-64.1 and ULT-64.2, leave this exact rotation to this task.

Questions for the user:
- Which of the two fixes does the user want: a branch addresses a role that resolves at send time, or it keeps the id and follows a rotation event? The code answers one half (`@<name>` already resolves at send time) but the choice decides which files change.

Not checked:
- The `agent` label on the old conversation after a clear, by a running test; that claim rests on the code read above.
- The UI surface that shows an unread message in the old conversation; no browser check was made.
<!-- SECTION:NOTES:END -->

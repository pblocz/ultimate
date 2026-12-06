---
id: ULT-43
title: 'Only the user decides: branches ask the user, the parent does not steer'
status: To refine
assignee: []
created_date: '2026-12-06T17:19:49Z'
labels: []
milestone: m-1
dependencies: []
ordinal: 54000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "the parent shouldn't act as the user and make decisions and also it should not add information that is out of scope." "The problem here is not really that an ask to the parent waits, it's the ask in itself." "Why have an agent answering for a decision from another agent? ... There is not really any more context or anything similar that the parents will have normally."

Decided by the user in #22781:
- Two kinds of agents. A branch is a handoff: it talks to the user and asks the user each decision. A subagent is a tool: it has no user contact and returns its result to its caller.
- No agent has more authority than the agent that started it. @ultimate or the parent has no authority to make decisions for the user.
- The brief carries the meaning of the user's ask and a pointer to the task or the file, not the exact words. If the scope of the ask is not clear, clarify it with the user before the branch starts.
- If the user already talks to the branch, the branch directs the conversation there.
- The parent may send a message to a branch only when the user says so, or for a stalled branch.
- Remove the delegated decision of hands-off goals.

The investigation, the current and the new sequence diagrams, and the list of affected files are in #22781.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

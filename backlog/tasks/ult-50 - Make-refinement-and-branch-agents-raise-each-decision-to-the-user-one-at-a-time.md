---
id: ULT-50
title: >-
  Make refinement and branch agents raise each decision to the user, one at a
  time
status: To refine
assignee: []
created_date: '2026-12-06T20:09:02Z'
updated_date: '2026-12-06T20:25:19Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 61000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, from the review of the ULT-29 refinement (#28449) and the ULT-34.2 refinement (#27520) in #30345:

"It is full of gaps where the agent did not raise things or made decision on their own without the user approving them."

"One thing is the skill still lets the agent decide, the other is this decisions do not need approval. You already saw in the chats that the decision went in the wrong direction and wasted time and energy, when the decisions should have been raised to the user to identify if they were ok or not. I do not want to see a report that is a wall of text to identify if there scope creep or the implementation is in the wrong direction. The goal of this is to give one decision or call at a time so it can be reviewed."

"The draft can hold undecided decision, but should not be reported to the user until they are raised."

Decided by the user in #30345:
- Also say "It ends your turn" in the `report_user` tool description (`extensions/messages/tools.ts`). ULT-49 still explores the tool change itself.
- Verify the skill change with a test refinement: "create a dummy task and refine it". ULT-29 is already refined.

Causes found in #30345:
- `refine-task` SKILL.md still lets the agent decide: Step 2 "Process steps are your call: ... where to put something, how to show it" and "Everything else is your call"; Step 5 "A mechanism that you chose under a user decision is its own line, marked `call`"; the Signals row "Propose it, mark it `call`, and let them reject it".
- The agent turned the user's "On conflict a pop asks" into the call "No dialog" without showing its reading.
- `refinement-review.md` pile `settled here` ("any careful implementer would decide it the same way") turned product choices into calls.
- `report_user` ends the turn (`extensions/messages/tools.ts:64`), and Step 7 says to show the draft as a message and then ask in the same turn. This stalled #27520 four times and #28449 once.
- ULT-45 closed after a diff review only.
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
Prevention decisions, each asked alone and answered by the user in #30345:
1. The agent raises every decision. A fact is not a decision: "A fact should support a decision, so I assume that it would be shown as the context of the ask."
2. Free text: "If the meaning was not clear it should be raised. If it generates a new decision, it should be raised. For example, if I give extra context or an amendment in the free text that causes more decisions, those should be separate decisions and asks."
3. `refinement-review.md` has two piles: `answered` (with its source, used as the context of an ask) and a decision for the user. Remove `settled here`.
4. The non-goals, the Files list and the acceptance criteria are each their own ask before the approval. The approval ask then shows a short summary: the outcome, the size and one line for each approved decision.
5. The agent raises a decision as soon as it comes up, before it builds anything on it.
6. ULT-50 changes the refinement skills and the branch skills (`branch-work`, `coding-execution`). The user: "It changes here, ult-34.8 is not refined yet, so what you should do is add the dependency on 34.8 so when it gets refined it knows the context." ULT-34.8 depends on ULT-50.
7. The test refinement of a dummy task uses a subagent with scripted answers: "in the end most of the adjustment here are mechanical: is the agent raising the questions before the review, is it making calls on its own, etc".
<!-- SECTION:NOTES:END -->

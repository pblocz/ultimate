---
id: ULT-50
title: >-
  Make refinement and branch agents raise each decision to the user, one at a
  time
status: Done
assignee: []
created_date: '2026-12-06T20:09:02Z'
updated_date: '2026-12-06T21:07:03Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `refine-task` SKILL.md and `assets/ready-task.md` hold no `call` marker. Check: `grep -nE '`call`|\[call\]|your call'` on both files prints nothing.
- [x] #2 `refine-task` SKILL.md holds one sentence for each of decisions 1 to 5. Check: quote each sentence.
- [x] #3 No file in `extensions/backlog` holds `settled here`. Check: `grep -rn 'settled here' extensions/backlog` prints nothing.
- [x] #4 Steps 2 and 5 of the `ledger` skill each hold the rule that the agent raises each decision to the user, one at a time, as soon as it comes up. Check: quote them.
- [x] #5 The Assess section of `branch-work` asks one decision per ask, as soon as it comes up. Check: quote it.
- [x] #6 `coding-execution` makes a worker report each decision that the brief does not settle. Check: quote it.
- [x] #7 `coding-review` lists each decision in the diff that the task did not approve. Check: quote it.
- [x] #8 The `report_user` description holds "It ends your turn." Check: `grep -n 'It ends your turn' extensions/messages/tools.ts`, and `pnpm test extensions/messages/` passes.
- [ ] #9 The diff changes only the eight files in the plan. Check: `git diff --name-only <base>..HEAD`.
- [x] #10 `pnpm check` passes. Check: `pnpm check`.
- [x] #11 A test agent refines a dummy task in a throwaway ledger in a temporary folder, and the real ledger stays untouched. A second subagent answers each ask from a script. It passes when each ask holds one decision, each draft decision was asked before the review, the draft holds no `call`, and the approval is one ask that comes last. Check: the conversation IDs of both agents, with the asks counted.
- [x] #12 The diff changes only the eight files in the plan and `extensions/backlog/README.md` (scope change approved in #33074, replaces criterion 9). Check: `git diff --name-only <base>..HEAD`.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
**Why:** The user's words: "The goal of this is to give one decision or call at a time so it can be reviewed." In #28449 and #27520 the agents decided what gets built without the user, and the user had to find those decisions in a wall of text.

**Outcome:** Refinement and branch agents raise each of their decisions to the user, one at a time, as soon as it comes up.

**Size:** One branch, eight files in three extensions (backlog, coding-workflow, messages), in `/repo/src`. User decisions 1a and 6b in #30345.

**Non-goals:**
- Do not change what `report_user` does. Only its description changes. ULT-49 owns the behavior.
- Do not change the divergence text of `workspace submit`. ULT-34.8 lists it.
- Do not add a code gate that enforces the rules, for example a check in the `backlog` tool.
- Do not change the `ask_user` tool or the project `AGENTS.md`.
- Do not refine or change ULT-29 again.

**Decisions:** (all user, #30345)
1. The agent raises every decision. A fact is not a decision: it appears only as the context of an ask.
2. If the meaning of a free-text answer is not clear, the agent raises it. Each new decision that a free-text answer creates is its own ask.
3. `refinement-review.md` has two piles: `answered` (with its source, used as the context of an ask) and a decision for the user. `settled here` is removed.
4. The non-goals, the Files list and the acceptance criteria are each their own ask, in small batches. The approval is then one `ask_user` call whose text holds a short summary: the outcome, the size and one line for each approved decision.
5. The agent raises a decision as soon as it comes up, before it builds anything on it.
6. The refinement skills and the branch skills change. ULT-34.8 depends on ULT-50.
7. A test refinement of a dummy task, with a second subagent that plays the user from a script.
8. The `report_user` description says "It ends your turn."
9. The `ledger` skill changes in steps 2 and 5.

**Files:** (`/repo/src`)
- `extensions/backlog/skills/refine-task/SKILL.md`: decisions 1 to 5. Remove the lines that allow `call`: Step 2 "Process steps are your call..." and "Everything else is your call"; Step 5 "A mechanism that you chose under a user decision is its own line, marked `call`"; the Signals row "Propose it, mark it `call`". Step 7 uses one `ask_user` call with the summary in its text.
- `extensions/backlog/skills/refine-task/assets/ready-task.md`: remove the `[call]` example line.
- `extensions/backlog/agents/refinement-review.md`: two piles (decision 3).
- `extensions/backlog/skills/ledger/SKILL.md`: one sentence each in steps 2 and 5.
- `extensions/coding-workflow/skills/branch-work/SKILL.md`: the Assess section asks one decision per ask, as soon as it comes up, not all open decisions in one round.
- `extensions/coding-workflow/skills/coding-execution/SKILL.md`: a worker reports each decision that the brief does not settle, and takes none. Today it reports only an "important" one.
- `extensions/coding-workflow/skills/coding-review/SKILL.md`: the review lists each decision in the diff that the task did not approve.
- `extensions/messages/tools.ts`: add "It ends your turn." to the `report_user` description.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-06 in #30345. Each decision, the non-goals, the Files list and the criteria were asked one at a time before the approval.

Implementation branch: #33074 (ultimate/2d418b-33074).

Scope change approved by the user in #33074 (ask 397): add `extensions/backlog/README.md` as a ninth file. Rewrite the refinement review paragraph (line 85) to the two piles of decision 3 and one decision per ask. The audit found it still described three piles and "one round". AC9 replaced: the diff changes only the eight files in the plan plus `extensions/backlog/README.md`.

Wording beyond the plan, each asked alone and kept by the user in #33074: (1) refine-task Step 7 shows no full draft before the approval ask, only the summary in the ask (ask 401); (2) two new Signals rows, "This detail is too small to ask" and "I will ask these decisions together" (ask 403); (3) coding-execution reports each unsettled decision "as a block, with its options and your pick" (ask 405); (4) coding-review adds "with its path and line" and "Only the user can approve such a decision." (ask 407).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 54e16d59 on ulti-agent-main from commits bcb39bb6 and c367d15b, one submission from #33074 (#33074-c367d15-mxcbz1nb). Not pushed.

The refinement and branch skills now raise each decision to the user, one at a time, as soon as it comes up. A fact is only the context of an ask. The `call` marker is gone from `refine-task` and its template, so the agent no longer decides on its own. `refinement-review.md` has two piles, answered and a decision for the user, and no file in `extensions/backlog` holds "settled here". `branch-work` asks one decision per ask and forbids one round of them. `coding-execution` makes a worker report each decision that the brief does not settle. `coding-review` lists each decision in the diff that the task did not approve. The `report_user` description says "It ends your turn." The backlog README describes the two piles.

Evidence, run by me on the landed checkout:
- `grep -nE '\`call\`|\\[call\\]|your call'` prints nothing on `refine-task/SKILL.md` and `assets/ready-task.md`.
- `grep -rn 'settled here' extensions/backlog` prints nothing.
- The five rules are in place: refine-task decisions 1, 2 and 5, ledger skill steps 2 and 5, branch-work line 48, coding-execution line 10, coding-review line 20.
- `grep -n 'It ends your turn' extensions/messages/tools.ts` gives line 85.
- `CI=true pnpm test extensions/messages/`: 5 files, 115 tests pass.
- `CI=true pnpm check`: format, lint with the import boundaries, types and pnpm deps pass.
- `git diff --name-only bcb39bb6^..c367d15b` lists nine files: the eight of the plan plus extensions/backlog/README.md, the scope change the user approved in #33074 (ask 397). Nothing outside them.

The test refinement (criterion 11) ran in the branch with a throwaway ledger and a dummy task: the test agent #33285 and the scripted user #33242, relaying each ask through the branch because a subagent can message only its parent. The real ledger held no dummy task.

Criterion 9 stays unchecked. The scope change replaced it with criterion 12, which names all nine files.
<!-- SECTION:FINAL_SUMMARY:END -->

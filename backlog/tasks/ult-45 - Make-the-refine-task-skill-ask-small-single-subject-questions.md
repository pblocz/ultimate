---
id: ULT-45
title: Make the refine-task skill ask small, single-subject questions
status: Done
assignee: []
created_date: '2026-12-06T17:54:22Z'
updated_date: '2026-12-06T17:57:43Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 56000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, from the review of the ULT-43 refinement in #22781: "First you gave me a report and did not ask individual one subject questions. At the end after the review you made those calls and did the same thing s full report where those get lost, rather than surfacing them as individual asks. At the end I had to prompt you to ask for the approval." "The guiding principle should be ask or show small in context digestible pieces of information so the user can make a decision." "Step 7 show the draft can be fine, if all else is already settled." "This should happen now so the refinement works ok."

The changes the user agreed to in #22781, to `extensions/backlog/skills/refine-task/SKILL.md`:
0. A guiding rule at the top: ask or show small, in-context pieces the user can decide on. One subject per ask. Each ask holds what it is about, why it matters, the options with their trade-offs, and the pick. Show the full draft only when every question is settled.
1. Step 1: before each question, check that the task, the code or the conversation does not answer it. Check the premise of a question first.
2. Step 2: do not play back decisions the user closed; cite them in the draft. Ask each own proposal as its own question. Replace the 200-word playback that ends with "what is wrong or missing".
3. Step 3: the cut question says that it is about how this task's work goes into the ledger.
4. Step 4: when the scope grows at any step, stop, say so in its own message, and ask the size as its own question.
5. Step 5: a decision is `user` only when the user closed it. A mechanism chosen under a user decision is its own `call` line. `call` is only for process steps and facts that the code answers. A decision that changes what gets built is never a `call`.
6. Step 6: each review finding that changes what gets built goes to the user as its own question, one at a time. A finding the code answers goes into the draft with its source. A review that grows the scope goes back to Step 4.
7. Step 7: show the draft only when no question is open and no call is unseen by the user, and ask the approval in the same turn.
8. New rule: say a corrected earlier finding in its own short message before the draft. Ask an unanswered earlier question again; do not close it with a call.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Commit ecf4b178 on ulti-agent-main in /repo/src (not pushed) changes extensions/backlog/skills/refine-task/SKILL.md only, with the nine changes the user agreed to in #22781: the rule for every ask (one subject, in context), a premise check in Step 1, no playback of closed decisions in Step 2, the cut question names its subject in Step 3, a stop on scope growth in Step 4 and Step 6, `call` only for process steps and facts from the code in Step 5 and Step 6, the draft only when nothing is open and the approval in the same turn in Step 7, and two rules (say a wrong finding; ask an unanswered question again). Three signal rows added. Evidence: the diff was read in full; no code or test references the skill text. DoD 1 is not checked: no repository check covers Markdown (vp check excludes it). /opt/ultimate is the same file (same inode), so the running host uses the new text.
<!-- SECTION:FINAL_SUMMARY:END -->

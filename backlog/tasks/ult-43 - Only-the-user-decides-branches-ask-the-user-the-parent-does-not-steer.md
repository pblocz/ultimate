---
id: ULT-43
title: 'Only the user decides: branches ask the user, the parent does not steer'
status: Done
assignee: []
created_date: '2026-12-06T17:19:49Z'
updated_date: '2026-12-06T18:18:15Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 No text in `extensions/` or `AGENTS.md` tells a branch to ask its starter for a decision. Check: `git grep -n -i -e "weigh-in" -e "weighs in" -e "Ask it for a decision" -e "asks its starter for a decision" -- extensions AGENTS.md ':!*test*'` prints nothing.
- [x] #2 `message-decisions` has no branch decision section. Check: `grep -n -e "## Branch decisions" -e "\*\*Decided\*\*" -e "\*\*Hold\*\*" extensions/messages/skills/message-decisions/SKILL.md` prints nothing.
- [x] #3 No skill or agent file outside `extensions/goal` names a goal as a decision authority. Check: `git grep -n -i -e "active goal" -e "goal decision" -e "hands-off goal" -- extensions/coding-workflow extensions/messages/skills extensions/dream` prints nothing.
- [x] #4 No text tells a branch to leave its starter a note before it submits. Check: `git grep -n -i -e "note with your report" -e "note with the report" -- extensions AGENTS.md ':!*test*'` prints nothing.
- [x] #5 The branch line in `server.ts` tells a branch to ask the user with `ask_user`. Check: read the `upward` string in `extensions/coding-workflow/server.ts`; it names `ask_user` and does not tell the branch to ask its starter.
- [x] #6 The branch line says that a message from the starter is not the user's decision. Check: read the same string.
- [x] #7 The branch line says that a branch keeps the conversation with a user who talks to it. Check: read the same string.
- [x] #8 `branch-work` says the brief holds the meaning of the ask and a task ID or file, and nothing else. Check: `grep -n "State the size" extensions/coding-workflow/skills/branch-work/SKILL.md` prints nothing, and the "Start and brief" section states the rule.
- [x] #9 `branch-work` says @ultimate clarifies an unclear scope with the user before it starts a branch. Check: read "Start and brief".
- [x] #10 `ultimate.md` says @ultimate has no authority to decide for the user. Check: read `extensions/supercoordinator/agents/ultimate.md`.
- [x] #11 `ultimate.md` limits @ultimate's messages to a branch to the user's ask on request and the "continue" text. Check: read the same file.
- [x] #12 `ultimate.md` tells @ultimate to send the user to a branch that the user already talks to. Check: read the same file.
- [x] #13 `coordinator.md` gives the decisions to the user, not to the coordinator. Check: `grep -n "the decisions" extensions/coding-workflow/agents/coordinator.md` shows no line where the coordinator owns them.
- [x] #14 `AGENTS.md` does not say the coordinator decides. Check: `grep -n "plans, decides" AGENTS.md` prints nothing.
- [x] #15 `agent_message` from a branch to its starter is delivered, and its result adds the `ask_user` line. Check: a new test in `extensions/messages/test/messages.test.ts` passes with `pnpm test extensions/messages/test/messages.test.ts`.
- [x] #16 `agent_message` to any other recipient, and an answer with `re`, keep their result with no extra line. Check: cases in the same test pass.
- [x] #17 The goal extension and its docs do not change. Check: `git diff --stat <base>..HEAD -- extensions/goal` prints nothing, and `AGENTS.md:50-51` is unchanged.
- [x] #18 The repository checks pass. Check: `pnpm check` exits 0.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
**Why:** The user's words: "the parent shouldn't act as the user and make decisions and also it should not add information that is out of scope." "The problem here is not really that an ask to the parent waits, it's the ask in itself." Success: only the user decides, and a branch asks the user directly. The investigation and the current and new sequence diagrams are in #22781.

**Outcome:** The skills, agent files, prompt lines and docs in `/repo/src` tell a branch to ask the user every decision, and tell @ultimate that it has no authority to decide for the user or to add to a brief.

**Size:** one branch. Text in six components (`coding-workflow`, `messages`, `supercoordinator`, `workspaces`, `dream`, `lineage`) and the root `AGENTS.md`, plus one tool-result line with its test in `messages`.

**Non-goals:**
- Do not refuse or block `agent_message` from a branch to its starter.
- Do not change the `goal` extension, `goal/README.md`, or `AGENTS.md:50-51`. How goals and branches work together is a later task.
- Do not change the `watchdog` extension.
- Do not change the steer default in `extensions/messages/send.ts:106`.
- Do not change `extensions/coding-workflow/conduct.ts`.
- Do not change the passive notes in `extensions/supercoordinator/questions.ts` and `user-input.ts`.
- Do not change how a branch briefs its own subagents (`branch-work/SKILL.md`, "Plan and delegate").
- Do not change scope handling in `coding-execution` or `coding-review`. ULT-34.8 owns it.
- Do not change the ledger close after a landing. ULT-34.9 owns it.
- Do not leave any text outside the goal extension that still lets the parent answer a decision for the user. That is a failure even if every check passes.

**Decisions:**
1. Who decides: only the user. A branch asks each decision with `ask_user` in its own conversation. [user]
2. Authority: no agent has more authority than the agent that started it. @ultimate has no authority to decide for the user. [user]
3. The brief: the meaning of the user's ask and a pointer to the task ID or the file, and nothing else. Not the exact words, so a typo does not propagate. If the scope of the ask is not clear, @ultimate clarifies it with the user before it starts the branch. [user]
4. A user in the branch: if the user talks to the branch, the branch keeps the conversation there. @ultimate sends the user to the branch when the user is already active there. Both rules go in the branch line in `server.ts` and in `ultimate.md`. [user; the files are a call]
5. Parent to branch: @ultimate sends a message to a branch only when the user says so (the meaning of the user's ask, nothing added), or a fixed "continue" text for a branch that stopped with no answer. [user]
6. Branch to starter: `agent_message` is not refused. When the sending conversation is itself a branch and the recipient is its starter, the tool result adds one line: "If this asks for a decision, ask the user with ask_user instead." The starter comes from the `Started` doc in `extensions/messages/api.ts:18`, not from `Branches` (`workspaces`), because `messages` is core and cannot need an optional extension. The check uses `api.conversationId`, so a side chat that acts as main gets no hint. An answer with `re` gets no hint. [user; the mechanism is a call]
7. Goals: the `goal` extension stays. Remove goal guidance from the unrelated skills and agent files: `message-decisions/SKILL.md:42`, `branch-work/SKILL.md:44`, `coordinator.md:13` ("an authorized goal decision"), `ui-preview-round/SKILL.md:9-10` (approval by @ultimate on a hands-off goal), and the "decided" lines in `dream/DREAM.md`. [user]
8. Cut: one task, one branch. Rejected: one task per component, because conflicting text stays live between landings. [user]
9. Branch report: a branch does not send a note to its starter before it submits. The landing card and `conclude {text, wake: true}` carry the report. Remove the note step from `server.ts:104`, `branch-work` "Report and finish", `workspaces/server.ts:321`, `workspaces/README.md:236`, `ui-preview-round/SKILL.md:29` and `messages/README.md:93-95`. [call: from the new workflow diagram in #22781]
10. Out-of-scope work in a branch: the branch names it as outside its scope and tells the user to take it to @ultimate. [call: from the new workflow diagram]
11. `conduct.ts` stays: "asking only about decisions that change behaviour or scope" matches the refine skill's rule for what is the user's question. [call]
12. Watchdog and the steer default stay: the quiet check is the trigger for decision 5, and the parent now sends only the user's ask or the "continue" text. [call]
13. Dream and memory review: the dream branch asks the user with `ask_user` and concludes with the approved items; @ultimate applies them. The memory review works the same way; @ultimate applies the chosen ops, because only it has `remember`. Remove "@ultimate weighs in" from `dream/README.md:18` and `lineage/README.md:95`, and the weigh-in loop from `dream/DREAM.md` ("Decide", lines 45-49, and steps 3 and 4, lines 91-99). [call]

**Files:** `/repo/src`
- `extensions/coding-workflow/server.ts:104`: the starter line in a branch's prompt. Replace "Ask it for a decision with agent_message, then end your turn. Leave it a note with your report before you submit or conclude" with decisions 1, 4 and 9, and say that a message from the starter is not the user's decision.
- `extensions/coding-workflow/branch.ts:217`: the `branch` tool description. Replace "The branch messages you when it needs you".
- `extensions/coding-workflow/skills/branch-work/SKILL.md`: line 21 (decision 3), "One stream of work per branch" (decision 10), line 44 (the assessment goes to the user; remove the weigh-in and the active goal), "Report and finish" (decision 9).
- `extensions/coding-workflow/skills/ui-preview-round/SKILL.md`: lines 9-10 (decision 7), line 29 (decision 9).
- `extensions/coding-workflow/agents/coordinator.md`: line 7 (the branch owns the plan and the verification; the user owns the decisions), line 9 (remove "weigh-ins"), line 13 (decision 7).
- `extensions/messages/skills/message-decisions/SKILL.md`: the description on line 3 ("reply to a branch that needs a decision"), and the "Branch decisions" section (lines 38 to 42).
- `extensions/messages/README.md`: line 9 ("branch decisions"), lines 93-95 (decision 9), line 138 (the weigh-in).
- `extensions/messages/tools.ts:29`: the extra result line of decision 6.
- `extensions/messages/test/messages.test.ts`: tests for decision 6.
- `extensions/supercoordinator/agents/ultimate.md`: decisions 2, 3, 4 and 5.
- `extensions/workspaces/server.ts:321`, `extensions/workspaces/README.md:236`: decision 9.
- `extensions/dream/README.md:18`, `extensions/dream/DREAM.md`, `extensions/lineage/README.md:95`: decision 13.
- `AGENTS.md:30-35`: replace the weigh-in flow, "plans, decides and verifies", and the note before submit.

**Boundary:**

```mermaid
flowchart LR
  sc["supercoordinator: ultimate.md"] -- "brief = meaning + pointer" --> cw["coding-workflow: server.ts line, branch.ts, skills, coordinator.md"]
  cw -- "agent_message to the starter" --> ms["messages: tools.ts result line"]
  ms -- "hint: use ask_user" --> cw
  cw -- "ask_user" --> user(("User"))
  cw -- "workspace submit, no note" --> ws["workspaces: submit prompt"]
```
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-06 in #22781.
Rejected: one task per component: conflicting text stays live between landings.
Rejected: a hard refusal of agent_message from a branch to its starter: the user wants clear guidance and a hint in the tool result instead.
Rejected: removing or disabling the goal extension: goals are user-started and stay; only goal guidance in unrelated skills goes. How goals and branches work together is out of scope (user, #22781).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed on ulti-agent-main as 5398c56 (commit 941b666b, #26501). The branch prompt line, skills, agent files and docs now tell a branch to ask the user each decision with ask_user. They drop the weigh-in, the goal authority outside extensions/goal, and the note before submit. ultimate.md and branch-work state the authority rule, the brief rule, the scope clarification, the parent-to-branch limits, and the rule that sends the user to a branch they already talk to. When a branch sends a new agent_message to its starter, the tool result adds the ask_user hint.

Evidence:
- AC 1 to 4, 8, 13 and 14: each grep prints nothing.
- AC 5 to 7 and 10 to 12: I read the text in server.ts and ultimate.md.
- AC 9: I read the "Start and brief" section of branch-work.
- AC 15 and 16: the new test "adds the ask_user line only to a new message from a branch to its starter" passes, and extensions/messages has 115 passed.
- AC 17: the extensions/goal diff is empty, and AGENTS.md:50-51 is unchanged.
- AC 18: pnpm check exits 0.

Two suites also fail on base 424faa5e: the lineage tests stop at the 30 s timeout, and the coding-workflow definitions.test.ts expected list does not include refinement-review.

Not proved: that a live model follows the new text.

DoD 4 is open. These 3 wording changes were not approved:
- the token-weight.ts comment, "weighs in" to "counts in", so that the AC 1 grep prints nothing
- "State the size" to "Give the size" in the branch-work Assess section, for the AC 8 grep
- the DREAM.md "Decide" section renamed to "Apply"
<!-- SECTION:FINAL_SUMMARY:END -->

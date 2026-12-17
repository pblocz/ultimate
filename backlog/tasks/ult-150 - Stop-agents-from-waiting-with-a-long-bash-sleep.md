---
id: ULT-150
title: Stop agents from waiting with a long bash sleep
status: Done
assignee: []
created_date: '2026-12-17T14:56:39Z'
updated_date: '2026-12-17T16:13:36Z'
labels:
  - tools
  - prompt
milestone: m-4
dependencies: []
type: enhancement
ordinal: 183000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I can see agents doing sleep 240; tail -2 /dev/null; action or similar. They basically start a process and instead of waiting or running a process with a poll to check a condition more granularly they just do this. Can you check if pi-subagents for example or claude has some guidance we are missing on how to build the processed and the waits."

Findings in #10153:
- The prompt's bash line (`extensions/prompt/server.ts`) tells an agent how long a sleep may be ("keep each sleep at 30 s or less per check"). It does not say that a sleep is the wrong way to wait, and it gives no rule by case.
- The codemode note says "or pause with a bash sleep".
- pi-subagents 0.90.0: "Do not sleep, poll, or call bg_wait for ordinary children", because completion wakes the session.
- Claude Code 2.1.351 (read from the installed binary): "Do not sleep between commands that can run immediately", "If you must poll an external process, use a check command rather than sleeping first", and its Bash tool refuses a command that starts with `sleep N` when N is 25 s or more: "To wait for a condition, use Monitor with an until-loop (e.g. `until <check>; do sleep 2; done`). To wait for a command you started, use run_in_background: true. Do not chain shorter sleeps to work around this block."

Related: ULT-115 (Let an agent wait on a background process with one call) added `process wait`; its decision 4 kept the bash `interruptible` text as it was.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A bash call whose command holds a sleep of 25 s or more fails before it runs, with the refusal message. Check: one fast test over the registered bash tool, through the code that holds the check, with a fake shell: `sleep 240; tail -2 log`, `npm run dev & sleep 60; curl localhost`, `sleep 4m`, `sleep infinity` and `sleep 25` each fail with the message, and the fake shell gets no call.
- [x] #2 The refusal also applies to a call with `interruptible: true` and a `timeout`. Check: the same fast test: `sleep 300` with `interruptible: true` and `timeout: 900` fails with the message, and the fake shell gets no call.
- [x] #3 For an agent without the `process` tool, the message holds the poll sentence and not the process sentence. Check: the same fast test, with a fake agent whose tools are `bash` only: the message holds `until <check>; do sleep 2; done` and does not hold `process wait`.
- [x] #4 A command with a short sleep, a poll loop or a quoted sleep runs as before. Check: one fast regression test through the same code, which also passes on the base revision: `sleep 5; curl localhost`, `until test -f done; do sleep 2; done`, `sleep 24`, `cat sleep.log`, `tool --sleep 300`, `rg -n "sleep 30" src` and `git commit -m "wait with sleep 60"` each reach the fake shell unchanged.
- [x] #5 The prompt's bash line tells an agent to poll a condition with an until loop and a short sleep, with `interruptible: true` and a timeout, and it holds no sleep length advice. Check: one fast test in `extensions/prompt/` renders the tools section for an agent with `bash`: it holds the until-loop sentence and does not hold "keep each sleep at 30 s".
- [x] #6 The codemode note does not offer a bash sleep as a pause. Check: one fast test in `extensions/codemode/` renders the note with and without the `process` tool: neither text holds "pause with a bash sleep" or "wait with a bash sleep", and both hold "poll a condition in an interruptible bash call with a short sleep".
- [x] #7 The `coding-tools` README explains the refusal: the 25 s limit, where in the command the check looks, the message, and why the tool refuses instead of only advising. Check: read `extensions/coding-tools/README.md`.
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

Agents wait for work with a long fixed sleep in bash, such as `sleep 240; tail -2 log`, or `npm run dev & sleep 60; curl …`. The call blocks for the whole time, also when the work ended early or failed at once. The prompt's bash line makes this worse: it tells an agent how long to sleep ("keep each sleep at 30 s or less per check"), and the codemode note offers "pause with a bash sleep".

**Why:** the user's words: "They basically start a process and instead of waiting or running a process with a poll to check a condition more granularly they just do this." Success: an agent that waits for its own command uses `process wait`, an agent that waits for a condition polls it in short steps, and a long sleep does not run.

### Outcome

The bash tool refuses a command that holds a sleep of 25 s or more, with a message that names the right way to wait, and the guidance that agents read names these ways instead of a sleep length.

### Approach

The bash tool in `coding-tools` already refuses an `interruptible` command that changes things, before the command runs. The new check also refuses before the command runs: a `sleep` of 25 s or more in a command position fails the call with this message:

`Refused: this command waits with sleep <N>. To wait for a command you start, run it with the process tool, then use process wait. To wait for a condition, poll it in one interruptible bash call with a short sleep and a timeout, such as: until <check>; do sleep 2; done`

For an agent without the `process` tool, the message leaves out the sentence about the process tool. The codemode note already makes the same split.

The text changes follow "Text that models read" in `docs/architecture/patterns.md`: they state what to do, and they remove the sleep advice instead of adding a prohibition.

- The prompt's bash line: "To wait for a condition (CI, a deploy, a server or a file appearing), poll it in one call with a short sleep, such as until <check>; do sleep 2; done, with interruptible: true and a timeout, so it ends when the condition holds or a steering message arrives. Never wait in the same call as a command that changes things." The 25 s limit is not in this line: the refusal message states it, and a sentence about how a tool works belongs to the extension that owns the tool (`patterns.md`, "Text that models read").
- The codemode note with the process tool: "start a long command with the process tool and wait on it there, or poll a condition in an interruptible bash call with a short sleep." Without it: "poll a condition in an interruptible bash call with a short sleep."

The sources: Claude Code 2.1.351 refuses a bash command that starts with `sleep N` when N is 25 s or more, and its message names an until loop and a background run. pi-subagents 0.90.0 says "Do not sleep, poll, or call bg_wait for ordinary children".

### Scope

**Size:** one branch.

Existing tests run `sleep 30` through the bash tool and expect the call to stay open: two fast tests in `extensions/codemode/test/codemode.test.ts` and three e2e tests in `extensions/coding-tools/test/e2e/bash-interrupt.test.ts`. The refusal makes them fail, so they need a shorter sleep.

**Non-goals:**
- Do not detect other waits: `Start-Sleep`, `timeout N`, `read -t`, `watch`, or a sleep inside a script that bash runs, such as `python -c "time.sleep(60)"`.
- Do not add a flag that allows a long sleep. A real fixed wait runs as `process run` with `sleep`, then `process wait`.
- Do not change the process tool, its description or its prompt line. They already say to wait instead of sleeping.
- Do not move the bash line from the prompt extension to `coding-tools`.
- Do not change the subagent or branch guidance. The subagent tool already says that a background answer wakes the conversation.

**Files:** the Ultimate repository (`src/`).
- `extensions/coding-tools/`: the sleep check, the refusal, and the README paragraph.
- `extensions/prompt/server.ts`: the bash line.
- `extensions/codemode/server.ts`: the codemode note.

**Related tasks:**
- ULT-115 Let an agent wait on a background process with one call (Done): added `process wait`. Its decision 4 kept the bash `interruptible` text; this task replaces that decision.

### Decisions

1. ULT-150 changes the guidance text and adds a refusal in bash, not only one of the two. [user]

### Choices I made

- The limit is 25 s, the same as Claude Code: a short sleep before a check and a 2 s poll step still run.
- The check finds a `sleep` in any command position, not only at the start: at the start, or after `;`, `&`, `|`, `(`, a newline, `do` or `then`. The pattern "start something, then sleep" puts the sleep after the start.
- A `sleep` inside quotes or a heredoc does not count: a search for `"sleep 30"` or a commit message that names a sleep does not wait.
- A duration with a unit counts in seconds (`4m` is 240 s), and `sleep infinity` counts as long: both wait as long as `sleep 240` or longer.
- The refusal applies with `interruptible: true` and with a `timeout` too: an interruptible call is for a poll, and a poll needs no long sleep.
- The message names both ways to wait, so that the agent's next call is the right one. It names the process tool only when the agent has it, because some agents, such as `reviewer` and `landing-audit`, have `bash` and no `process`.
- The general rule "refuse a misuse that guidance did not stop, and name the right call" stays out of `patterns.md` in this task: the README holds the reason for this refusal.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #10153. User decision: ULT-150 changes the text and adds a refusal in bash. The guidance for bash, process and codemode says what to use in each case. The bash tool refuses a command with a long sleep, and its message names `process wait` and an `until` loop. This replaces the ULT-115 decision 4 that kept the bash `interruptible` text as it was. Source: the answer to the scope card in #10153.

Refinement in progress, #10153. Refinement review (refinement-review agent), each finding with its result:
- E1, the fake-shell test in coding-tools.test.ts wraps only the timeout wrapper, so it does not reach a check in bashTool.execute: Fixed (draft fix). Criteria 1 to 4 now require the test to run through the code that holds the check. The placement is left to the implementer.
- E2, `sleep infinity` had no check: Fixed (draft fix). Added to criterion 1.
- D1, the prompt sentence "bash refuses a sleep of 25 s or more" conflicts with patterns.md "A sentence about how a tool works belongs to the extension that owns the tool": Fixed (draft fix). The sentence is removed; the refusal message states the limit.
- D2, a general rule "refuse a misuse that guidance did not stop" has no design document: No change. The coding-tools README holds the reason for this refusal (criterion 7). A patterns.md entry is a decision outside this task; it goes in the final report as a proposal.
- G1, existing tests run `sleep 30` through bash (codemode.test.ts:719 and :918, e2e bash-interrupt.test.ts:95, :111, :129): Fixed (draft fix). One Scope line names them as a trap. Tests that serve the task need no Files entry (refine-task Step 5).
- G2, a sleep inside quotes, a heredoc or a search pattern would be refused: Fixed (draft fix). The check counts only a sleep in a command position. Criterion 4 adds `rg -n "sleep 30" src` and `git commit -m "wait with sleep 60"`.
- G3, the message names the process tool to agents without it (reviewer, refinement-review, landing-audit): Fixed (draft fix). Answered by the code: ToolExecutionApi.agent(context) gives the agent's tools. The message leaves out the process sentence then, as the codemode note does (codemode/server.ts:726-728). New criterion 3.
- T1, the Approach sentence that decided where the check goes: Fixed (draft fix). Removed.

Approved by the user on 2026-12-17 in #10153, with "Approve and implement here".
Rejected: text only: agents can still run a long sleep, and text alone already failed (agents ignore the 30 s limit).
Rejected: refusal only: the guidance would still advise a 30 s sleep.
Refinement review (refinement-review agent): 8 findings.
- E1 the fake-shell seam does not reach the check: Fixed, criteria 1 to 4 require a test through the code that holds the check.
- E2 sleep infinity unchecked: Fixed, criterion 1.
- D1 prompt sentence about the 25 s limit conflicts with patterns.md "a sentence about how a tool works belongs to the extension that owns the tool": Fixed, sentence removed from the Approach; the refusal message states the limit.
- D2 no design document for the general refusal rule: No change, the coding-tools README holds the reason (criterion 7); a patterns.md entry is a separate proposal.
- G1 existing tests use sleep 30 through bash: Fixed, Scope names them.
- G2 quoted sleep would be refused: Fixed, only a command position counts; criterion 4.
- G3 message names process to agents without it: Fixed, api.agent(context) gives the tools; criterion 3.
- T1 Approach sentence decided placement: Fixed, removed.
Milestone set to "Improvements to tools" with the approval.

#10153: user decision: implement ULT-150 in a separate implementation branch. "Approve and implement here" could not work, because #10153 has no worktree (`workspace: null`), so it cannot `workspace submit` and the landing audit cannot run. The status goes back to To implement. #10153 changed no code.

Implementation, #12274. Commits 4ca1f123 to 6bd425f9 on top of 5bb21d3e.

Divergence: the refusal message adds ", and bash refuses a sleep of 25 s or more" after the sleep it names. Refinement note D1 asks that the message state the limit. The check also treats a backtick and a `NAME=value` prefix as command positions (review P3-1); the README names the forms that it does not check (wrappers, a path to sleep, several short sleeps, `$((1<<3))` before a sleep).

Evidence: `pnpm exec vp check` and `node scripts/deps.ts` pass. `pnpm test extensions/coding-tools/test/ extensions/prompt extensions/codemode/test/codemode.test.ts` passes. `pnpm test:e2e extensions/coding-tools/` passes (8 tests) after lowering the three `sleep 30` calls to `sleep 20`. Criterion 4 test: run on the base `server.ts` (`git show 5bb21d3e:extensions/coding-tools/server.ts`), `-t "as before"`: 1 passed. Mutation run on the changed ranges (long-sleep.ts, server.ts 46-59 and 195-204; tests coding-tools.test.ts and long-sleep.test.ts): 92%, 100% in server.ts. The survivors were each applied by hand and accepted as equivalent: close and next `<= 0`, `i <= command.length` past a comment, `false` on the last heredoc line, and the static constants `keywords` and `unit` (removing `'while'` fails the test).

Review (reviewer agent), range 5bb21d3e..6bd425f9 in three rounds:
- Round 1 NEEDS CHANGES: P2-1 no base-revision run of the criterion 4 test: Fixed, run recorded above. P2-2 equivalent mutants without exact location and hand run: Fixed. P3-1 backtick and assignment prefix: Fixed. P3-2 exact message assertion: Fixed (`toThrow(new Error(...))`). P3-3 e2e run before last source change: Fixed, e2e rerun.
- Round 2 NEEDS CHANGES: P2-A four mutants wrongly called equivalent (backslash in a word, `<<A` one-letter delimiter, `sleep 30s<<<x`): Fixed, tests added. P3-A quoted assignment value: Fixed.
- Round 3 NEEDS CHANGES: P2-A the three 52:36 mutants are not equivalent (`sleep 60 "\`): Fixed in 6bd425f9, the new test fails with the `true` mutant applied by hand. P3-A a quoted `FOO=1` word counts as an assignment: no change, documented in the comment at long-sleep.ts:4; bash fails that command anyway.
No finding is open.

Review follow-up 3, reviewer #13066, range 51023e6a..6bd425f9 (the submitted tip): APPROVED. P2-A the three 52:36 mutants: Fixed, the new test kills them. P3-A quoted assignment word: Fixed, documented at long-sleep.ts:4. No finding is open. The reviewed ranges are now 5bb21d3e..6bd425f9. The earlier rounds were reviewer conversations with the labels "review ULT-150", "re-review ULT-150" and "re-review 2 ULT-150" in #12274.

Landing check failed once: seven tests in test/ (agent-core, conversation-configuration, ordinary-definition) failed because the agent-core fixture copies a fixed list of facet files per extension (test/agent-core-fixture.ts), so coding-tools loaded without long-sleep.ts. Fixed in the last commit by adding 'long-sleep' to that list. Full `pnpm test` passes (357 files, 2402 tests). That commit changes one test fixture line after the review of 6bd425f9 and is not reviewed separately.

Review follow-up 4, reviewer #13430, range 6bd425f9..f1bd7e89 (the submitted tip): APPROVED. The one commit adds 'long-sleep' to the coding-tools facet list in test/agent-core-fixture.ts; the reviewer found no other fixed file list that needs it and no finding at P0 to P3. This replaces the earlier note that the commit is not reviewed separately. The reviewed ranges now run from 5bb21d3e to f1bd7e89.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T16:00:01Z

---

Landing audit #13005 checked 6bd425f: blocked.
- Criterion 1: met. coding-tools.test.ts runs the registered bash tool over a fake shell. Each listed command, including sleep 240, sleep 4m, sleep infinity and sleep 25, is refused and the shell gets no call. The check is in bashTool.execute in server.ts.
- Criterion 2: met. The same test refuses `sleep 300` with interruptible: true and timeout: 900, and asserts exec was not called.
- Criterion 3: met. The test 'names the process tool in the refusal only to an agent that has it' uses an agent with bash only. It asserts the exact message with the until poll sentence and no process wait sentence.
- Criterion 4: met. The 'as before' test passes all seven listed commands plus three more through the fake shell unchanged. The notes record a run of it on the base server.ts, with 1 passed.
- Criterion 5: met. prompt/server.ts holds the until-loop sentence with interruptible: true and a timeout. tools-section.test.ts asserts it and asserts the absence of 'keep each sleep at 30 s'.
- Criterion 6: met. The codemode test renders the note with and without the process tool. It asserts the poll sentence and the absence of 'pause with a bash sleep' and 'wait with a bash sleep'.
- Criterion 7: met. extensions/coding-tools/README.md states the 25 s limit, the command positions the check reads, the refusal message, and why the tool refuses instead of only advising.
- Criterion 8: unmet. The Review section gives no reviewer conversation number. The round 3 finding P2-A is 'Fixed in 6bd425f9', which is the submitted tip and changes long-sleep.ts and long-sleep.test.ts. No Review follow-up section records a review of that commit, so the reviewed ranges do not end at the tip. Commit 6bd425f9 follows the last review finding.

---

author: landing-audit
created: 2026-12-17T16:09:03Z

---

Landing audit #13005 checked f1bd7e8: blocked.
- Criterion 1: met. Audit #13005 checked 6bd425f9, and my earlier verdict in this conversation covered it. The commit f1bd7e89 changes only one line in test/agent-core-fixture.ts, so it changes neither the check nor its test.
- Criterion 2: met. Audit #13005 checked 6bd425f9. The commit f1bd7e89 changes only the agent-core fixture list, so the interruptible refusal test and the check are unchanged.
- Criterion 3: met. Audit #13005 checked 6bd425f9. The commit f1bd7e89 changes only the agent-core fixture list, so the message test and the message are unchanged.
- Criterion 4: met. Audit #13005 checked 6bd425f9. The commit f1bd7e89 changes only the agent-core fixture list, so the regression test and the base-revision run in the notes still hold.
- Criterion 5: met. Audit #13005 checked 6bd425f9. The commit f1bd7e89 does not touch extensions/prompt/.
- Criterion 6: met. Audit #13005 checked 6bd425f9. The commit f1bd7e89 does not touch extensions/codemode/.
- Criterion 7: met. Audit #13005 checked 6bd425f9. The commit f1bd7e89 does not touch extensions/coding-tools/README.md.
- Criterion 8: unmet. The last Review follow-up (#13066) covers 51023e6a..6bd425f9. The submitted tip f1bd7e89 follows it and changes test/agent-core-fixture.ts. The task notes say the commit 'is not reviewed separately', and they hold no review of it and no user decision. A user decision cannot meet the review criterion without the review.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as fa22513a04a70da87b44c0754fd8b34e17703922 on ulti-agent-main (#4903), 9 commits.

The bash tool now refuses a command that holds a sleep of 25 s or more in a command position, before the command reaches the shell. The refusal also applies with interruptible and a timeout. The message names process wait only to agents that have the process tool, and it names an until poll for a condition. The prompt's bash line and the codemode note tell agents to poll a condition with a short sleep and give no sleep length. The README explains the limit, the positions checked, the message and the reason for refusing. The task notes record passing tests, check, deps and e2e runs, a mutation run, and a full pnpm test run of 357 files after the fixture fix. A recorded code review covers the submitted tip. Limits that remain: the check does not look for wrappers, a path to sleep, several short sleeps in a row, or sleeps inside scripts, and the README lists these.
<!-- SECTION:FINAL_SUMMARY:END -->

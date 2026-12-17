---
id: ULT-150
title: Stop agents from waiting with a long bash sleep
status: To refine
assignee: []
created_date: '2026-12-17T14:56:39Z'
updated_date: '2026-12-17T15:30:49Z'
labels:
  - tools
  - prompt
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->

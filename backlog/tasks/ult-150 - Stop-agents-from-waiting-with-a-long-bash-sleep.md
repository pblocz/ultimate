---
id: ULT-150
title: Stop agents from waiting with a long bash sleep
status: To refine
assignee: []
created_date: '2026-12-17T14:56:39Z'
updated_date: '2026-12-17T15:25:00Z'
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
<!-- SECTION:NOTES:END -->

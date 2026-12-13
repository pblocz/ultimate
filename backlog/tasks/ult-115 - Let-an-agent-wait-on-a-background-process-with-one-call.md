---
id: ULT-115
title: Let an agent wait on a background process with one call
status: To refine
assignee: []
created_date: '2026-12-13T17:42:15Z'
updated_date: '2026-12-13T18:23:34Z'
labels:
  - tools
milestone: m-4
dependencies: []
priority: medium
ordinal: 141000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "we added recently a background process extension to run things on the background. It's working fine, but I can see that agents are not using the wait command for it and just do a slip."

The review found that the `process` tool has no `wait` operation, so an agent that starts a long command has no call that blocks: it waits with a `bash` sleep and then polls `status`. The user chose to add `wait` to the `process` tool. The details are decided in the refinement of this task.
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
Refinement in progress, #187262. Scope decision (user, message 2066): add the `wait` operation and fix the text that tells agents to sleep. That text is the `process` tool description and `extensions/processes/README.md`, one `process` line in the tool list of `extensions/prompt/server.ts`, and the codemode note in `extensions/codemode/server.ts` that says "wait with a bash sleep". The bash `interruptible` text stays, because it still covers a command that bash runs itself. Reason: the review of the origin conversation found that the agent follows the only wait rule that it reads.

Refinement in progress, #187262. Cap decision (user, message 2072): one `wait` call blocks for at most 600 s, the same ceiling as the bash tripwire, and an optional `timeout` in seconds overrides it. When the cap passes, the process keeps running and the result gives its record with the last output and a line that it is still running, so the agent calls `wait` again. The user also asked that a wait call be interruptible by the user, as a running bash command is (the cancel control on its card).
<!-- SECTION:NOTES:END -->

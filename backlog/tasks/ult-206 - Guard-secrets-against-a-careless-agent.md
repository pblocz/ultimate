---
id: ULT-206
title: Guard secrets against a careless agent
status: To refine
assignee: []
created_date: '2026-12-27T22:22:25Z'
labels:
  - secrets
  - security
  - tools
milestone: m-9
dependencies: []
type: epic
ordinal: 249000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I want to harden secrets to make it impossible for the agent to read it as much as possible. Options are blocking the JSON file, redact values, etc."

Clarified scope, in the user's words: "I do not want to remove features and the way of workings, like sudo. The agent is already in a container that is a sandbox on its own. I already have separate proxy container that injects and handles auth for things like apis that use token in the header, and handle auth outside of it. My goal here is not to fully protect from a malicious agent right now, but to guard against exposing secrets due to a careless agent and redirect behaviour. We have a similar pattern already for some tools or actions where we show a message when it is used incorrectly and guide to the correct way."

Facts checked in conversation #383096:
- The existing pattern: `coding-tools/long-sleep.ts` refuses a bash `sleep` of 25 s or more and names the correct way to wait. `workspaces/server.ts` blocks tool calls with a `beforeTool` hook and a guidance message.
- Pi Durable `ToolHooks` (`pi-durable/dist/harness/types.d.ts`): `beforeTool` can return `{ block: message }`; `afterTool` replaces a result before it is committed, so the stored entry gets the replaced result too.
- Codemode nested calls (`tools.bash`, `tools.read`, `tools.write`) skip `beforeTool` and `afterTool` (`codemode/README.md`). The `afterTool` hook of the codemode call itself still sees its final output.
- Streamed bash output in the UI appears before `afterTool` runs.
- The bash result holds output in its text and in `structuredOutput.output`.
- Tool rows in the trace are `sealed` (no arguments or results); a failed tool call keeps about 300 characters of error text (`server/trace.ts`).
- Values to guard: the values in `~/.ultimate/secrets.json`. Env files resolve `${NAME}` from that store into `process.env` (`lib/env.ts`), so those values are the same. `~/.ultimate/env` has no plain secret now.

Research sources and the option list are in conversation #383096.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

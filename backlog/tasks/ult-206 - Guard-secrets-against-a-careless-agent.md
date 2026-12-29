---
id: ULT-206
title: Guard secrets against a careless agent
status: Done
assignee: []
created_date: '2026-12-27T22:22:25Z'
updated_date: '2026-12-29T10:17:11Z'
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed by the user's decision on 2026-12-28 in #383096. All children are Done.

Landed:
- ULT-206.1 Redact stored secret values in tool results: an `afterTool` hook in `secrets` replaces stored values (raw, base64, base64url, URL-encoded) with `[secret NAME]` in tool results; `server/trace.ts` redacts error text. Landed as f10818b. The trace part needs a host restart.
- ULT-206.5 Turn off the redaction of one secret: per-secret `redacted` field, user-only `redact` action, a switch in the Secrets section. Landed as 2ee02df.
- ULT-206.2 Refuse commands and reads that expose secrets, with guidance: a guard registry in `coding-tools`, filled by `secrets`, refuses `bash`, `process run` and `read` calls against `~/.ultimate/secrets.json`, also in codemode. Landed as 0dc5bc3.
- ULT-206.6 Redact secret values in process output: `processes` redacts the `status` and `output` actions, the `wait` running details and the stored `processes.ended` lines; the switch is renamed "Redact value". Landed as dfbf3d3.

Closed as not needed, not implemented:
- ULT-206.3 Refuse secret values in written files, and ULT-206.4 Refuse secret values in outgoing text: after the redaction and the store guard, an agent has a raw stored value only when the user pastes it into the chat.

Not covered, by the user's decision: the live card of a running `bash` or codemode call (UI only, temporary, not stored raw).
<!-- SECTION:FINAL_SUMMARY:END -->

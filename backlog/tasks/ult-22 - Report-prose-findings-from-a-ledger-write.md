---
id: ULT-22
title: Report prose findings from a ledger write
status: To refine
assignee: []
created_date: '2026-12-06T01:35:03Z'
updated_date: '2026-12-06T16:29:33Z'
labels:
  - tooling
milestone: m-0
dependencies:
  - ULT-18
priority: low
ordinal: 22000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asked for a follow-up to ULT-18: add the reusable prose check to the backlog extension, so a ledger write reports prose findings. Not before ULT-18 is Done (it is), and not until the reuse case is proven.

What the check is: `/workspace/prose-check/` (committed) runs Vale 3.30.0 with House rules and a project vocabulary. It takes a file list or stdin and returns JSON. It is advisory only. An empty object is a clean result; an unavailable checker must be reported as unavailable, never as clean.

Design from branch #10934 (read of `src/extensions/backlog/server.ts`, `refs.ts`, `shared/extension-api.ts`, `shared/events.ts`, `server/events.ts`, `extensions/plan/server.ts`):
- Put the check inside `write()` near line 433. Check only task Markdown from the commit that this call made.
- Read the file content from the ledger checkout that `locate()` returns, not from the agent's worktree, and at the commit, not from a later copy.
- Extend `WriteResult` and append advisory findings in `answer()` near line 478.
- Skip writes that made no commit, and status-only changes.
- Do not widen `touched`: it is the difference between two Git status sets, so it leaves out paths that were already pending. Do not claim those paths passed.
- On a Vale failure or timeout, keep the successful write result and say the check did not run.

Limits that make this harder than a hook: `actions` and `refs.ts` expose only `board`, `task` and `location`, so there is no ledger-write action and no ledger-write event to subscribe to. `hook(ToolTask, { afterTool })` exists in Pi Durable, but `extensions/codemode/README.md` says nested codemode calls bypass it. The `coding-tools.committed` event covers bash commits, not this tool's direct `exec` calls. A real event needs `defineEvent<Data>` in `shared/events.ts`, `host.emit(tx, Event, data)` and `host.react(name, [Event], handler, options?)` in `server/events.ts`, in a separate transaction after the Git write, and it cannot return findings in the original tool result.

Cost: one process per eligible write, plus commit-content reads. Latency is unmeasured.

The condition on this task: add it only after the on-demand check has recorded useful defects that recur across ledger writes, and after the check meets an agreed latency and false-positive limit. The rejected alternative is a new ledger-write event with a reactor, which cannot answer the write call.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

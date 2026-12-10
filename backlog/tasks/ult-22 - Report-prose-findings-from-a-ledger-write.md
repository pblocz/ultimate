---
id: ULT-22
title: Report prose findings from a ledger write
status: To refine
assignee: []
created_date: '2026-12-06T01:35:03Z'
updated_date: '2026-12-09T19:37:40Z'
labels:
  - tooling
milestone: m-0
dependencies:
  - ULT-18
priority: low
ordinal: 22000
complexity: 2
effort: 3
uncertainty: 4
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 985ddc78

Origin: #10084, "commit the prose-checkerm mark the task as done and create a follow up task to integrate with the backlog extension", and "… choose a plan how we can use them … for example, run it when a backlog tool makes changes to a file and return the findings". Created in 601d48f6. Siblings: ULT-18.

Record: type none; no criteria and no plan, 4 unchecked Definition of Done items; no open points in the task.

Estimate: complexity 2, effort 3, uncertainty 4; one branch.
- One owner folder: `extensions/backlog`, with about four files: `server.ts` (`write()` at 615, `answer()` at 674), `refs.ts` (`WriteResult`), a new check module and its test. The unknowns are the precondition and the agreed limits, which do not add files.

Claims tested:
- "`actions` and `refs.ts` expose only `board`, `task` and `location`, so there is no ledger-write action": false. Evidence: `grep -nE '^  \[[A-Za-z]+Action\.name\]' extensions/backlog/server.ts` prints `BoardAction` 413, `TaskAction` 443, `LocationAction` 477, `CreateTaskAction` 483, `ArchiveTaskAction` 504, `AddMilestoneAction` 513, `RemoveMilestoneAction` 521, and `refs.ts:120-126` types the four write actions as `actionRef<…, WriteResult>`. The second half holds: `git grep -n defineEvent -- extensions/backlog` prints nothing, so no ledger-write event exists.
- "add the reusable prose check to the backlog extension, so a ledger write reports prose findings": holds. Evidence: `grep -rni "vale\|prose" --include=*.ts extensions/backlog/ extensions/*/server.ts` prints one unrelated comment at `extensions/voice-live/server.ts:460` and no match in the backlog extension.
- "`hook(ToolTask, { afterTool })` exists in Pi Durable, but `extensions/codemode/README.md` says nested codemode calls bypass it": holds. Evidence: `node_modules/@earendil-works/pi-durable/dist/images/fit.js:86` uses `hook(ToolTask, { afterTool })`; `extensions/codemode/README.md:3` says nested calls "bypass `beforeTool`/`afterTool` hooks".
- "The `coding-tools.committed` event covers bash commits": holds. Evidence: `extensions/coding-tools/refs.ts:19` documents it as "Conversation `conversation` made commit `sha` (full) through the bash tool".
- "Do not widen `touched`: it is the difference between two Git status sets, so it leaves out paths that were already pending": holds. Evidence: `extensions/backlog/server.ts:638-641` takes `before` from `changedPaths` and keeps only paths where `!before.has(path)`.
- "`/workspace/prose-check/` (committed) runs Vale 3.30.0 with House rules and a project vocabulary. It takes a file list or stdin and returns JSON": holds. Evidence: `git -C /repo ls-files data/agents/server/workspace/prose-check` lists `.vale.ini`, `README.md`, `reviewer-rubric.md` and three House rules; `/workspace/prose-check/README.md:3` names Vale 3.30.0, and `:12-13` run `vale --no-global --config=/workspace/prose-check/.vale.ini --no-exit --output=JSON` on a file list and on stdin with `--path=note.md`.
- "`WriteResult`" needs a new field for findings: holds. Evidence: `extensions/backlog/refs.ts:59-70` gives `subject`, `ledger`, `checkout`, `branch`, `commit` and `task` only.
- "Cost: one process per eligible write, plus commit-content reads. Latency is unmeasured": not tested. `which vale` prints nothing, so the check cannot run in this container and its cost is unmeasured here.
- Title: the title claims less, so the task is wider than its name: the description adds a precondition (the reuse case proven, an agreed latency and a false-positive limit) and a rejected design.

Paths checked: `extensions/backlog/server.ts`, `extensions/backlog/refs.ts`, `shared/extension-api.ts`, `shared/events.ts`, `server/events.ts`, `extensions/plan/server.ts`.

Context:
- Today: `write()` (`extensions/backlog/server.ts:615`) runs the CLI, stages only the paths it changed itself, commits them in the ledger's checkout and returns `WriteResult` with the commit; `answer()` (674) prints one line for the model. Nothing in the extension reads the prose of what it wrote.
- The design's line numbers have moved: the description says `write()` near 433 and `answer()` near 478; both are at 615 and 674 in a file of 971 lines.
- ULT-18 (Done, 4/4 criteria checked) leaves this work to this task: "Not included, by decision: no caller, no tool, no hook. The vale binary is not on PATH, so a caller needs it installed first. Integration with the backlog extension is ULT-22."
- Decided: "add it only after the on-demand check has recorded useful defects that recur across ledger writes, and after the check meets an agreed latency and false-positive limit" (description, the condition on this task).
- related: ULT-14, the same files `extensions/backlog/server.ts` and `refs.ts`, a different outcome: editing a task from the board.
- related: ULT-20, `extensions/plan/server.ts`, which this task read as an input to its design.
- Milestone: m-0 Backlog extension; it fits, because ULT-14, ULT-30 and ULT-34.7 in it change the same files.

Suggestions:
- type: `feature`, because the task adds a capability that the extension does not have today, and it has no type.

Questions for the user:
- Has the on-demand check recorded defects that recur across ledger writes?, because the description makes this a condition, and nothing in the ledger or the code shows it.
- What latency and false-positive limit must the check meet?, because the description says "agreed" and records no number.

Not checked: the event and reactor path of a ledger-write event, because no such event exists to run; the behaviour of `vale` on a task file, because `vale` is not installed in this container.
<!-- SECTION:NOTES:END -->

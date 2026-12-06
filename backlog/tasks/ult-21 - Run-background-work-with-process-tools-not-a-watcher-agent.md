---
id: ULT-21
title: Run background work with process tools, not a watcher agent
status: To refine
assignee: []
created_date: '2026-12-05T23:52:42Z'
updated_date: '2026-12-06T16:29:33Z'
labels:
  - automation
  - tools
dependencies: []
priority: medium
ordinal: 21000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create a task to have a mechanism similar to pi-subtasks to have tools for bg_run bg_status bg_kill, etc to run things on the background, or have purely script automation, not the bodged solution right now that created an agent to create a script".

The problem: to run something in the background today, the only route is a script automation, and that route puts an agent in the loop. `extensions/automations/agents/watcher.md` is a `watcher` agent whose only job is to write the `run` script, test it until one line prints FIRE, and repair it when it fails. A watcher copies its model and tools from the caller. So a small background job costs a whole conversation, its context, and its tokens at setup and at every repair.

What exists now, from the code:
- Scripts live in `~/.ultimate/automations/<project>/<id>/` with an executable `run`, `state/`, `output.log` (about 2000 lines / 256 KiB) and `pid`.
- The protocol is stdout: `FIRE` triggers the automation; `DONE [text]` and exit 0 stop it; any other unplanned exit wakes the watcher, and the third failure escalates (`extensions/automations/README.md`, sections on script triggers and script records).
- `automation` has `run`, `runs`, `log`, `abort`, `pause`, `resume`, so inspection and control exist for automations, not for arbitrary processes.
- There is no process tool: `bg_run`, `bg_status`, `bg_kill` and similar appear nowhere in `/repo/src`. `grep -rln "bg_run|bg_status|bg_kill"` returns nothing.

Two directions the user allows, and the task is to pick one or both:
1. Process tools. `bg_run` starts a command and returns an id; `bg_status` returns state, exit code and the tail of the output; `bg_kill` stops it; maybe `bg_list` and `bg_output`. Available to any agent and to codemode, with the process supervised by the server and owned by the conversation. This is the shape the user names from pi-subtasks.
2. Pure script automation. Keep a script as data that the user or the agent writes in one step, with no watcher agent, no per-script conversation, and failure reporting through the automation's own result or log rather than a repair agent.

Points to research before choosing: how the automations supervisor starts, tracks (`pid`) and relaunches scripts today, and whether that supervisor can host general processes; where a `defineTool` surface would live (a new extension, or `extensions/automations`); how a conversation owns and cleans up a process when it concludes or the host restarts; what happens to a process in a worktree or a branch; and whether `interruptible` bash already covers part of the need.

Out of scope until decided: replacing the watcher for its repair behaviour, and any change to prompt automation triggers.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

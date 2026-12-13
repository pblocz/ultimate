---
id: ULT-21
title: Run background work with process tools, not a watcher agent
status: To refine
assignee: []
created_date: '2026-12-05T23:52:42Z'
updated_date: '2026-12-13T11:41:58Z'
labels:
  - automation
  - tools
dependencies: []
priority: medium
ordinal: 21000
complexity: 4
effort: 4
uncertainty: 4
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 0a28f202

Origin: #11229, "create a task to have a mechanism similar to pi-subtasks to have tools for bg_run bg_status bg_kill, etc to run things on the background, or have purely script automation, not the bodged solution right now that created an agent to create a script" (the description already quotes this message). Created in 6767b5f1c. Siblings: none (that commit created only ULT-21).

Record: type none; no criteria and no plan; no numbered open points, but 5 research points and 2 allowed directions in the description.

Estimate: complexity 4, effort 4, uncertainty 4; likely split.
- The smallest plausible change touches extensions/automations (`supervisor.ts`, `server.ts`, `README.md`), `lib/process-group.ts`, and either a new extension for the tool surface or the host's cleanup: three owner folders.

Claims tested:
- "There is no process tool: `bg_run`, `bg_status`, `bg_kill` and similar appear nowhere in `/repo/src`": holds. Evidence: `grep -rn -E 'bg_run|bg_status|bg_kill|bg_list' .` matches only the ULT-21 task file, and the names passed to `defineTool({...})` in `extensions/*/server.ts` are automation, backlog, browser, codemode, compact, debug, goal, instance, mcp, memory, note, notify, plan, remember, restart, screenshot, setup, subagent, todo, voice_*, web_fetch, web_search, workspace.
- "to run something in the background today, the only route is a script automation": false. Evidence: the bash call `nohup sh -c 'sleep 20; echo survived > /tmp/triage-21/marker' >/tmp/triage-21/out.log 2>&1 & echo started` returns `started`, then `pgrep -af 'sleep 20'` still lists the process 3 s later and `/tmp/triage-21/marker` holds `survived` 18 s later, so a command runs on after the call, with no record, status or kill.
- "A watcher copies its model and tools from the caller": false. Evidence: `extensions/automations/agents/watcher.md:2-4` sets `family: tiny` and `tools: [read, write, edit, bash, automation]`, `supervisor.ts:285-288` loads that definition, and `/opt/ultimate/docs/subagents.md:10` lists `watcher` on the tiny family, so model and tools come from the definition file.
- "`automation` has `run`, `runs`, `log`, `abort`, `pause`, `resume`": holds. Evidence: `extensions/automations/server.ts:137-152` lists `run`, `runs`, `log`, `abort`, `pause`, `resume` among its operations.
- "Scripts live in `~/.ultimate/automations/<project>/<id>/` with an executable `run`, `state/`, `output.log` ... and `pid`": holds. Evidence: `extensions/automations/README.md:112` states it, and `find ~/.ultimate/automations` shows `run`, `output.log` and `state` in `workspace-c52ddf65/A3/`.
- "`FIRE` triggers the automation; `DONE [text]` and exit 0 stop it; any other unplanned exit wakes the watcher, and the third failure escalates": holds. Evidence: `extensions/automations/README.md:30-32`.
- "Inspection and control exist for automations, not for arbitrary processes": holds. Evidence: `extensions/automations/server.ts:137-152` holds the automation operations, and the bash tool at `extensions/coding-tools/server.ts:176` runs a command to its end and keeps no handle on it.
- "`extensions/automations/agents/watcher.md` is a `watcher` agent whose only job is to write the `run` script, test it until one line prints FIRE, and repair it when it fails": holds. Evidence: `git ls-files extensions/automations/agents/` returns the file, and its body says "You own one script automation."
- Title: the title claims more than the description or the code shows. It presumes the process-tool direction ("not a watcher agent"), while the description allows both directions and keeps replacing the watcher out of scope.

Paths checked: `extensions/automations/agents/watcher.md`, `extensions/automations/supervisor.ts`, `extensions/automations/server.ts`, `extensions/automations/README.md`, `extensions/coding-tools/server.ts`, `lib/process-group.ts`.

Context:
- Today: `extensions/automations/supervisor.ts` starts a script with `spawnGroup` from `lib/process-group.ts`, records its pid file, holds output until the `Started` event, and stops the process group on pause or restart (`supervisor.ts:359-375`, `505-545`). The bash tool (`extensions/coding-tools/server.ts:176`) runs a command to its end and kills it on a cancel or a steer (`untilStopped`, line 79).
- No task leaves work to this task: MENTIONS is empty.
- related: ULT-59, the automations folder and where a script starts, with a different outcome.
- related: ULT-72, the bash tool card in `extensions/coding-tools`, with a different outcome.
- Milestone: none; m-4 fits, because its title is "Improvements to tools" and it holds ULT-49, ULT-66 and ULT-72, all about agent tools.

Suggestions:
- milestone: m-4 "Improvements to tools", because it holds the tasks about agent tool surfaces (ULT-49, ULT-66, ULT-72) and this task adds one.

Questions for the user:
- Which direction does the task take: process tools, pure script automation, or both, because the description allows both and the title presumes the first?
- Does the `nohup` route through the bash tool already cover part of the need, because a backgrounded command survives the bash call but gives no status, no kill and no owner?

Not checked: I did not read the e2e tests under `extensions/automations/test/`; I did not check how a process would be owned and cleaned up when a conversation concludes or the host restarts; the task holds no acceptance criteria, so there are none to test.

Refinement in progress, #175901. Direction settled by the user: process tools only.

Why the other half is closed before the work starts: commit 2f00f9fa8 ("Make automations a generic trigger and action extension", ULT-95.4) removed extensions/automations/agents/watcher.md, the FIRE/DONE script protocol and the per-script conversation. A background command is now one record: `automation create {name, trigger, action: {kind: 'script', command}}`, then `automation run`, then `runs` for its output and exit code (extensions/automations/README.md, "A fire" and "Commands"). So the "pure script automation" direction the description allowed is delivered, and ULT-21 keeps the process-tool direction.

What the task gains from that: the premise "the only route puts an agent in the loop" no longer holds. The remaining gap is a handle on work started from a conversation. Today bash runs to its end (600 s default tripwire), `nohup cmd &` survives the call with no state, output or kill, and a `script` record needs a trigger (extensions/automations/engine.ts:414, "trigger is required"), so a one-off command needs an invented trigger and adds a row to the Automations panel.

Refinement in progress, #175901. Lifetime settled by the user: a process stops on host close, on restart, and when its conversation concludes (option a of the lifetime card).

What that means, from the code it reuses:
- Host close: stop every process this host started, the way previews do (`extensions/instance/server.ts:252`, `host.onClose`).
- Restart: stop what a previous host left, from the run's `pid` file, and record the run failed with the reason `stopped when the server restarted`, as the automations command action does (`extensions/automations/providers/script.ts`, `RESTART_REASON`; `extensions/automations/runner.ts`, `stopRecorded` and `running`).
- Conclusion: stop the processes of a concluded conversation through the `OnConclude` extension point (`extensions/conversations/api.ts:96`), which previews use. This keeps a landed branch from leaving a process in a worktree that its landing removes.

Refinement in progress, #175901. Card look settled by the user (option a): the mock at `/home/node/refine/ult-21/card.html` is the approved look of the `process` card.

The card copies the Bash card's frame (`web/src/components/ai/tool.tsx`: `Tool`, `ToolHeader` with title, meta and a trailing action, `ToolContent`) and its terminal block: the tool name `process`, the command as the title, the meta `p1 · 12s` with the process id, the duration and the state word, a Kill icon button while the process runs, and for a stopped process the short state word in the meta with the reason in the first muted line of the body. Rendered at 1280 and 390 px: at phone width the long reason does not fit the header, so the header keeps the word and the body carries the reason. Approved from `/tmp/playwright-cli/c175901-card-desktop.png` and `c175901-card-phone.png`.

Correction on my part: the user's earlier question about "the task site panel" asked about the Tasks panel in the right panel, not about this ledger task. That is a separate open point, asked next.

Refinement in progress, #175901. Tasks panel settled by the user (option a): a new Processes group.

The user's reason, in their words: they asked whether a process would be a durable task "to see if it was going to show in the sidebar" (the right panel). So the panel row is part of this task, not a follow-up.

From the code: the panel lists the live durable task graph. `extensions/tasks/kinds.ts` gives each kind its group and words (the string `groups` array is the order), and `extensions/tasks/server.ts` `facts()` reads the name from the task's input. An unknown kind falls to the Background group under its raw kind name (`kinds.ts`, the final return). So the work adds `extensions/tasks/kinds.ts` and `extensions/tasks/server.ts` to the Files list, and each running process becomes a durable task of kind `processes.run` owned by the conversation that started it. The new group's order is between Scheduled and Background.

Refinement in progress, #175901. Independent review done (subagent `refinement-review`). 12 minor evidence gaps, 1 gap, 3 answered by the code, 1 too-much, 3 marked for the user. Results:

- 12 minor evidence gaps, one per criterion. Fixed: each check now names the value or the control that tells the behaviour from its absence. Criterion 1 adds the live pid, criterion 3 adds `output {lines: 5}` over 300 printed lines, criterion 5 keeps a second conversation's process alive as a control, criterion 6 says both pids are alive before the kill, criterion 9 counts the line the command appends, criterion 11 compares all three card states at desktop and phone width, criterion 13 reads the real task input, criterion 14 checks removal after both an exit and a kill.
- Gap, host close: fixed. A new criterion says closing the host stops its processes, and a test proves the group is gone before the next host opens.
- Safe restart: no change. `lib/process-group.ts` writes the leader's start time beside the pid file and refuses to signal a pid that no longer names it (`test/e2e/process-group.test.ts:169`), and the extension reuses `spawnGroup` and `stopGroup`.
- Conclusion: fixed, and the files got smaller. The conclusion needs no `OnConclude` and no change to `extensions/conversations`: the process task is owned by the conversation, and `stopTree` in `extensions/conversations/server.ts` aborts every task of a concluded conversation, so the task's abort stops the group. `extensions/conversations` leaves the Files list.
- Tool names, marked for the user: fixed as one tool `process` with the operations the user named, stated plainly, and the approval card names it so the user can change it.
- Kill scope, marked for the user: fixed. The wording now says the process group, and a descendant that leaves the group (`setsid`) is a non-goal.
- Card header, marked for the user: fixed. Decision 3 now describes the mock exactly: the state icon, the id, the elapsed time while it runs, the exit code when it ends, and for a stop the short state word in warning plus the reason in the first line of the body.
- Tasks documentation: fixed. `extensions/tasks/README.md` joins the Files list, because it lists the panel's groups.
- Output operation: fixed, folded into criterion 3.
- Too much (the record's file names): fixed. The exact file names left the diagram and the Approach keeps the requirement: the output, the pid and the process's own exit code survive a crash.

Refinement in progress, #175901. The user rejected the first draft's checks: six e2e tests are an anti-pattern. Their rule, in their words: "you need to test the functionality without espouring real-time weights and processes ... you can do a single n-to n test if needed to test the real functionality, but the rest should be fast tests."

The rule for the criteria is now: each criterion is proved without a process and without a real wait. Read this way, and not as a request to move the e2e checks into the fast suite.

What changed:
- Criteria 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13 and 14 are fast tests. Each drives the extension with a fake process launcher and a temporary home: it names the value or the count that proves the behaviour (the pid, the exit code, the last five lines, the stop count, the reason string, the start count).
- Criterion 11 is the single e2e test: a real command prints a line, the record holds it with the exit code, and a kill leaves nothing of its group alive.
- Criteria 12 and 15 are observations: the card's look next to the approved mock, and the Tasks panel row with its elapsed time, then without it.
- The restart rule no longer needs two hosts: a fast test opens over two records, one with its exit code written and one whose group is alive.
- `docs/testing.md` does not change, so the conflict with its rule "no spawned processes (those go to a `test/e2e` folder)" is resolved: the fast suite spawns nothing.

Design consequence, added to the draft's choices: the extension takes its process launcher as a parameter. The factory and the operations accept a launcher, and the default export passes the real one, so a fast test calls them with a fake and a temporary home.
<!-- SECTION:NOTES:END -->

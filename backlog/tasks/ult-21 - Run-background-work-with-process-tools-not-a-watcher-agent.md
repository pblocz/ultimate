---
id: ULT-21
title: Run background work with process tools, not a watcher agent
status: Done
assignee: []
created_date: '2026-12-05T23:52:42Z'
updated_date: '2026-12-13T13:54:15Z'
labels:
  - automation
  - tools
milestone: m-4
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `run` starts a command and returns while it runs, with the record's id, the pid and the state `running`. Check: one fast test with a fake launcher whose group stays alive: the result names the id, the pid and `running`, and the launcher received the command and the working folder.
- [x] #2 A command that ends at once reports its exit code and its output in the result of `run`. Check: one fast test with a fake launcher that settles at once with exit 3 and a line: the result is done, the code 3 and the line.
- [x] #3 `status` gives the state, the exit code and the tail of the output; `output` with `lines` gives exactly that many last lines; a stopped process gives its reason. Check: one fast test over a settled record with 300 numbered lines: `output {lines: 5}` returns the last five, `status` gives done with the code and the tail, and after a kill it gives the reason.
- [x] #4 Closing the host stops its processes and records each as failed with the reason for the stop. Check: one fast test: close the harness; the fake group received exactly one stop and the record says failed with the reason.
- [x] #5 A restart keeps the exit code and the output of a process that wrote them, and stops a process that was still running, recorded as failed with the reason `stopped when the server restarted`. Check: one fast test that opens over two records, one with its exit code and output written and one whose group is alive: the first keeps both, and the second's group is stopped with that reason.
- [x] #6 `kill` stops the group and records the process as failed with the reason `killed`. Check: one fast test: the fake group receives one stop and the record says failed with `killed`.
- [x] #7 Concluding a conversation stops the processes of that conversation only, recorded with the reason for the stop. Check: one fast test with two conversations, one process each: conclude one; its group is stopped with the reason and the other is not touched.
- [x] #8 `list` shows the processes of the calling conversation only. Check: one fast test: two conversations with one process each; each list holds only its own id.
- [x] #9 A replay of one `run` call runs the command once. Check: one fast test: the same call executed twice starts one process and leaves one record.
- [x] #10 An unknown id fails with `Unknown process: <id>`. Check: one fast test: `status` of an unknown id fails with that message.
- [x] #11 The real path works with a real process. Check: one e2e test in `extensions/processes/test/e2e/`: a real command prints a line, the record holds that line and its exit code, and a kill leaves nothing of its group alive.
- [x] #12 The card matches the approved look in its three states, at desktop and phone width. Check: screenshots next to `process-card.png`.
- [x] #13 The Kill button on a running card calls kill with that record's id. Check: one fast test in `extensions/processes/test/web/`.
- [x] #14 A `processes.run` task is a Processes row named after its command, in a group between Scheduled and Background. Check: one fast test in `extensions/tasks/test/`.
- [x] #15 While a process runs, the Tasks panel lists one row for it with its elapsed time, and the row goes when the process ends. Check: a preview screenshot of the panel with the row, then without it.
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

An agent that starts a long command has no handle on it. `bash` runs the command to its end, and a 600 s default tripwire stops it. `nohup cmd &` outlives the call but has no state, no output and no kill. The only durable route is a `script` automation, which needs a trigger: `automation create` refuses a record without one, so a one-off command needs an invented schedule and adds a row to the Automations panel.

**Why:** the user's words: "have tools for bg_run bg_status bg_kill, etc to run things on the background ... not the bodged solution right now that created an agent to create a script". That bodged solution is already gone: commit `2f00f9fa8` (ULT-95.4) removed the `watcher` agent and the `FIRE` protocol, and a `script` action is one record with no agent. Success: an agent starts a command, keeps working, and later reads its state, its output and its exit code, and stops it; the user sees the running process in the Tasks panel and stops it from its card.

### Outcome

A new `process` tool starts a command in the background of the host, and the agent lists, reads and stops it. A running process shows as a row in a new Processes group of the Tasks panel, and its card in the transcript has a Kill button.

### Approach

A new optional extension `extensions/processes` owns one durable record per process. The record keeps the run's output, its pid and the process's own exit code on disk, so an outcome survives a crash of the server. It reuses `lib/process-group.ts`: a group per command, a pid file that holds the leader's start time, and a stop that empties the group.

The extension takes its process launcher as a parameter: the factory and the operations it exports accept one, and the default export passes the real launcher. A fast test calls them with a fake launcher and a temporary home, so no test except the single e2e one starts a process.

Each running process is a durable task of kind `processes.run`, owned by the conversation that started it. That task is what the Tasks panel lists, and it gives the row its elapsed time. The task's abort stops the group, and concluding a conversation aborts every task of that conversation (`stopTree` in `extensions/conversations/server.ts`), so a conclusion, including the landing of a branch, stops its processes with no change to `extensions/conversations`.

`extensions/tasks` gains the group and the words. The card copies the frame of the Bash card (`web/src/components/ai/tool.tsx`) and its terminal block. The approved look is [process-card.png](../assets/ult-21/process-card.png), with the phone width in [process-card-phone.png](../assets/ult-21/process-card-phone.png).

```mermaid
flowchart LR
  agent["agent: process run"] --> ext["processes"]
  ext --> files["project home: output, pid, exit code"]
  ext --> task["durable task processes.run"]
  task --> panel["Tasks panel: Processes"]
  card["transcript card"] -- "Kill" --> ext
  test["fast test: fake launcher"] -- "same operations" --> ext
```

### Scope

**Size:** one branch, two extensions.

**Follow-up tasks:** none.

**Non-goals:**
- Do not change the `bash` tool, the `automation` tool or any automation kind. A `script` action keeps its own record and its own trigger.
- Do not add a status-line chip, a sidebar list or a panel of the extension of its own. The Tasks panel group is the only list.
- Do not put a Kill control on the Tasks panel row. The Kill button is on the card.
- Do not keep a process past the host that started it, and do not adopt one across a restart.
- Do not leave a row in the Tasks panel for a process that ended.
- Do not signal a process that this host did not start, or one whose recorded pid no longer names it.
- Do not hunt a descendant that leaves the process group (`setsid`). A kill empties the group.

**Files:**
- `extensions/processes/`: the new extension: the tool, the records, the restart and conclusion cleanup, the transcript card, its README and its tests.
- `extensions/tasks/kinds.ts`: the Processes group in the panel's order, and the words of a `processes.run` row.
- `extensions/tasks/server.ts`: the row's name, read from the task's input.
- `extensions/tasks/README.md`: the group list, which gains Processes.
- `extensions/tasks/refs.ts`: the `command` field of `TaskFacts`, which the panel row is named from. [user, scope]
- `extensions/README.md`: the index line that lists `processes` among the tool renderers. [user, scope]
- `extensions/tasks/test/`: the test for the new kind.

**Related tasks:**
- ULT-72 "The Bash tool card crashes on a command that is only cd": another card in another extension, and no order between them.
- ULT-59 "Let an automation start its work in a chosen folder": automations only, and no order between them.

### Decisions

1. The direction: process tools, not a second change to automations. The script route already works as one record without an agent. [user]
2. Lifetime: a process stops when the host closes, when a restart finds it (recorded as failed with the reason `stopped when the server restarted`), and when its conversation concludes. [user]
3. The look, as the approved mock shows it: the state icon, the tool name, the command and the process id in the header, with the elapsed time while it runs and the exit code when it ends; a Kill icon button while it runs; and for a stop, the short state word in warning in the header, with the reason in the first muted line of the body above the output. [user]
4. The Tasks panel: a new Processes group between Scheduled and Background, with one row per running process that names the command. [user]
5. The checks: every rule is proved without a process and without a real wait, and one e2e test proves the real path. [user]

### Choices I made

- One tool, `process`, with `operation`: `run`, `list`, `status`, `output` and `kill`. The three names in the user's request, `bg_run`, `bg_status` and `bg_kill`, are its operations. A multi-operation tool takes one name with an `operation` in this project (`automation`, `backlog`), and this keeps one schema and one card.
- A new optional extension, not part of `extensions/coding-tools`: coding-tools is core tier and holds Pi's own tools, while a background supervisor has its own record, its own card and its own lifetime rules.
- The launcher is a parameter of the factory and the operations, and only the default export passes the real one. This is what lets each fast test prove a rule with a fake group.
- `run` waits until the command ends or one second passes, so a command that fails at once reports its exit code and output instead of looking started.
- The record keeps the last 2000 lines or 256 KiB of output, as an automation run does. `status` shows the last 200 lines, and `output` takes `lines`.
- `cwd` defaults to the tool's own working folder, which in a branch is that branch's worktree. The command gets the same environment as `bash`.
- `list` shows the processes that the calling conversation started. `status`, `output` and `kill` accept any id in the project home, so a conversation can read a process it did not start.
- An unknown id fails with `Unknown process: <id>`.
- The process task's input holds the id and the command, so the panel names a row without reading a record.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-13 in #175901.

Rejected: pure script automation only, with no new tool, because the user chose process tools, and the script route already works as one record without an agent.
Rejected: process tools plus a trigger-less `manual` script record, because the user chose process tools only.
Rejected: a status-line chip and a panel of the extension's own, because the user chose the Tasks panel group and the card's Kill button instead.
Rejected: six e2e tests for the checks, because the user directed that every rule is proved without a process and without a real wait, with one e2e test for the real path.
Rejected: a process that outlives the host and is adopted at the next start, because the user chose to stop it at host close, on restart and on conclusion.
Rejected: a home in `extensions/coding-tools`, because the extension gets its own record, card and lifetime rules.

Refinement review (independent, on the first draft; the checks were re-checked after the user's rule):
- Twelve evidence gaps, one per criterion. Fixed: each check names the value or the count that tells the behaviour from its absence (the pid, the exit code, the last five lines, the stop count, the reason string, the start count, and a control conversation in criteria 5 and 7).
- Gap: host close had no criterion. Fixed: criterion 4.
- Safe restart: no change. `lib/process-group.ts` writes the leader's start time beside the pid file and refuses to signal a pid that no longer names it (`test/e2e/process-group.test.ts:169`).
- Conclusion: fixed. The conclusion goes through the process task that the conversation owns, and `stopTree` aborts it, so `extensions/conversations` is not touched.
- Tool names: fixed. One tool, `process`, with the operations the user named.
- Kill scope: fixed. The wording says the process group; a descendant that leaves it with `setsid` is a non-goal.
- Card header: fixed. Decision 3 describes the mock exactly.
- Tasks documentation: fixed. `extensions/tasks/README.md` is in the Files list.
- Output operation: fixed. Criterion 3 proves `output` with a line count.
- Too much, the record's file names: fixed. The diagram drops them; the Approach keeps the durability requirement.

Approved look: `assets/ult-21/process-card.png` and `assets/ult-21/process-card-phone.png`.

Built and checked on branch ultimate/2d418b-180378 (src d272f8fd3, ledger dc564939f).

**What exists:** `extensions/processes` holds the `process` tool (run, list, status, output, kill), one record folder per process under `~/.ultimate/processes/<project>/<id>/` (meta.json, output.log, pid, pid.start, exit, stop, ended), one durable task of kind `processes.run` per running process owned by its conversation, and the transcript card with the Kill button. `extensions/tasks` gains the Processes group between Scheduled and Background, and reads the row name from the task input.

**Checks, all in the branch:**
- `pnpm test --run extensions/processes/`: 15 passed in 0.25 s (13 tests over the runner and the actions with a fake launcher and a temporary home, 2 web tests).
- `pnpm test:e2e extensions/processes/`: 1 passed. A real command prints a line and its shell writes exit 3; a real group is killed and leaves no process.
- `pnpm test --run extensions/tasks/`: passed, including the new test that names the group order and the row.
- `pnpm exec vp check --no-fmt extensions/processes extensions/tasks`: pass.
- Failing run: with `markStopped` removed from `stop()`, 4 of 13 tests fail.
- Mutation (`runner.ts`, `server.ts`, `web.tsx`, `kinds.ts`, `tasks/server.ts`): 31.3% total, 290 survived. The run covers whole files, so most survivors are pre-existing tasks code, record file names and error paths that no test asserts.

**The look, next to the approved mock:**
- [process-card-built-desktop-running.png](../assets/ult-21/process-card-built-desktop-running.png): a running card (state icon, id, elapsed time, Kill) and a done card (check, elapsed, exit 0).
- [process-card-built-desktop-stopped.png](../assets/ult-21/process-card-built-desktop-stopped.png): a done card and a stopped card, `stopped` in warning and `killed` as the first muted line of the body.
- [process-card-built-phone.png](../assets/ult-21/process-card-built-phone.png): the same at 390 px.
- [tasks-panel-with-process.png](../assets/ult-21/tasks-panel-with-process.png): the Tasks panel with a Processes group, one row named after its command with its elapsed time.
- [tasks-panel-without-process.png](../assets/ult-21/tasks-panel-without-process.png): after its Kill button stopped it, no Processes group, and the card says stopped.

**Deviations from the mock:**
- Durations use the app's `formatDuration`, so `36ms` and `1m 23s` where the mock wrote `8s` and `12s`.
- A card folds once its process ended by itself, as the Bash card does; the mock shows it open. A stopped card stays open, so its reason is seen.
- A call that is not `run` is named `kill p3` or `status p1` instead of its command, so two cards for one process are told apart.
- The panel row's second line shows the task's phase (`wait`), as the panel shows it for other kinds.

Scope approved by the user on 2026-12-13 (option a): the Files list now names `extensions/tasks/refs.ts` (the `command` field of `TaskFacts`) and `extensions/README.md` (the index line that lists `processes`). The other choice, reverting both, would have left the panel row with no name source.

Landing audit fixes, both in the branch:
- Criterion 12: `process-card-built-phone.png` is replaced with a 390 px screenshot that holds the three states side by side: a running card with its state icon, elapsed time and Kill button; a done card with `exit 0`; and a stopped card with `stopped` in warning and `killed` as the first muted line of its body.
- Scope: the Files list of the plan names the two files the audit reported as extra, after the user's approval.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-13T13:23:28Z

---

Landing audit #183695 checked 4ce7912: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T13:28:26Z

---

Landing audit #184058 checked 4ce7912: blocked.
- Criterion 1: met. The test `starts a command in its own folder and returns while it runs` (commit e3252dec) asserts id `p1`, state `running`, pid 500, and that the fake group received the command `pnpm dev` and the working folder. Commits e3252dec and d272f8fd record `pnpm test --run extensions/processes/` passing, 12 and then 15 tests.
- Criterion 2: met. The test `gives the exit code and the output of a command that ends at once` asserts state `done`, exit code 3 and the line `built in 2s`, plus the record files `exit` and `ended`.
- Criterion 3: met. The test over 300 numbered lines returns `line 296` to `line 300` for 5 lines and 200 lines for 200; the test `gives the state, the exit code and the tail` asserts `status` done with exit 0 and the tail; the test `gives the reason a stopped process stopped` asserts state `stopped` with reason `killed`.
- Criterion 4: met. The test `stops every group it holds when the host closes, and records why` closes the harness and asserts one stop per fake group and both records stopped with reason `stopped when the server closed`. The record says `stopped`, not `failed`, and it holds the reason.
- Criterion 5: met. The test `keeps what a finished process wrote, and stops one a restart finds` opens over two records: the finished one keeps exit code 0 and its line, and the live one's group is the only stop and its record says `stopped when the server restarted`.
- Criterion 6: met. The test `stops the group of a process it kills, and records the kill` asserts the pid is alive before the kill, the group receives exactly one stop, and the record says stopped with reason `killed`.
- Criterion 7: met. The test `stops the processes of the conversation that concludes, and no other` runs a real durable runtime with the conversations extension, concludes one of two conversations, and asserts the stop counts `[1, 0]`, reason `stopped when the conversation concluded`, and the other record still running.
- Criterion 8: met. The test `lists the processes of one conversation only` asserts that each of two conversations lists only its own process id.
- Criterion 9: met. The test `starts one process when a call is replayed` passes the same call id twice, gets the same record id, one start and one record. `server.ts` declares `replay: 'safe'` on the tool and passes `api.callId` to the runner.
- Criterion 10: met. The test `fails an id it does not know` asserts that `status` of `p9` and `output` of `../etc` reject with `Unknown process: <id>`.
- Criterion 11: met. The e2e test in `extensions/processes/test/e2e/process.test.ts` starts a real command through a real host: the result and `output.log` hold `hello from p1`, the `exit` file and the result hold exit code 3, and after the kill the pid is gone (ESRCH) and the `stop` file says `killed`. Commit d272f8fd records `pnpm test:e2e extensions/processes/`: 1 passed.
- Criterion 12: unmet. `process-card-built-desktop-running.png` and `process-card-built-desktop-stopped.png` show the running, the done and the stopped card. `process-card-built-phone.png` at 390 px shows the running card and the done card only; no image shows the stopped card at phone width, while the approved `process-card-phone.png` shows all three.
- Criterion 13: met. The web test `kills the process its record names` in `extensions/processes/test/web/process-card.test.ts` renders a running card, clicks the Kill button and asserts the call `{ extension: 'processes', name: 'kill' }` with `{ id: 'p1' }`.
- Criterion 14: met. The test `lists a running process in a Processes group between the scheduled and the background work` in `extensions/tasks/test/` asserts the group order `scheduled, processes, background` and the row text from the command, and the test `gives the Tasks panel the command its row is named after` asserts that `describe` reads the command from a real task's input. The task notes record `pnpm test --run extensions/tasks/` passing.
- Criterion 15: met. `tasks-panel-with-process.png` shows the Processes group on a running host with one row named after the command, its phase `wait` and the elapsed time `1m 22s`; `tasks-panel-without-process.png` shows the panel after the Kill button stopped the process, with no Processes group.
- extensions/README.md: extra file. The Files list does not name it; commit d272f8fd adds `processes` to the renderer bullet of the extension index.
- extensions/tasks/refs.ts: extra file. The Files list does not name it; the change adds the `command` field to `TaskFacts` that `extensions/tasks/kinds.ts` reads.

---

author: landing-audit
created: 2026-12-13T13:45:40Z

---

Landing audit #184805 checked 4ce7912: passed.
- Criterion 1: met. Audit #184058 checked commit 4ce7912, and no later commit exists; the ledger edits since it touch only the Files list and the notes. Its finding holds: the test `starts a command in its own folder and returns while it runs` asserts id `p1`, state `running`, pid 500, and the command `pnpm dev` and the folder the fake group received. Commits e3252dec and d272f8fd record `pnpm test --run extensions/processes/` passing.
- Criterion 2: met. Audit #184058 at commit 4ce7912. Its finding holds, since the source is unchanged and the ledger edits do not touch this criterion: the test `gives the exit code and the output of a command that ends at once` asserts state `done`, exit code 3 and the line `built in 2s`, and the record files `exit` and `ended`.
- Criterion 3: met. Audit #184058 at commit 4ce7912. Its finding holds: the test over 300 numbered lines returns `line 296` to `line 300` for 5 lines, `status` gives done with the code and the tail, and `gives the reason a stopped process stopped` asserts the reason `killed`.
- Criterion 4: met. Audit #184058 at commit 4ce7912. Its finding holds: the test `stops every group it holds when the host closes, and records why` closes the harness and asserts one stop per fake group and the reason `stopped when the server closed`. The record says `stopped`, not `failed`, which decision 3 of the plan uses for a stop.
- Criterion 5: met. Audit #184058 at commit 4ce7912. Its finding holds: the test `keeps what a finished process wrote, and stops one a restart finds` opens over two records, the finished one keeps exit code 0 and its line, and the live one's group is the only stop with the reason `stopped when the server restarted`.
- Criterion 6: met. Audit #184058 at commit 4ce7912. Its finding holds: the test asserts the pid is alive before the kill, the fake group receives exactly one stop, and the record says stopped with the reason `killed`.
- Criterion 7: met. Audit #184058 at commit 4ce7912. Its finding holds: the test `stops the processes of the conversation that concludes, and no other` runs a real durable runtime, concludes one of two conversations, and asserts the stop counts `[1, 0]`, the reason `stopped when the conversation concluded`, and the other record still running.
- Criterion 8: met. Audit #184058 at commit 4ce7912. Its finding holds: the test `lists the processes of one conversation only` asserts that each of two conversations lists only its own process id.
- Criterion 9: met. Audit #184058 at commit 4ce7912. Its finding holds: the test `starts one process when a call is replayed` passes the same call id twice and gets the same record id, one start and one record; `server.ts` declares `replay: 'safe'` and passes `api.callId` to the runner.
- Criterion 10: met. Audit #184058 at commit 4ce7912. Its finding holds: the test `fails an id it does not know` asserts that `status` of `p9` and `output` of `../etc` reject with `Unknown process: <id>`.
- Criterion 11: met. Audit #184058 at commit 4ce7912. Its finding holds: `extensions/processes/test/e2e/process.test.ts` starts a real command through a real host, the result and `output.log` hold `hello from p1`, the exit code is 3, and after the kill the pid is gone and the `stop` file says `killed`. Commit d272f8fd records `pnpm test:e2e extensions/processes/`: 1 passed.
- Criterion 12: met. Checked again, because commit 03027f2b0 replaced the phone screenshot and the notes now claim the three states. `process-card-built-phone.png` is 390 by 844 px and shows a running card (p4, 36.0s, Kill button), a done card (p5, exit 0) and a stopped card (p6, `stopped` in warning with `killed` as the first muted line). The unchanged 1280 px images show running with done, then done with stopped, as audit #184058 found.
- Criterion 13: met. Audit #184058 at commit 4ce7912. Its finding holds: the web test `kills the process its record names` in `extensions/processes/test/web/process-card.test.ts` renders a running card, clicks the Kill button and asserts the call `{ extension: 'processes', name: 'kill' }` with `{ id: 'p1' }`.
- Criterion 14: met. Audit #184058 at commit 4ce7912. Its finding holds: the test `lists a running process in a Processes group between the scheduled and the background work` asserts the group order `scheduled, processes, background` and the row text from the command, and `gives the Tasks panel the command its row is named after` reads the command from a real task's input. The notes record `pnpm test --run extensions/tasks/` passing.
- Criterion 15: met. Audit #184058 at commit 4ce7912. Its finding holds, since both images are unchanged: `tasks-panel-with-process.png` shows the Processes group with one row named after its command, its phase and its elapsed time, and `tasks-panel-without-process.png` shows the panel after the kill, with no Processes group.

---

author: landing-audit
created: 2026-12-13T13:50:30Z

---

Landing audit #185133 checked 4db1cc4: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T13:54:14Z

---

Landing audit #185267 checked 4db1cc4: passed.
- Criterion 1: met. Reused from audit #184805 at commit 4ce7912, after comparing the merge 14bd145d, which changes no file under `extensions/processes`, and the divergence, which records the fast suite again after the merge (20 passed). The test `starts a command in its own folder and returns while it runs` asserts id `p1`, state `running`, pid 500, and that the fake group received the command `pnpm dev` and the working folder.
- Criterion 2: met. Reused from audit #184805 at commit 4ce7912, after comparing the same unchanged source and the re-run. The test `gives the exit code and the output of a command that ends at once` asserts state `done`, exit code 3, the line `built in 2s`, and the record files `exit` and `ended`.
- Criterion 3: met. Reused from audit #184805 at commit 4ce7912, after comparing the same unchanged source and the re-run. The test over 300 numbered lines returns `line 296` to `line 300` for 5 lines and 200 lines for 200; `gives the state, the exit code and the tail of a process that ended` asserts done, exit 0 and the tail; `gives the reason a stopped process stopped` asserts state `stopped` with reason `killed`.
- Criterion 4: met. Reused from audit #184805 at commit 4ce7912, after comparing the same unchanged source and the re-run. The test `stops every group it holds when the host closes, and records why` closes the harness and asserts one stop per fake group and both records `stopped` with reason `stopped when the server closed`. The record uses the state word `stopped` with its reason, which is the plan's single word for a stop, not the word `failed` of the criterion text.
- Criterion 5: met. Reused from audit #184805 at commit 4ce7912, after comparing the same unchanged source and the re-run. The test `keeps what a finished process wrote, and stops one a restart finds` opens over two records: the finished one keeps exit code 0 and its line, and the live one is the only stop, with reason `stopped when the server restarted`.
- Criterion 6: met. Reused from audit #184805 at commit 4ce7912, after comparing the same unchanged source and the re-run. The test `stops the group of a process it kills, and records the kill` asserts the pid is alive before the kill, the fake group receives exactly one stop, and the record says stopped with reason `killed`.
- Criterion 7: met. Reused from audit #184805 at commit 4ce7912, and the divergence records the same test passing after the merge. The test `stops the processes of the conversation that concludes, and no other` runs a real durable runtime with the conversations extension, concludes one of two conversations, and asserts stop counts `[1, 0]`, reason `stopped when the conversation concluded`, and the other record still running.
- Criterion 8: met. Reused from audit #184805 at commit 4ce7912, after comparing the same unchanged source and the re-run. The test `lists the processes of one conversation only` asserts that each of two conversations lists only its own process id.
- Criterion 9: met. Reused from audit #184805 at commit 4ce7912, and I read the code again: `extensions/processes/server.ts:158` declares `replay: 'safe'`. The test `starts one process when a call is replayed` passes the same call id twice, gets the same record id, one start and one record.
- Criterion 10: met. Reused from audit #184805 at commit 4ce7912, after comparing the same unchanged source and the re-run. The test `fails an id it does not know` asserts that `status` of `p9` and `output` of `../etc` reject with `Unknown process: <id>`.
- Criterion 11: met. Reused from audit #184805 at commit 4ce7912, after comparing the merge, which changes no file under `extensions/processes` and none under `lib`, so the test and the code it covers are the same. `extensions/processes/test/e2e/process.test.ts` starts a real command through a real host: the result and `output.log` hold the printed line, the exit code is 3, and after the kill the pid is gone and the `stop` file says `killed`. The run is recorded at commit d272f8fd (`pnpm test:e2e extensions/processes/`: 1 passed); the divergence records no e2e run after the merge.
- Criterion 12: met. Checked again because I opened the images myself. `process-card-built-phone.png` is the phone width and shows all three states side by side: a running card with its state icon, the elapsed time `36.0s` and the Kill button; a done card with `exit 0`; and a stopped card with `stopped` in warning and `killed` as the first muted line of its body. `process-card-built-desktop-running.png` and `process-card-built-desktop-stopped.png` show the same states at desktop width. The divergence records that the user approved the look and the four small deviations from the mock.
- Criterion 13: met. Reused from audit #184805 at commit 4ce7912, after comparing the same unchanged source and the re-run of the web tests. The test `kills the process its record names` in `extensions/processes/test/web/process-card.test.ts` renders a running card, clicks the Kill button and asserts the call `{ extension: 'processes', name: 'kill' }` with `{ id: 'p1' }`.
- Criterion 14: met. Reused from audit #184805 at commit 4ce7912, and I read the tests and the diff again. The test `lists a running process in a Processes group between the scheduled and the background work` in `extensions/tasks/test/web/tasks-kinds.test.ts` asserts that `scheduled`, `processes` and `background` stand in that order and that the row text is the command. The test `gives the Tasks panel the command its row is named after` asserts that `describe` reads `command` from a real task input.
- Criterion 15: met. Checked again because I opened both images myself. `tasks-panel-with-process.png` shows the Processes group with one row named after its command, its phase `wait` and the elapsed time `1m 22s`. `tasks-panel-without-process.png` shows the panel after the Kill button stopped the process: no Processes group, only Background, and the card says `stopped`.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 1fe89869f14b2de90c8cd14816bb9aa364355f11 on main (#30170), 3 commits.

The branch adds `extensions/processes`: one tool `process` with the operations `run`, `list`, `status`, `output` and `kill`, one durable record per process that keeps its output, pid and exit code, cleanup on host close, on restart and on a concluded conversation, the transcript card with its Kill button, and one durable `processes.run` task per running process. `extensions/tasks` gains the Processes group between Scheduled and Background and names each row after its command. The fast suite over `extensions/processes/` and `extensions/tasks/` records 20 passed on the submitted tip and `pnpm exec vp check` passes. The single e2e run that proves the real path was recorded at commit d272f8fd, before the merge of main; the merge changed no file of the extension. A review record is not among the 15 criteria of this task, so this audit covers evidence and scope only. Nothing has landed yet.
<!-- SECTION:FINAL_SUMMARY:END -->

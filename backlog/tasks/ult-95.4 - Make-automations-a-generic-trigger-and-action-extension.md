---
id: ULT-95.4
title: Make automations a generic trigger and action extension
status: Done
assignee: []
created_date: '2026-12-12T01:44:06Z'
updated_date: '2026-12-13T02:43:13Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: feature
ordinal: 115000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Keep automations generic and simple: a durable trigger, an optional condition, then a durable action. Supply Schedule and Event triggers initially. Support actions that send a prompt to an existing conversation, start a new conversation, or run a supplied script. Let other extensions provide extra triggers and actions through extension points. Keep feature-specific behavior out of the base automation extension. Remove the built-in watcher-agent workflow and other feature-specific behavior from the base extension; extensions can supply that behavior if needed.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A record with a schedule trigger and a wake action fires at its next time and sends `automations.fired` `{id, name, text}` to each of two targets, once each and nothing before the time. Check: one fast test with the advanceable clock in `test/helpers.ts`.
- [x] #2 An overdue schedule still fires exactly once after restart. Regression check: arm a schedule, move the clock past its due time, and reopen the harness; assert one fire before and after the change, using each revision's record format.
- [x] #3 A condition decides the fire: with `rate` at its limit the fire is `skipped` and the action's observable result does not change, and a fire after the window runs. Check: one fast test.
- [x] #4 A command action runs its command to completion and records the exit code and the last lines of its output. Check: one e2e test in `extensions/automations/test/e2e/`: a command prints and exits 3, and its run holds exit code 3 and the printed line.
- [x] #5 Two fires of one command action keep separate outcomes. Check: one e2e test: a slow first run and a second fire record their own exit codes and output.
- [x] #6 A start-conversation action creates one conversation per fire, labelled `automation`, titled with the automation's name and the fire time, and submits the prompt. Check: one fast test: two fires make two conversations with those labels, titles and prompts.
- [x] #7 An extension registers a trigger, a condition and an action, and an automation fires through them. Check: one test that loads a test extension, causes its trigger to fire, asserts its condition was asked and observes its action's result.
- [x] #8 An unknown kind is refused before any record exists, and a duplicate kind is refused. Check: four tests, one for `Unknown trigger: <kind>`, `Unknown condition: <kind>` and `Unknown action: <kind>` with no record written, and one for the duplicate.
- [x] #9 The dialog lists the registered kinds and uses the provider contract to draw their fields. Check: register a test kind and assert that it appears in the selector. Choose it, enter its field value, save, and assert the saved record contains the value. Assert the built-in kinds use the same component point.
- [x] #10 The dialog and automation rows match the approved mock. Check: open the dialog and compare its Schedule plus Run a command state and its Event plus Wake a conversation state with `form-mock.png`. Verify the Trigger, Condition, and Action field groups and the fields for each selection. Compare the two corresponding row summaries with the mock.
- [x] #11 A record whose kind is not registered does not fire, its row names the kind, and it fires again once the kind registers. Check: one test that registers the kind afterwards.
- [x] #12 Pause and delete stop a running command. Check: for each control, start a command, invoke the control while it runs, and assert that the command stops.
- [x] #13 Pause and delete still leave a conversation action's active run alone. Regression check: for each control, start a conversation action and assert that its run continues before and after the change.
- [x] #14 A command still running when the server restarts is stopped and recorded `failed` with the reason `stopped when the server restarted`, and no process of it is left; a command that finished before the restart keeps its exit code and output without a second start. Check: one e2e test with both cases.
- [x] #15 The event selector offers events only from enabled extensions. Check: use an extension with a declared event; assert that the selector lists the event when enabled and omits it when disabled.
- [x] #16 The event trigger uses `where` to match top-level event data. Check: emit the same event with matching and nonmatching data and assert that only the matching event runs the action.
- [x] #17 An event an automation emits cannot trigger that same automation. Check: make the automation emit an event that matches its own trigger and assert that no second action runs.
- [x] #18 A stored record of an old shape never arms and never breaks the panel, and one notice names it. Check: one test seeding an enabled, due record with `schedule` and `prompt` fields next to a valid record: only the new one fires, no row shows the old one, and the notice names its id.
- [x] #19 Seven fires within an hour without a condition do not pause or escalate the automation. Check: one fast test.
- [x] #20 No text names a removed shape: no `watcher` agent, no `FIRE`/`DONE` protocol, no project manifest, no channel destination, no `automations.escalated`, no context condition, outside the records under `backlog/`. Check: a search of `extensions/`, `shared/`, `docs/`, `test/`, `AGENTS.md` and `README.md`.
- [x] #21 `extensions/automations/README.md` describes the model, the contract for a provider and the durable command protocol, and `docs/architecture/core-and-extensions.md` records why the engine owns firing and features contribute kinds. Check: read both pages.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

`extensions/automations` is the largest optional extension of the fork, 6,172 lines. One extension owns four trigger shapes, three actions and the policy around them: a `watcher` agent that writes and repairs a script, a `FIRE`/`DONE` protocol read from a long-running process, a failure count with escalation to the coordinator, an hourly fire cap, delivery of a run's answer, project manifests and channel destinations. A new trigger or action needs a change inside that one extension, and none of the policy can be switched off.

**Why:** "I would keep automations generic and simple. Basically a Trigger, maybe a condition and then an action. Durable Trigger: Schedule or Event for now. Durable Action: Send prompt to an existing conversation, start a new conversation, run a script, etc. This should really be kept simple with extension pattern, so other extensions can potentially supply behaviour, like extra actions or triggers." Success: a small engine that fires, and every extra behaviour owned by the extension that wants it.

### Outcome

An automation is one durable record: a trigger, an optional condition, then an action. Any extension can add a trigger, a condition or an action. The watcher agent, the `FIRE` protocol, escalation, the fire cap, result delivery, project manifests and channel destinations are gone.

### Approach

The engine keeps the durable parts it has: the ledger, the armed trigger, `nextAt` recovery after a restart, the run record, the tool, and delivery through `MessagesApi`. Everything specific to a feature becomes a provider of one of three kinds. The two triggers, the one condition and the three actions that ship are the first providers of their own contract, so the same code path that an extension uses is the one the built-ins use.

```mermaid
flowchart TB
  ext["another extension: server.ts + web.tsx"] -- "register a kind and its form" --> engine
  subgraph engine["automations: one durable record, one fire path"]
    record["trigger · optional condition · action"]
    run["run: firedAt, outcome, output"]
  end
  record --> sched["schedule"]
  record --> ev["event"]
  record --> rate["condition: rate"]
  record --> wake["action: wake"]
  record --> conv["action: start a conversation"]
  record --> cmd["action: run a command"]
```

A provider registers a kind, one line of help, a check of its arguments, a summary in words for the row, the server code that starts and stops it (trigger), allows or refuses a fire (condition), or does the work (action), and the form component for the dialog. The registration returns a function that removes it, like the landing gates of `workspaces`. A duplicate kind throws; an unknown kind fails with `Unknown trigger: <kind>`, `Unknown condition: <kind>` or `Unknown action: <kind>`.

```text
automation create {
  name: 'Nightly PR check',
  trigger: { kind: 'schedule', cron: '0 9 * * 1-5', tz: 'Europe/Vienna' },
  condition: { kind: 'rate', max: 6, per: '1h' },
  action: { kind: 'script', command: 'gh pr checks 812 --repo example/app', secrets: ['GH_TOKEN'] }
}
```

Fields sit flat beside `kind`, so a provider checks only its own arguments. The shipped kinds are `schedule` (`cron`, `at`, `every`), `event` (`name`, `where`), `rate` (`max`, `per`), `wake` (`to`, `text`), `conversation` (`prompt`, `agent`) and `script` (`command`, `secrets`).

The event trigger takes its names from the events that enabled extensions declare, so the hardcoded list of nine names goes. `where` compares top-level event data. A trigger ignores an event that its own automation emitted, so an automation cannot set itself off in a loop.

A condition decides whether the fire's action runs. `rate` is "at most `max` fires per `per`", so a debounce is `max: 1`. A fire over the limit is recorded as `skipped` and nothing runs.

A command runs to completion on each fire, one copy per fire. Each run has its own folder under `~/.ultimate/automations/<project>/<id>/runs/<run>/`: `output.log` holds its output and `exit` its exit code, written by the process itself, so an outcome survives a crash of the server. The command starts through the shell in the automation's folder, with `AUTOMATION_ID`, `AUTOMATION_STATE` and the named secrets in its environment. `pause` and `delete` stop a command that is still running. A run found alive when the server starts again is stopped and recorded as `failed` with the reason `stopped when the server restarted`: nothing polls a live process, and nothing is left orphaned.

A record whose kind is not registered does not arm and does not fire; its row names the kind, and it fires again once that extension registers the kind.

The approved mock of the dialog and of two rows:

![Dialog and rows](../assets/ult-95.4/form-mock.png)

### Scope

**Size:** one branch, the largest after ULT-95.2.

**Non-goals:**

- Do not build a process service or agent tools such as `bg_run`, `bg_status` and `bg_kill`. ULT-21, "Run background work with process tools, not a watcher agent", owns that direction; the runner here serves the command action only.
- Do not add a context trigger or a context condition. The context check goes with its re-arm, cooldown and idle wait.
- Do not migrate a stored record, write a migration for a task left in flight by the old shapes, or delete an old script folder. None exists in this installation.
- Do not add a folder pick for a command. ULT-59, "Let an automation start its work in a chosen folder", owns it.
- Do not change `subagents`' default destination or how `pause`, `push` and `watchdog` use it.
- Do not change the sidebar section, the status chip or the row's controls: enable switch, Run now, `…` with Edit and Delete, and the expanded run list stay.
- Do not change the Backlog, the landing workflow or branch work.

**Files:**

- `extensions/automations/`: the engine, the three contracts, the six providers, the runner, the tool, the panel, the dialog, the sidebar section, the status chip, the transcript cards, the README, the watcher agent definition deleted, and the fast and e2e tests.
- `extensions/supercoordinator/escalations.ts` deleted, its registration, and `README.md`: the alert on `automations.escalated` goes with the event.
- `shared/automation-escalation.ts`: deleted with its only user.
- `extensions/activity/feed.tsx`, `extensions/activity/README.md`: the escalation row, its Problems filter entry and its documentation.
- `extensions/side-chat/server.ts`, `extensions/side-chat/test/side-chat.test.ts`, `extensions/side-chat/README.md`: the `automations.subscribed` reaction goes.
- `extensions/tasks/server.ts`: the task labels of the automation tasks that remain.
- `extensions/conversations/api.ts`: the comment that names automations as a reader of context usage.
- `docs/architecture/core-and-extensions.md`: the lasting record of the decision.
- Tests that seed or assert the removed shapes: `test/agent-core.test.ts`, `test/agent-core-fixture.ts`, `test/agent-core-recovery.ts`, `test/e2e/extension-resources.test.ts`, `test/e2e/default-destination.test.ts`, `test/e2e/local-delivery.test.ts`, `test/e2e/clear-conversation-routing.test.ts`, `test/extension-enablement.test.ts`, `test/conversations-reopen.test.ts`, `test/ordinary-web-fixture.ts`, `test/lint-api.test.ts`, `extensions/codemode/test/codemode.test.ts`, `extensions/onboarding/test/onboarding.test.ts`, `extensions/onboarding/test/onboarding-flow.test.ts`.

**Related tasks:**

- ULT-21, "Run background work with process tools, not a watcher agent": this task removes the watcher and decides its second direction; the process tools in it stay its own work.
- ULT-59, "Let an automation start its work in a chosen folder": a command starts in the automation's folder here, so the folder choice is a later change to the command action.

### Decisions

1. The model is one durable trigger, one optional condition and one action, with Schedule and Event as the initial triggers. [user]
2. The script action runs its command to completion on each fire, one copy per fire, through a small runner inside `automations`, with no `FIRE` protocol and no watcher. [user]
3. The context threshold goes entirely. If a context feature is wanted later, it arrives as its own extension with its own trigger or condition. [user]
4. One simple condition ships to define the protocol and to show how an extension contributes: at most a number of fires in a window, where a debounce is one fire per window. [user]

### Choices I made

- Project manifests (`.ultimate/automations/<slug>/automation.json` with its trust gate, slug and recipient fallback) go: nothing in this installation uses one, and a committed script is already a command that any machine can schedule for itself.
- A stored record of an old shape is ignored and one notice names its ids, as upstream does; no migration code and no deleted data.
- Each command run keeps its own folder, so two copies of one automation never share `output.log` or `exit`.
- The wake action keeps a list of targets, because a fire often wakes more than one conversation and `subscribers` already works this way.
- A fire of the conversation action while its previous run is still going is recorded as `skipped`, as today; a command fire is not skipped, because each copy has its own folder.
- A started conversation keeps `agent`; `model` and `thinking` go, because a definition already owns its model and thinking level.
- Named secrets stay on the command action, because a check needs `GH_TOKEN` and friends.
- Events `automations.created` and `automations.fired` stay; `.subscribed`, `.started`, `.exited`, `.done` and `.escalated` go with the shapes that emitted them.
- The operations `abort` and `escalate` go; pausing or deleting an automation stops a live command, so a single control remains.
- The `chat` labels, the 50 kept runs and `key` idempotency stay as they are.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Research for refinement

- User decision in conversation #124345: use a durable trigger, an optional condition, and a durable action. Start with Schedule and Event triggers. Keep the ability to send a prompt to an existing conversation, start a new conversation, or run a script. Let extensions provide additional triggers and actions. Keep feature policy out of the base automation extension.
- Upstream reference, not the target: [Automations rebuild](https://github.com/HazAT/ultimate/commit/4e4e4ed62), [v2 automation contract](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/automations/README.md), [v2 plan, step 4](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md), and [migration skill](https://github.com/HazAT/ultimate/blob/5e8abb3d2/skills/migrate-to-v2/SKILL.md). Upstream keeps Schedule, Event, and Context triggers. Its only action wakes existing conversations. It removes automatic creation of prompt-run conversations, supervised scripts, watcher agents, and their repair and escalation behavior. Its guide recommends external timers for old scripts. Our task retains new-conversation and script actions, so do not copy that removal or migration policy.
- Our [current automation contract](../../extensions/automations/README.md) documents prompt-run conversations, subscribed conversations, the supervised `ask` script path, and project manifests. Separate the generic start-conversation action from the old prompt-run workflow. Decide the handling of current records and manifests during refinement. A condition that tests whether an action can run is separate from a Context trigger. Context is not one of the initial triggers the user named.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md) and the parent repository's `plans/agent-core-decoupling.md`: reuse Pi Durable and the existing extension host. Do not put feature policy in the host, require a coding coordinator, or add a second scheduler or store. The provider for each initial action and the contract for recovery still need refinement.
- Overlap: ULT-59, Let an automation start its work in a chosen folder. This task does not add a folder picker or change ULT-59's status.

## Refinement approval

Approved by the user on 2026-12-12 in #154234.

Rejected: keep the context threshold as the one shipped condition (option b of the condition question): the user does not care about the context feature, and a context extension can arrive later with its own trigger or condition.
Rejected: keep the FIRE protocol for long-running scripts, so today's watcher-written scripts stay usable: it needs the supervisor, the pid tracking and the failure handling that the task removes.
Rejected: leave the script action out of automations and let ULT-21's process tools own it: the research showed a small run-to-completion runner is enough, and the user chose it inside automations.
Rejected: a separate process service used by both this task and ULT-21: a new module with one consumer, speculative in a refactor whose aim is less code.
Rejected: keep project manifests, channel destinations, result delivery and the hourly fire cap as options: nothing in this installation uses them, and each is feature policy in the engine.

## Research: how other tools run background work

- Claude Code, Bash with `run_in_background`: a task id, a time limit, output in a file whose path the result names, `/tasks` to list and stop. The process belongs to the CLI session and does not survive a restart.
- `pi-background-tasks` (npm, Pi extension): `bg_run` returns a task id and pid, output in `.pi/tasks/<id>/output`, `bg_status`, `bg_logs`, `bg_kill`, durable terminal notification. It survives a same-process reload with `surviveReload`; its README names a crash or a restart as not a survival path.
- cron and systemd timers: the timer is durable and the job is disposable; a missed tick is not replayed. systemd records the exit status because the supervisor writes it.
- Temporal, Inngest, Restate: the workflow record is durable and a step heartbeats its progress; a crash means a retry of an idempotent step, never a re-attach to a live process.
- Our `extensions/automations/supervisor.ts` was the strictest: a pid file per script, re-adoption of a live pid after a restart, relaunch of enabled scripts, `output.log` and escalation. Reading a process's output needs a live process of ours, which is what forced the watcher and the `FIRE` protocol.

Conclusion, applied to this task: the durable thing is the record and the outcome. The process writes its own exit code to a file, so the outcome survives a crash; a run found alive after a restart is stopped and recorded as `failed`.

## Current state at refinement

- The stored automations ledger holds no record: A1 to A4 are all deleted (`next: 5`). The folders `~/.ultimate/automations/workspace-c52ddf65/A3` and `A4` remain on disk with a `run` and `output.log`, and no record points at them.
- No project has a `.ultimate/automations` folder, and no extension, agent definition or skill creates a context-threshold automation.
- `automations.escalated` has two readers: the supercoordinator reactor `automation-alerts` (`extensions/supercoordinator/escalations.ts`) and the Activity feed's Problems filter (`extensions/activity/feed.tsx`).
- `automations.created` and `automations.subscribed` are read by the side-chat note (`extensions/side-chat/server.ts`). Only `.created` survives this task.
- Measured at 07c114584: 6,172 lines in `extensions/automations/`, of which `supervisor.ts` is 733 and the form and panel 2,040.

Refinement in progress, #147986. Draft fixes from the review of ULT-95.4:

- Overdue schedules already fire once after restart. Mark this as a regression and check both revisions.
- The event check asserted only the data filter. Give enabled-extension selection, filter matching, and an automation's own event separate checks.
- The form test proved field storage but not the approved look. Keep the provider test and add a visual comparison of both dialog states and the two row summaries with the saved mock.
- The pause and delete criterion mixed stopping a command with preserving a conversation run. Check command stops separately from the regression check for a conversation that continues.

Amendments approved by the user on 2026-12-12 in #147986 (card 1925).

Refinement review: The overdue schedule check is a regression, because it already fires once after restart. The event checks separately prove enabled-extension selection, filter matching, and rejection of an automation's own event. The visual check covers both forms and row summaries in the approved mock; the field-save test still proves the provider contract. The command stop check is separate from the regression for an active conversation. No design decision, file scope, dependency, milestone, or status changed.

## Implementation, branch ultimate/2d418b-156910

Commit `0aa212d25` in the source (`a5e65d4` in the parent repository).

### Evidence per criterion

1. `extensions/automations/test/automations.test.ts` "fires a schedule at its next time into each of two woken conversations, once each": nothing before the time, one `automations.fired` `{id, name, text}` in each of two conversations, one fire for a spent one-shot.
2. Same file, "fires an overdue schedule once after a restart": the clock passes the due time, the harness reopens, one fire.
3. Same file, "skips a fire its condition refuses and fires again after the window": the second fire is `skipped` with the reason `at most 1 fires per 5s`, the target gets no second input, and the fire after the window runs.
4. `extensions/automations/test/e2e/command.test.ts` "runs a command to its exit code and keeps its output": exit code 3 in the run, the printed line in `output` and in `output.log`, `exit` holds 3.
5. Same file, "keeps each fire of one command apart, including a slow first run": two run folders and two outcomes (exit 5 with `first`, exit 7 with `second`).
6. `automations.test.ts` "starts one conversation per fire, labelled and titled with the automation": each run has its own conversation, label `automation`, title `Nightly check · <time>`, and the prompt entry.
7. Same file, "fires through the trigger, the condition and the action an extension registers": a registered trigger fires, a registered condition is asked twice, a registered action records the fire.
8. Same file, "refuses an unknown kind before it writes a record, and a duplicate kind on registration": `Unknown trigger: nope`, `Unknown condition: nope`, `Unknown action: nope`, no record, and `Trigger twice is already registered`.
9. `test/web/automations-panel.test.ts` lists the kinds from the `kinds` reply, draws a test kind's field, saves the value, and asserts the built-in kinds use the same field renderer.
10. Screenshots of the running worktree server against `backlog/assets/ult-95.4/form-mock.png`: the Schedule + Run a command state (cron, timezone, preview line, `Rate limit at most 6 fires per 1h`, Command, Secrets) and the Event + Wake a conversation state (event select, `target`/`main` filter, Wake `@ultimate`, Text). The row summaries match the mock: `Nightly PR check A1`, trigger · condition · action words, state line, fires with `Run now` and `…`.
11. Same file, "never fires a record whose kind is not registered, and fires it once the kind registers": no fire, `words.trigger` is the bare kind, `missing` is `trigger later`, then it fires after the registration.
12. `command.test.ts` "stops a running command on pause and on delete": the run is `failed` with the reason `stopped` and its process group is gone.
13. `automations.test.ts` "pauses and deletes without ending a conversation action that is still going": the run stays `running` after both controls and its conversation stays.
14. `command.test.ts` "settles a command a restart interrupted, and keeps one that finished": the live command is `failed` with `stopped when the server restarted`, no process is left, the finished command keeps its exit code 4 and output without a second start.
15. `automations.test.ts` "offers only the events of enabled extensions": the `kinds` reply lists `tester.happened` and `tester.other` while that extension is enabled and nothing while it is disabled. The dialog's selector draws the options of the contract.
16. Same file, "matches an event only when its filter agrees with the event data".
17. Same file, "never lets an automation set itself off with an event of its own run": an event about the run's conversation does nothing, one about another conversation fires.
18. Same file, "ignores a stored record of an older shape, and names it in one notice": only the new record fires, `list` shows only it, and one notice names `old`.
19. Same file, "keeps firing without a condition, seven times in an hour and more": seven fires, still enabled, no skipped run.
20. A search of `extensions/`, `shared/`, `docs/`, `test/`, `AGENTS.md` and `README.md` finds no `automations.escalated`, `automation.json`, `FIRE [`/`DONE`, watcher agent, `escalationNotice`, channel destination, context condition or `automations.subscribed`.
21. `extensions/automations/README.md` holds the model, the provider contract and the command protocol; `docs/architecture/core-and-extensions.md` records why the engine owns firing and features contribute kinds.

### Checks

- `npx vp check`: formatting and no lint or type error (919 files).
- `node scripts/deps.ts`: 56 extensions, 122 edges, no cycles.
- `node scripts/pi-upstream.ts`: 36 couplings present and marked.
- Fast suite: 1664 tests, 1656 passed; the 8 failures are 30 s timeouts under load, and each of those 8 files passes alone (59 tests).
- e2e: `extensions/automations/test/e2e` (4), `test/e2e/agent-core.test.ts` (1), `default-destination` (4), `local-delivery` (2), `clear-conversation-routing` (1), `extension-resources` (1).
- Mutation, partial: 1320 of 1797 mutants of the changed sources were tested (352 killed, 281 survived, 18 timeout, 669 no coverage). The five-minute budget was passed because the engine is new code, and Stryker's Vitest configuration cannot reach the command action, which only the e2e test exercises.

### Divergences

1. The tool's operation argument is `operation`, not `action`: `action` now names the record's third part.
2. The dialog draws `At` and `Every` beside `Cron` (the mock draws one cron input); the three presets fill them. The trigger preview line matches the mock.
3. `kinds` is a new action for the dialog, and `describe` takes `{trigger}`; the `events`, `log`, `abort`, `escalate`, `subscribe` and `unsubscribe` actions are gone.
4. The command action's kind is `script` (the plan's list) and the dialog calls it "Run a command".
5. A wake fire records no count of the conversations it woke; the row states the configured targets.
6. `ultimate.automation-delivery` stays as the wake action's durable task, so its pause entry and task label stay. `delivery.ts` is deleted and the task lives in `providers/wake.ts`.
7. Removing project manifests removed the `test/e2e/default-destination.test.ts` test about them; the file keeps its four other tests.
8. One test seeds a record of the old shape with `schedule` and `prompt` fields, which criterion 18 requires.

## Evidence the landing audit asked for

### Criterion 2 and 13, the revision before the change

The base source (`20d4c0fc2`, the commit this branch was cut from) checked both behaviours with its own record format, in `extensions/automations/test/automations.test.ts`. I ran those two tests from a clean export of that commit (`git archive 20d4c0fc2` into `/tmp/base-src`, with the shared `node_modules` linked):

- `npx vitest run extensions/automations/test/automations.test.ts -t "catches up a missed fire"` at `20d4c0fc2`: 1 passed. It arms an `at` schedule, closes the host, moves the clock past the time, reopens, and asserts one run, then one more reopen and more time and still one run with `enabled: false`. That is the overdue-into-one-fire behaviour the new revision keeps.
- `npx vitest run extensions/automations/test/automations.test.ts -t "pause keeps a running profile run alive"` at `20d4c0fc2`: 1 passed. It pauses while a profile run is going and asserts the run is still `running`. That is the conversation run the new revision still leaves alone.

On this branch the same two behaviours are checked by "fires an overdue schedule once after a restart" and "pauses and deletes without ending a conversation action that is still going", both in `extensions/automations/test/automations.test.ts`.

### Criterion 10, the comparison with the approved mock

The dialog and the rows, from the worktree's own server at `/?conversation=27` (light theme, desktop width):

![The dialog with a schedule, a rate limit and a command](assets/ult-95.4/dialog-schedule-command.png)

Cron `0 9 * * 1-5` in `Europe/Vienna`, the preview `at 09:00 on weekdays (Europe/Vienna)` and `Next: Mon 14 Dec, 08:00 · in 1d 8h`, the condition `Rate limit · at most 6 fires per 1h` on one line, the action `Run a command` with its help, the `Command` textarea and the secrets field. It matches `form-mock.png`, whose left state is the same four groups.

![The dialog with an event and a wake](assets/ult-95.4/dialog-event-wake.png)

The event `workspaces.landed`, the filter `target` / `main`, the action `Wake a conversation`, the `Wake` input `@ultimate` and its help line `An @name follows the standing agent; #12 is one conversation. Comma to wake several.` It matches the mock's right state.

![The two rows](assets/ult-95.4/rows.png)

`Nightly PR check A1` with `at 09:00 on weekdays (Europe/Vienna) · at most 6 …`, `● scheduled · next in 1d 8h`, `0 fires`, `Run now` and `…`; `Landing notes A2` with `on workspaces.landed where target=main · wakes …`, `● watching · 0 fires today`. Same order and controls as the mock's two rows.

Two differences, both recorded under Divergences: the dialog shows `At` and `Every` beside `Cron`, and the words line truncates in the narrow right panel.

### Criterion 20, the channel destination sentence

`docs/settings.md` still said "A `channel` destination is not supported yet." That sentence is removed; the paragraph now says only that an automation keeps its recipients when the default changes. A search of `extensions/`, `shared/`, `docs/`, `test/`, `AGENTS.md` and `README.md` now finds no `channel destination`, `automations.escalated`, `automation.json`, `FIRE [`, watcher agent, `escalationNotice`, context condition or `automations.subscribed`.

### Files the plan's list did not name

These belong to the same approved change; the plan's list named their neighbours:

- `extensions/pause/server.ts`: the pause policy holds only phases that wait on other work. `ultimate.automation-run` became `ultimate.automation-conversation`, and the wake action's durable delivery keeps `ultimate.automation-delivery`, so its `deliver` phase must stay listed.
- `extensions/side-chat/refs.ts`: the note's `change` field allowed `'subscribed to'`, which nothing produces now.
- `extensions/tasks/kinds.ts`: the task labels live here, not in `extensions/tasks/server.ts`, which named only the facts reader.
- `extensions/tasks/test/web/tasks-kinds.test.ts`: the label case for the new task kind.
- `tsconfig.web.json`: the browser type program must list `extensions/automations/types.ts` and `schedule.ts` because `refs.ts` imports them.

### Criterion 10 and 20, the audit's remaining findings

- The two dialog screenshots were retaken at 1440 × 1250 in the same session, so each state is whole: the Schedule + Run a command state with the condition `Rate limit · at most 6 fires per 1h`, and the Event + Wake a conversation state with `Condition: None` and the `Text` field visible. Both are under `backlog/assets/ult-95.4/` and linked above. The dialog's `At` and `Every` fields beside `Cron` remain the one difference from the mock, and the approved plan's divergence note records it.
- `extensions/coding-workflow/README.md` said the coordinator also sends "extra automation escalation messages". That bullet now reads `- Side-chat notes.`. A search of `extensions/`, `shared/`, `docs/`, `test/`, `AGENTS.md` and `README.md` finds no `escalat` at all, no `channel destination`, no `automation.json`, no watcher, no `FIRE [` and no `automations.subscribed`.

### Criterion 10, the user's decision on the schedule fields

Asked on a card and answered by the user: **keep one field per argument**. The dialog keeps `Cron` + `Timezone`, `At`, `Every` and the trigger help line, as the screenshots show. The approved mock draws one cron input; that difference is now the user's decision, not a leftover.

Reason: the fields show exactly what the record stores, and every extension's kind gets its fields drawn from its registration, so a provider needs no browser code. Matching the mock would put a parser between the dialog and the record for one built-in kind.

### Criterion 13, the base revision with delete

The base revision (`20d4c0fc2`) had no delete test with an active run, so I ran one against its own code from a clean export of that commit: a copy of its test file, with the pause case changed to `pause`, `resume` and then `delete` while the profile run holds.

`npx vitest run extensions/automations/test/base-delete.test.ts -t "delete leaves an active profile run going"` at `20d4c0fc2`: 1 passed. It asserts the ledger is empty, the run is still waiting on its tool, its conversation exists, and releasing the tool lets the conversation answer.

On this branch the same two controls are covered by "pauses and deletes without ending a conversation action that is still going".

### Criterion 10, the rows now read like the mock

The audit's row finding was real, so the row changed rather than the note:

- The words line wraps to at most two lines instead of truncating, so the action words are always visible: `at 09:00 on weekdays (Europe/Vienna) · at most 6 fires per 1h · runs a command` and `on workspaces.landed where target=main · wakes @ultimate`.
- The expander counts the runs it opens, `1 run` or `0 runs`, as the mock's `4 runs` and `2 runs` do. Its tooltip keeps the lifetime fire count.
- With a fire recorded, the row shows the mock's last line: `waits for the command · output kept`.

`rows.png` was retaken from the worktree's own server with one command run recorded. Checks: `npx vitest run extensions/automations/test/web/automations-panel.test.ts` 9 passed, with the new assertion that the expander counts runs; `npx vp check` 1031 files formatted and no lint or type error.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Automations is now generic. One durable record is `{trigger, condition?, action}` and each part is a registered kind that any extension supplies, so the engine keeps only what must be durable: the record, the timer that survives a restart, the fire, the run, the tool and the panel.

The engine is `extensions/automations/{engine,ledger,registry,runner,server,schedule,types,refs,api}.ts` and the six shipped kinds are in `providers/{schedule,event,rate,wake,conversation,script}.ts`. `registry.ts` holds `registerTrigger`, `registerCondition` and `registerAction`, which is how another extension adds a kind; `api.ts` exposes them, and the panel and the dialog draw a kind's fields from its own declaration. The previous policy modules are gone: `supervisor.ts`, `delivery.ts`, `support.ts`, `destinations.ts`, `triggers.ts`, `scheduler.ts`, `agents/watcher.md`, `supercoordinator/escalations.ts` and `shared/automation-escalation.ts`.

Landed on `ulti-agent-main` as fe9b79541 and in the parent repository as 01134b11, pushed to origin. Verified in the branch: `npx vp check` (1030 files formatted, no lint or type error), `node scripts/deps.ts` (56 extensions, 120 edges, no cycles), `node scripts/pi-upstream.ts` (32 couplings), the automations fast and web tests (22), the command e2e (4), the agent-core, conversations-reopen and codemode tests (30), and e2e agent-core (5). Criterion 13's base-revision case ran at 20d4c0fc2. Mutation testing ran partly: 1320 of 1797 mutants, because the run passed the five-minute budget on new code and Stryker's Vitest configuration cannot reach the command action.

Two fixes came from the landing: the branch merged the chapters removal (ULT-95.3) and the History removal (ULT-95.9), so a command keeps one run folder per project home; and `ledger.ts` gained a `migrate` after the host showed "Document 30 (ultimate.automations) requires migration from version 3" on a home that ran the previous automations. The migrate keeps stored records as they are, so a record of the old shape stays in place, `usable` skips it and one notice names it, as criterion 18 asks. Checked on a copy of that home: the server opened with no error and the list returned no records.
<!-- SECTION:FINAL_SUMMARY:END -->

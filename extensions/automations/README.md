Durable schedules, domain events, context thresholds and supervised scripts, with actions that start prompt runs or wake subscribed conversations. One `automation` tool and session ledger; requires core `subagents` and `messages`. Ordinary triggers and notifications do not load script support. Scripts use tokens for setup and repair, not waiting; prompt runs cost tokens on every fire.

## Choose an automation

If a request needs a reminder, subscribe the intended conversation. If each trigger needs fresh work, supply a prompt. If a condition needs an external check, use a watched script. When the temporary watch ends, remove it. Do not create a watch for an active goal that already has its own reminder.

The `automation` tool describes the choices and operations. This document holds trigger syntax and repair steps.
The system section shows enabled trigger summaries. Use `automation list`, `runs`, or `log` for details.

## Triggers

Exactly one per automation:

- **Schedule.** `cron "0 9 * * 1-5" Europe/Vienna`: five fields (minute, hour, day of month, month, weekday) with
  numbers, lists, ranges and steps; Sunday is 0 or 7; the timezone defaults to the machine's. `at
  2026-12-01T09:00:00Z` or `in 30m` / `2h` / `1d` fires once, then disables (prefer explicit ISO offsets). `every 15m`
  is an elapsed interval of at least one second (units s, m, h, d). Overdue fires run once after a restart; an
  overlapping prompt run is recorded as skipped. Editing other fields keeps the next fire time; resuming a spent
  one-shot is refused until its time is updated.
- **Event.** `event: {name, where?}` fires for matching domain events after creation or resume. `automation events`
  lists the supported names and filter fields. `where` compares top-level data with strict equality; a value `@name`
  stands for that standing agent's conversation when the event comes, so `conversations.compacted where
  conversation=@ultimate` follows @ultimate across chapters. Events from the automation's own prompt runs are ignored.
- **Context.** `condition: {metric: 'context', of: '@name' | '#id', above: 80, cooldownMs?: 3600000, idleFor?}` fires
  when the conversation's context crosses `above`, then re-arms only after it drops below `above - 10`. The cooldown
  counts from the condition's own last crossing, not manual runs. With `idleFor` (ms) it also waits until the user gave
  `of` no input for that long (`idleFor: 0` on update removes it). Dream ships two of these on `@ultimate`
  (`extensions/dream/README.md`).
- **Script.** `ask` instead of a schedule: a `watcher` agent writes an executable `run`, tests it by hand until one
  check succeeds and calls `automation resume {id}`. Stdout `FIRE [text]` fires; stderr and other stdout are progress. `once` (default true)
  makes the first FIRE finish the automation. A recurring script may print `DONE [text]` and exit 0 to stop cleanly.
  Any other unplanned exit wakes only the watcher, to repair or escalate. The third failure in a row (a FIRE or an hour
  of running resets the count), or a watcher whose turn ends mid-repair, escalates instead: the script stops as
  `failed`, and subscribers get `automations.escalated`. With `supercoordinator`, the active coordinator also gets the
  same input. See [Escalation alerts](#escalation-alerts).
  Pausing stops the watcher's turn and its queued inputs, deleting also concludes it, and briefs or failures still on
  their way to a stopped automation's watcher are dropped. A watcher cannot create automations, nor resume one its owner
  paused.

## Actions

Each automation has one or both:

- `prompt` starts a fresh run conversation per fire, labelled `automation`, titled with the name and local fire time; a
  nonempty FIRE text is appended as `\n\nFired: <text>`. Runs record status and the first answer line; the ledger keeps
  the last 50 per automation. An `ask_user` call waits for its answer, so an overlapping fire is recorded as skipped;
  the same call with `wait: false` holds nothing, so the run ends and the schedule continues, and its answer later is
  an ordinary turn in the run's conversation, not a new run result.
- `subscribers` wakes existing conversations with an `automations.fired` input `{id, name, text}`. A subscriber is
  `#12` or a standing agent's `@name`, resolved at delivery, so `@ultimate` follows it across chapters.

`destination` is the explicit form of one subscriber. `{kind:"conversation", address}` takes `12`, `#12` or `@name`
and uses the same subscriber path. `{kind:"channel", channel, instanceId, address, threadId?}` passes format checks,
then fails with `Channel delivery is not supported` before any write; channel delivery is reserved for Phase 6.
`destination` cannot be combined with `subscribers` or `to`. On update, a conversation destination replaces the
subscriber list.

Without either, create subscribes the caller; nothing may leave an automation with neither. To be reminded, subscribe:
a prompt run costs a whole agent turn per fire. The seventh fire within an hour pauses the automation instead,
escalating with `Fired more than 6 times in an hour; paused`. Only fires that start a run or wake a subscriber count:
one skipped beside a still-working run starts nothing, so a long deploy run does not pause its train. Subscribers receive this notification without a
coordinator.

`delivery.ts` owns the existing `ultimate.automation-delivery` task kind and stored input. `supervisor.ts` loads only
for script operations, existing script records, script process cleanup, and trusted project manifests. If the file is
absent, ordinary schedules keep working, explicit script requests fail, and stored script records stay unchanged.

An optional `agent` runs prompt runs with that definition's instructions, tools (minus `automation`, and `subagent`
unless its `tools` lists it), model and thinking, discovered as in subagents; its isolate is ignored and unknown names
are refused. Without one, runs copy the root agent minus the automation tool, on the default model.
`model {provider, modelId}` and `thinking` override either. Enabled automations add a line each to the prompt, such as `when @ultimate context ≥ 80%`.

## Tool

`automation` is replay-safe and takes `events`, `list`, `create`, `update`, `pause`, `resume`, `run`, `runs`, `log`,
`abort`, `escalate`, `subscribe`, `unsubscribe`, `delete`. Its receipt and `list` give each scheduled automation's next
fire in UTC and from now (`next: 2026-11-20T13:00:00Z, in 18h`), so a wrong day shows at once.

- `create {name, schedule?|ask?|event?|condition?, once?, secrets?, prompt?, agent?, model?, thinking?, subscribers?,
  scope?, slug?, to?, destination?, key?}`. `key` makes it idempotent: a key an automation already has returns that automation.
  New ids are `A<n>`; project scripts use slugs.
- `update {id, …, destination?}` may switch between schedule, event and condition; a script stays a script. `subscribers` replaces
  the whole list; `subscribe` / `unsubscribe` change one. The `notification` mode (default) sends `automations.fired`
  at fire time. The `result` mode requires a prompt and sends `automations.finished` instead, with the answer or
  failure. An aborted run sends no result. Removing the prompt returns its subscriptions to notification mode.
  The run result and delivery task commit together. Pi Durable resumes the task after restart, with stable request IDs
  and a saved conversation ID for each resolved `@name` result target.
- `pause` / `resume`; `run` fires now, or relaunches a script; `runs {id}`; `abort {id, runId}`; `log {id, lines?}`
  (default 50, at most 2000); `subscribe {id, to?, mode?}` / `unsubscribe {id, to?}` (default the caller); `escalate {id, reason}`;
  `delete` keeps files and conversations.

Lifecycle events: `automations.started`, `.fired` `{id, text, fire}`, `.done`, `.exited`, `.escalated`
`{id, name, reason}`.

Change events: `automations.created` and `automations.subscribed`, each `{id, caller?}`. Automations emits them in
the commit that records a new automation, a new subscriber, or a changed subscriber mode. `caller` is the actual
calling conversation, before side-chat attribution. A keyed create that returns an existing record, a receipt replay,
or an unchanged subscription emits nothing. The events carry no prompt, script, or secret.

## Escalation alerts

Automations decides when to escalate and emits `automations.escalated`. It delivers the input to the saved subscribers
as before. It has no optional workflow point and does not choose an extra recipient.

`supercoordinator` reacts to the event and sends the same input to the active standing coordinator. Both paths use
`escalationNotice` (`shared/automation-escalation.ts`): the same text, entry, and request ID
`automations:<id>:<event>:escalated`. Pi Durable deduplicates the request ID for each recipient conversation. Thus a
coordinator that is also a subscriber, by number or by `@name`, gets one input. Each path pins its resolved recipient in
its task before it submits. Without `supercoordinator`, the subscribers still get the alert. A failure of the extra
alert does not stop subscriber delivery.

## Script files

User scripts live in `~/.ultimate/automations/<project>/<id>/`: executable `run`, persistent `state/`, `output.log`
(about 2000 lines / 256 KiB) and `pid`. A user script starts in this folder, not in a repository, so it passes the
repository or path explicitly (`gh --repo`, `git -C`, absolute paths). Ids restart in every chapter, so a chapter after
the first keeps its scripts in `<project>@<chapter>/<id>/` instead; the first chapter's folders stay where they were,
and switching chapters never shares a folder. Scripts get `AUTOMATION_ID` and `AUTOMATION_STATE`, plus only the named
`secrets` from Secrets; records never hold their values. Script state must survive a restart: open stops leftover
processes and relaunches enabled running scripts.

### Project automations

Commit shared scripts as:

```text
<project>/.ultimate/automations/<slug>/
  run                 executable, committed
  automation.json     {"name":"…","ask":"…","once":false,"secrets":["GH_TOKEN"]}
```

`ask` is required; `name` defaults to its first 80 characters and `once` to true. A file can name its recipient with
`to` (`@name`) or `destination`, but not both. Slugs match `^[a-z][a-z0-9-]*$`, at most 63 characters. Runtime state
stays machine-local.

Without a recipient in the file, discovery uses the target stored on this machine first. Next it uses `defaultDestination` or, if unset, the optional coding coordinator. As a last choice, it uses the caller that published the file. Implicit recipients stay local. Explicit `to` and `destination` values stay in the file. The condition form uses the configured address as its initial value.

If no usable recipient is available, discovery keeps any existing record and reports a notice. It refuses `run` and `resume` until the file is usable. An unsupported channel destination is handled the same way. Old files are never
rewritten, and a bad recipient is never treated as a removed file.

A watcher copies its model and tools from the caller, else the optional coding coordinator, else the runtime template
with the host's default model. Discovery checks a named recipient's format only; delivery resolves it, as before. Saved recipients are not checked
again, and an update rewrites a broken file from the record, as before.
Discovery runs only in a project chosen as local: a new manifest becomes a stopped record with an idle watcher, never
starting itself; changed manifests update it; a removed folder or revoked trust forgets it. `delete` forgets the record,
not the folder. `run` executes from the host checkout; a watcher's repairs edit the committed file, and a branch's
edits apply after landing.

## Service and browser API

`AutomationsApi` (`api.ts`, token `automations`, used with `want`) offers `create(args)` (`subscribers` stand in for a
caller; `key` makes it safe to retry), `delete`, `resume`, `pause`, `run` and `status`, each returning the record with
`alive`. Mutating methods commit: call them outside transactions, and from a reactor do not await them.

`POST /api/extensions/automations/actions/<operation>` with `{args}` returns `{result}` for every tool operation, plus
`describe {schedule}` → `{schedule, description, next}` (up to three fire times) and `script {id}` → `{path, text}`
(first 64 KiB). `list`, `log` and `script` are poll actions. Session state is read through `list` and `runs`, not
exported as a document.

## UI

States share one word and colour (`parts.tsx` `lookOf`), worst first: failed (red), investigating (yellow), writing or
working (purple), watching or scheduled (green), paused and done (grey).

- **Automations tab** (right panel, after Activity; palette "Automations…"): every automation, worst first, with its
  trigger in words, state line, what a fire does, an enable switch, Run now or Restart, Edit and Delete. A script's
  "script" opens its watcher beside the script detail (pid, uptime, exit, fires, live output or source). Expanding a
  row lists its runs. The panel follows the shown conversation: a watcher shows its script.
- **Sidebar** (`sidebar.top`): up to five active automations, hidden when none; **status-line chip**: the active count
  in the worst colour. Both open the panel.
- **Transcript:** the `automation` call and the inputs `automations.fired`, `.failed`, `.escalated`, `.writing` render
  as folding cards.
- **Form:** New asks the trigger first. "When something happens" takes the ask in plain words, keep-watching, "Wake
  this conversation" (on by default) and an optional prompt; "On a schedule" takes name, prompt and a preset or raw
  schedule with a live preview from `describe`. The agent picker's Configure opens the definition over the bus
  (`subagents:open-definition`, then `subagents:definition-closed`).

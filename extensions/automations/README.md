Durable automations: one record of a trigger, an optional condition and an action. Any extension adds a trigger, a condition or an action as a kind. This extension owns the ledger, the timer, the fire path, the tool and the panel. It needs core `subagents` and `messages`.

## The record

An automation is one durable record:

```text
{ id, name, enabled, createdAt, updatedAt,
  trigger:   { kind, …its arguments },
  condition: { kind, …its arguments },   optional
  action:    { kind, …its arguments },
  fires, lastFireAt, nextAt, scheduler,
  runs: [ { id, firedAt, finishedAt, outcome, reason, output, exitCode, conversationId } ] }
```

`outcome` is `running`, `done`, `failed` or `skipped`. The ledger keeps the last 50 fires of each automation.

The engine arms a timer only for a trigger that names a next time. A trigger that waits for something else, such as an event, is never armed on a clock.

```text
automation create {
  name: 'Nightly PR check',
  trigger:   { kind: 'schedule', cron: '0 9 * * 1-5', tz: 'Europe/Vienna' },
  condition: { kind: 'rate', max: 1, per: '1h' },
  action:    { kind: 'script', command: 'gh pr checks 812 --repo example/app', secrets: ['GH_TOKEN'] }
}
```

## A fire

1. The condition decides: it returns the reason to skip, or nothing to go on.
2. The action does the work in the fire's transaction.
3. The run records what the action returned: its outcome, its output, its exit code, its reason.
4. The engine emits `automations.fired` `{id, text, fire}`.

A record whose trigger, condition or action kind is not registered never fires, and its row names the kind. It fires again as soon as that kind registers: a registration arms every stored record again.

A condition that refuses a fire records the run as `skipped` with the reason, and the action does nothing. A fire whose action is still going is decided by that action: the `conversation` and `codemode` actions skip a fire during their own run, and a command action starts another copy.

## The kinds that ship

| Group     | Kind           | Arguments                          | What it does                                                                                                                                                                                         |
| --------- | -------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trigger   | `schedule`     | `cron` + `tz`, or `at`, or `every` | Fires on a clock. Cron takes five fields; `at` takes an ISO time or `in 30m`; `every` takes `15m`.                                                                                                   |
| Trigger   | `event`        | `name`, `where?`                   | Fires on an event an enabled extension declares, with an optional filter on its top-level data.                                                                                                      |
| Condition | `rate`         | `max`, `per`                       | At most `max` fires in `per`. `max: 1` is a debounce.                                                                                                                                                |
| Action    | `wake`         | `to`, `text?`                      | Sends the fire to existing conversations: `#12` is one conversation, `@name` a standing agent.                                                                                                       |
| Action    | `conversation` | `prompt`, `agent?`                 | Starts one conversation per fire, labelled `automation` and titled with the name and the fire time.                                                                                                  |
| Action    | `codemode`     | `script`, `agent?`                 | Runs a codemode script in one new conversation per fire, labelled `automation` and titled with the name and the fire time, with the agent's tools and no model turn. Needs the `codemode` extension. |
| Action    | `script`       | `command`, `secrets?`              | Runs a shell command to completion in the automation's own folder. See [Commands](#commands).                                                                                                        |

`where` compares top-level event data with strict equality. An event cannot fire the automation that emitted it.

An automation run is the conversation that one fire of the `conversation` or `codemode` action starts. It does work that must start without a person, on a schedule or on an event. A `conversation` run starts from the action's `prompt`, runs the `agent` definition when the action names one, and records the outcome of the run at its first answer. A `codemode` run holds the single `codemode` call of the action's `script`, uses the `agent` definition's tools, and records the outcome of the run when the script ends. It can message the user and any agent. [Kinds of conversation](../../docs/architecture/conversations-and-branches.md#kinds-of-conversation) compares it with the other kinds.

The seven kinds (`schedule`, `event`, `rate`, `wake`, `conversation`, `codemode` and `script`) are the first providers of their own contracts. The engine uses the same code path for them as for a kind another extension registers.

## Extend it: a provider

The kinds are a [kind registry](../../docs/extensions/registries.md). Register a kind through the service in `api.ts` from `onOpen`, and call the returned function in `onClose`. The registry outlives a reload of this extension. The cleanup permits the next load to register the kind again with the new provider. Without cleanup the old provider stays registered, and the next registration throws. A harness release empties the registry, and each extension registers its kinds again in `onOpen`. The seven built-in kind names (`schedule`, `event`, `rate`, `wake`, `conversation`, `codemode`, `script`) are reserved for this extension in their groups: its open replaces any provider of the same group registered under them, and another extension must use other names.

```ts
let remove: (() => void) | undefined
host.onOpen(async () => {
  remove = host.need(AutomationsApi).registerTrigger('webhook', {
    label: 'From a webhook',
    help: 'Fires when the webhook answers.',
    fields: [{ name: 'path', label: 'Path', control: 'text', required: true }],
    check: (args) => ({ path: String(args.path) }),
    describe: (args) => `from the webhook at ${String(args.path)}`,
    next: (args, after) => after + 60_000, // omit for a trigger that waits on a source
    matches: (args, event) => event.name === 'my.thing', // omit for a clock
    verify: async (args) => {}, // optional checks that need the host
  })
})
host.onClose(async () => {
  remove?.()
  remove = undefined
})
```

A provider's parts:

- `label`, `help`, `fields`: what the dialog lists and draws. A field names its argument and picks a `control`: `text`, `number`, `textarea`, `select`, `list`, `where`. The dialog renders them, so a kind needs no browser code.
- `check(args)`: validate what the tool or the dialog sent. Throw a readable message. Return what is stored.
- `describe(args)`: the row's words.
- Trigger: `next(args, after, previous)` gives the next fire, or `undefined` when it has none left; `matches(args, event)` says whether an event is this trigger's fire.
- Condition: `refuse({args, automation, now})` returns the reason to skip, or `undefined`.
- Action: `fire(context)` does one fire. It returns a patch for the run now, or `running` and settles later through `context.settle`. `stop(context)` stops a run that is still going, whether this server started it or adopted it, which `pause` and `delete` call; without it the engine leaves that work alone. `recover(context)` adopts or settles a run a restart left: it returns a patch to settle the run now, or nothing to leave it `running` for its work to settle later.
- `verify(args)`: optional; checks that need the host, such as a conversation that exists.

`fire` gets the fire's `tx` and `ctx`, so everything it changes commits with the fire. A durable task it creates in that `tx` may take longer than the fire. Work outside the transaction goes in `context.after(work)` and runs once the fire commits.

An unknown kind fails with `Unknown trigger: <kind>`, `Unknown condition: <kind>` or `Unknown action: <kind>`, before any record exists. A kind registered twice throws.

## Commands

The `script` action runs its command to completion, one copy per fire.

```text
~/.ultimate/automations/<project>/<id>/
  state/                     AUTOMATION_STATE
  runs/<run>/
    output.log               stdout and stderr, the last 2000 lines / 256 KiB kept
    exit                     the exit code, written by the process itself
    pid                      the process group, read by the next start
```

- The command starts through `/bin/sh -c` in the automation's folder, in its own process group, with `AUTOMATION_ID`, `AUTOMATION_STATE` and only the named secrets from Secrets; a missing or disabled secret gets an empty value. A record never holds a secret value.
- The command's stdout and stderr go straight to `output.log`, not through a pipe to the server. Its output is therefore on disk while it runs and does not depend on the server that started it.
- The command runs in a subshell, so its own `exit` still lets the wrapper write its code to `exit`; the wrapper writes the exit code on every end. The outcome survives a crash of this server.
- A command continues when the server restarts, and the next server adopts it: while the `pid` file names the same live process (its start time in `pid.start` matches), the run stays `running` and settles with the command's real exit code and output when the command ends. Long-running work is not lost by a restart, and no second copy of the command starts.
- A run that wrote `exit` before the restart keeps its code and output, and does not start again. A run whose command is gone without an `exit` file is recorded `failed` with the reason `the command ended without an exit code` and keeps the tail of `output.log` in its record.
- `pause` and `delete` stop the whole command: its own process group and every descendant's group, such as the group GNU `timeout` starts for its command. A run this server started and a run it adopted are both stopped. `pause` records the run `failed` with the reason `stopped`, keeps the tail of `output.log` in its record, and gives it no exit code; `delete` removes the automation record.
- Each command gets an `owner` file as an inherited file descriptor 3. On Linux, a descendant that keeps the descriptor is found through `/proc/<pid>/fd/3` even after its parent exits, its session ends, or a new session reuses the session id. The marker lookup is Linux-only: on macOS the stop uses the pid start time, process groups, and parent-chain tracking only; a macOS descendant that loses its parent before a scan, even in the original session, is outside the guarantee. The stop does not use a kernel container such as a cgroup or pid namespace: a descendant that starts a new session after its parent exits and closes the inherited descriptor on Linux, a macOS descendant that loses its parent before a scan, and an unrelated session that reuses the session id between scans are outside the guarantee.
- A non-zero exit is recorded as `done` with its code: the command finished, and its check said no.

## The service and the tool

`AutomationsApi` (`api.ts`, token `automations`, used with `need`) offers `create`, `delete`, `pause`, `resume`, `run`, `status` and `read`, plus `registerTrigger`, `registerCondition` and `registerAction`. Methods that change the ledger commit: call them outside a transaction, and from a reactor do not await them.

The `automation` tool is replay-safe and takes `operation`: `list`, `kinds`, `describe`, `create`, `update`, `pause`, `resume`, `run`, `runs`, `delete`. `kinds` lists every registered kind with the fields the dialog draws. `describe` previews a trigger's next fires. `condition: null` on an update removes the condition.

## Events

- `automations.created` `{id, caller?}`: a record was written. `caller` is the actual conversation.
- `automations.fired` `{id, text, fire}`: a fire ran its action. `text` is the event's summary, or empty.

A wake fire also delivers `automations.fired` `{id, name, text}` to each target through the messages service, once per run and target.

## UI

- **Automations tab** (right panel, after Activity; palette "Automations…"): every automation, worst first, with its trigger, condition and action in words, a state line, an enable switch, Run now, `…` with Edit and Delete, and its runs. A row whose kind is not registered says so and offers no Run now. A running script run shows the live tail of its `output.log` open below the run line, read about each second while the block is open; folding the block or the end of the run stops the read, and the end of the run folds the block unless the user toggled it. A finished script run shows its recorded output folded. Live and finished output render ANSI colour codes as colours. Other actions show no live output.
- **Sidebar** (`automations.section` in `sidebar.main`): up to five active automations, hidden when none; **status-line chip**: the active count in the worst colour. Both open the panel.
- **Transcript**: the `automation` call and the `automations.fired` input render as folding cards. The transcript's
  input strip reads `automations.fired` through the core `InputSummary` point (`ultimate.inputSummary`): the
  automation's name, the success fill and edge, the green dot, and `fired` with `: text` when the fire has text.
- **Dialog**: New asks for a name, a trigger kind, an optional condition and an action kind. It draws each kind's fields from the registered contract, suggests the schedule presets, and previews the next fire times.

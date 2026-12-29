Start a command that runs on after the call, then read its state, its output and its exit code, wait for it, and stop it. The `process` tool starts one process at a time; each running process is a row in the Tasks panel and a card in the transcript with a Kill button. A process that ends outside its own `run` call tells the conversation it ended.

Use it for a dev server, a build, a test suite or a deploy. `bash` runs a command to its end and keeps no handle on it, and a command that a steer or the 600 s tripwire cuts has no state left; a `process` keeps going past the call, and keeps what it printed.

## The operations

One tool, `process`, with an `operation`:

| Operation | Arguments                 | Result                                                                                                                                          |
| --------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `run`     | `command`, optional `cwd` | The record: its id (`p1`), its pid, and the state `running`, or `done` with the exit code and the output when the command ended within a second |
| `wait`    | `id`, optional `timeout`  | The record and the last 200 lines when the process ended, or the record, the tail and a line that it is still running at the wait's cap         |
| `status`  | `id`                      | The record with the last 200 lines of its output: the state, the exit code or the reason it stopped                                             |
| `output`  | `id`, optional `lines`    | The last `lines` lines, 200 without it                                                                                                          |
| `list`    | nothing                   | The processes this conversation started, newest first                                                                                           |
| `kill`    | `id`                      | The record, stopped: its group is signalled and its reason is `killed`                                                                          |

`run` waits until the command ends or one second passes, so a command that fails at once reports its exit code instead of looking started. The command starts in the conversation's working folder, or in `cwd` from it, with the same environment as `bash`: the host's, without the Vite server's `NODE_ENV=development`. An unknown id fails with `Unknown process: <id>`. Before `run` starts the process, it runs the guard checks of the `coding-tools` guard registry (`ToolGuards` in `coding-tools/api.ts`), so a check that refuses the command fails the call and starts no process.

## Waiting on a process

An agent that wants a build's result calls `wait` instead of sleeping and asking `status` again: one call blocks until the group ends, then returns the record and the tail of the output. A `wait` ends in one of these ways:

- The process ends. The result is the record with its exit code, or the reason it stopped.
- The wait reaches its cap. The cap is 600 s, the bash tripwire's ceiling, and `timeout` in seconds overrides it for that call. The result is the record and the tail with a line that the process is still running; the process keeps going, and the agent waits again. `timeout: 0` returns at once.
- A steering message arrives in the conversation. A wait would otherwise hold the steer until its cap, so the call ends with `[Interrupted by a steering message after 18s; p1 keeps running.]`.
- The user cancels the wait. It ends with `[Cancelled by the user after 18s; p1 keeps running.]`.

A process that ends in the same moment as one of those notices counts as ended: the record decides, and a clean end is never reported as an interruption. No path of a wait stops the group.

## The end of a process reaches the conversation

The durable task that watches a process already waits for the end of its group, and it then leaves one input in the conversation that started the process, with the entry kind `processes.ended`: how the process ended, its exit code or its reason, and the last 20 lines it printed. The whole tail stays one `output` call away. The input is a steering message, so an idle agent is woken and a busy one gets it at its next boundary. Both routes work together: an agent may wait on the process, or end its turn and be woken.

Two processes send no notice. One that ended inside its own `run` call, because that result already carries the end and creates no task. And one whose conversation concludes while it runs, because the conclusion stops it and stops its task with it. A process that a restart or a close stopped does send one: the watch resumes and reads the end from the record.

The notice is a steering message, so it ends a running `wait` in that conversation, also one on another process. That ends with the interruption notice and its process keeps running.

## One record per process

A record is a folder, `~/.ultimate/processes/<project>/<id>/`:

- `meta.json`: the command, the folder it runs in, the conversation that started it, when it started, and the tool call that started it.
- `output.log`: what it printed. A read keeps the last 2000 lines or 256 KiB.
- `pid` and `pid.start`: the group's leader and its start time, so a restart signals only a group of ours.
- `exit`: the command's own exit code, written by the shell that runs it, so a crash of the server keeps it.
- `stop`: why it stopped, when it did not end by itself.
- `ended`: when it ended.

The record outlives the process: what a process printed and how it ended stay readable after it is gone.

## Lifetime

A process stops when any of these happens:

- Its conversation concludes. Each running process is a durable task of kind `processes.run`, owned by the conversation that started it, and concluding a conversation aborts its tasks; the task's abort stops the group. A landing that concludes a branch therefore stops the processes in its worktree.
- The host closes. Every group this process holds is signalled, and each record says `stopped when the server closed`.
- A restart finds it. The next server reads the pid files of the records that were running, stops those groups, and records `stopped when the server restarted`. A record whose exit code is already written keeps it.
- The agent or the user kills it. The record says `killed`.

A process never outlives the host that started it, and no host adopts one. A descendant that leaves its process group (`setsid`) is not hunted: a kill empties the group.

## The panel and the cards

While a process runs, its task is one row in the Tasks panel's **Processes** group, named after its command, with its elapsed time. The row goes when the process ends (`extensions/tasks`).

The transcript's `run` card shows the state icon, the tool name, the command and the record id, with the elapsed time while it runs and the exit code when it ended. A running card has a Kill button, which calls the `kill` action with that record's id. A stopped card shows `stopped` in the header and its reason as the first line of its body. A card folds when its process ended by itself, as the Bash card does. A stopped card stays open, so its reason shows. A call that is not `run` is titled by its operation and id, such as `kill p3` or `status p1`, not by the command, so two cards of one process differ (ULT-21). The card asks `status` each second while the process runs, so its output grows as the command prints.

A `wait` card is named after the command it waits for, and its header reads `wait p1 18s`: the call, the process id and the time waited. Then it reads how the wait ended: `still running` at the cap, `cancelled` when the user cancelled it, `interrupted` when a steering message ended it, `stopped` when it returned the end of a stopped process, and `exit 1` in red for the end of a failed process or `exit 0` for a clean one. The card asks `status` each second while the wait blocks, so its output grows. A running wait has a ×, which calls the `cancel` action with that call's id and the tooltip `Cancel this wait; the process keeps running`. A wait card folds once its call returns.

The end card (`processes.ended`) is drawn in the shape of the `run` card: the icon of the end (a check for exit 0, a cross for another code, the warning mark for a stop), the command, the id, the time it ran, and its exit code or its reason. A failed exit code is in red. It is folded when the process ended cleanly and open when it failed or was stopped, with the last lines it printed.

A `wait` card and an end card carry a ↗ that goes back to the `run` call that started the process. It shows only while that call is among the entries the page holds, and a click reveals it, opening a folded run when the call is inside one.

## Actions

The cards and the Tasks panel read and act through the actions in `refs.ts`: `status { id }`, `output { id, lines? }`, `list`, `kill { id }`, and the user-only `cancel { callId }`. The agent's tool is the same code, except for `cancel`. `status` and `output` are `pollActions`, so a card that asks each second does not fill the trace.

## Redaction

Process output is redacted before the extension returns or stores it. The `status` and `output` action results, the `run` and `wait` results, the running details that a `wait` call publishes and the `processes.ended` entry hold `[secret NAME]` in place of each stored secret value, in the raw and encoded forms that `lib/secrets.ts` matches. A secret whose redaction is off in the Secrets section stays as printed.

`output.log` on disk keeps the text the process printed, and a `processes.ended` entry stored before this change keeps its raw lines.

## The launcher, and how the tests run without a process

The extension takes its process groups from `ProcessLaunchers` (`api.ts`): `start` starts one, `stop` signals a group this server did not start, and `alive` says whether a group is still there. Without a provider it uses `groups` (`groups.ts`), which is `lib/process-group.ts`: one group per command, TERM then KILL, and a pid file that records the leader's start time.

A test provides its own launcher, so the fast tests prove each rule with a fake group and no spawned process; only `test/e2e/` starts a real one.

Start a command that runs on after the call, then read its state, its output and its exit code, and stop it. The `process` tool starts one process at a time; each running process is a row in the Tasks panel and a card in the transcript with a Kill button.

Use it for a dev server, a build, a test suite or a deploy. `bash` runs a command to its end and keeps no handle on it, and a command that a steer or the 600 s tripwire cuts has no state left; a `process` keeps going past the call, and keeps what it printed.

## The operations

One tool, `process`, with an `operation`:

| Operation | Arguments                 | Result                                                                                                                                          |
| --------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `run`     | `command`, optional `cwd` | The record: its id (`p1`), its pid, and the state `running`, or `done` with the exit code and the output when the command ended within a second |
| `status`  | `id`                      | The record with the last 200 lines of its output: the state, the exit code or the reason it stopped                                             |
| `output`  | `id`, optional `lines`    | The last `lines` lines, 200 without it                                                                                                          |
| `list`    | nothing                   | The processes this conversation started, newest first                                                                                           |
| `kill`    | `id`                      | The record, stopped: its group is signalled and its reason is `killed`                                                                          |

`run` waits until the command ends or one second passes, so a command that fails at once reports its exit code instead of looking started. The command starts in the conversation's working folder, or in `cwd` from it, with the same environment as `bash`: the host's, without the Vite server's `NODE_ENV=development`. An unknown id fails with `Unknown process: <id>`.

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

## The panel and the card

While a process runs, its task is one row in the Tasks panel's **Processes** group, named after its command, with its elapsed time. The row goes when the process ends (`extensions/tasks`).

The transcript's card shows the state icon, the tool name, the command and the record id, with the elapsed time while it runs and the exit code when it ended. A running card has a Kill button, which calls the `kill` action with that record's id. A stopped card shows `stopped` in the header and its reason as the first line of its body. A card folds when its process ended by itself, as the Bash card does. A stopped card stays open, so its reason shows. A call that is not `run` is titled by its operation and id, such as `kill p3` or `status p1`, not by the command, so two cards of one process differ (ULT-21). The card asks `status` each second while the process runs, so its output grows as the command prints.

## Actions

The card and the Tasks panel read and act through the actions in `refs.ts`: `status { id }`, `output { id, lines? }`, `list`, and `kill { id }`. None of them is user-only; the agent's tool is the same code. `status` and `output` are `pollActions`, so a card that asks each second does not fill the trace.

## The launcher, and how the tests run without a process

The extension takes its process groups from `ProcessLaunchers` (`api.ts`): `start` starts one, `stop` signals a group this server did not start, and `alive` says whether a group is still there. Without a provider it uses `groups` (`groups.ts`), which is `lib/process-group.ts`: one group per command, TERM then KILL, and a pid file that records the leader's start time.

A test provides its own launcher, so the fast tests prove each rule with a fake group and no spawned process; only `test/e2e/` starts a real one.

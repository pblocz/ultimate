`bash` has an optional instrumentation point, `coding-tools.bash` (`BashInstrumentation` in `api.ts`). A provider
prepares each call's execution, and its prepare step may be asynchronous. The provider finishes the call when it ends,
also after an error or a timeout. The tool takes the
provider when the call starts, so a reload or disable during the call does not change it. A provider failure is logged
and does not replace the Bash result. `project-git` provides it: commit trailers, the durable event
`coding-tools.committed` (`refs.ts`) for each commit made through `bash`, and the refusal of interruptible Git
commands that change things. See [project-git](../project-git/README.md). Without a provider, `bash` adds no Git
config and records no commits.

`ToolGuards` (`coding-tools.guards` in `api.ts`) is a guard registry of named checks that run before a `bash`, `process run` or `read` call starts. A contribution calls `register(name, check)` in `host.onOpen` and the returned remover in `host.onClose`; a duplicate or blank name throws. A check gets `{ tool: 'bash', command, commands, conversationId, callId }`, where `commands` is the word list of each simple command and `conversationId` and `callId` identify the call, or `{ tool: 'read', path, cwd }`. `refuseBash(command, { conversationId, callId })` runs the checks for a Bash command and `refuseRead(path, cwd)` for a read. A check returns a refusal message or nothing. The first message refuses the call as the tool error before the call runs, so `bash`, `read`, `process run` and their codemode nested calls are refused alike. A check that throws is logged and does not block the call. `secrets` registers `secrets.store` ([secrets](../secrets/README.md)) and `cli-permissions` registers `cli-permissions` ([cli-permissions](../cli-permissions/README.md)).

Pi's coding tools and how the transcript shows them: `read` as a numbered, highlighted excerpt; `write` with its size and content; `edit` as a unified diff with old and new line numbers; `bash` as a terminal with streamed output, exit status, and duration. `bash-command.tsx` parses the command with [unbash](https://github.com/webpro-nl/unbash) (display only): the card stays collapsed once finished (open while running or failed) and its header condenses the command to its programs: pipes as arrows, list operators between steps, repeats folded (`sed ×2 · rg → head`), a heredoc's target file, and a literal leading `cd` as the directory on the right. Expanded, each step gets a highlighted row and every heredoc body is highlighted by its target file or interpreter. Unparsable commands stay raw.

The read, write and edit cards draw their own header row (`FileHeader` in `web.tsx`), as `processes` does for its
cards, instead of the core `ToolHeader`. The path is a control of its own beside the toggle, so a click on it never
folds the card, and a button never holds another button. `ui.tsx` declares the web point `coding-tools.file-preview`
(`FilePreview`) for that control; the optional `file-preview` extension fills it and opens the preview of a path, as
[file-preview](../file-preview/README.md) describes. Without a provider, a card keeps the header it has: one toggle that holds the
path with the tool's name and the facts, and no preview control appears.

Bash calls without `timeout` have a 600-second tripwire ceiling. `ULTIMATE_BASH_TIMEOUT` overrides that default
in seconds and is read at each call; it must be positive and finite. A tripwire timeout stops the process and reports
how to request a longer explicit timeout. Explicit timeouts retain Pi's ordinary timeout error.

A bash call with `interruptible: true` (waits and polls: CI checks, deploys, a file appearing) ends early when a steer
is queued in its conversation: the tool watches the conversation's `pi.inbox` and cancels the command, which kills its
process, then returns the output so far followed by "[Interrupted by a steering message after Ns; …]" (last, so
tail truncation keeps it) as an ordinary result, so the run goes on and the steer is placed at the next boundary
instead of after the wait. Follow-ups never interrupt. A marked command that changes things (an `install` or `migrate` word, or what the
instrumentation provider names, such as `git push|commit|merge`) is refused with a hint to split it, so a steer can
never cut it mid-way.

A bash call whose command holds a `sleep` of 25 s or more fails before it runs (`long-sleep.ts`), with `Refused: this
command waits with sleep <N>, …` and the right way to wait: `process wait` for a command the agent starts (that sentence
is left out for an agent without the `process` tool, such as a reviewer), and a poll in one interruptible call with a
short sleep and a timeout, `until <check>; do sleep 2; done`, for a condition. The check reads the command as words,
not as text: a `sleep` counts only as a command, at the start or after `;`, `&`, `|`, `(`, a newline or a keyword such
as `do` or `then`. A `sleep` in quotes, a heredoc, a comment or an argument (`rg "sleep 30"`, `git commit -m "wait with
sleep 60"`) does not. Durations with a unit count in seconds (`4m` is 240 s), several arguments add up, and `sleep
infinity` counts as long. The refusal also applies with `interruptible: true` and a `timeout`, since a poll needs no long
sleep. The tool refuses instead of only advising because guidance alone did not stop agents from blocking a call for
minutes with `sleep 240; tail log`, also when the work had ended or failed at once. It does not look for other waits
(`timeout N`, `read -t`, a sleep inside a script that bash runs), for a sleep behind a wrapper or a path (`nohup sleep 60`,
`/bin/sleep 60`), or for several short sleeps in a row, and it has no flag to allow a long sleep: a fixed wait
runs as `process run` with `sleep`, then `process wait`.

Any running bash call can be cancelled from its card (the × next to its timer): the user-only action
`cancel {callId}` (`refs.ts`) records the call in the conversation's durable `coding-tools.cancelled` document, which
every bash call watches like the inbox above, so a cancel reaches a call started before an extension reload. The call
kills its command and returns the output so far followed by "[Cancelled by the user after 5m 09s; …]" as an ordinary
result; the run goes on and the card shows `cancelled`. A restart ends a running call anyway (Pi recovers it as
interrupted). Calls never remove their own marks, since one can land as a call ends; each cancel drops the marks of
calls no longer running, and a cancel of a call that is not running fails.

Pi's `prepare` hook only changes the command, cwd, and environment, not the timeout, so one wrapper injects the
default and formats execution timeout errors.

Bash commands start with `unset NODE_ENV`. The host's Vite server sets `NODE_ENV=development`
whenever it is unset, and every shell would inherit it: a project's tests would then run in development mode, unlike
in the user's own terminal or CI.

`server.ts` installs Pi Durable's read, write, edit, and bash tools (named `coding-tools`, like this folder). `web.tsx` registers one renderer per tool name under `tools`; `diff.tsx` turns the edit tool's `details.patch` (or Pi's display `details.diff`) into rows.

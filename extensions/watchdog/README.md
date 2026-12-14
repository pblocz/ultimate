Reports failed runs to their subagent owner, or to `defaultDestination` when there is no owner. If there is no usable recipient, or the recipient is the failed conversation, it records the failure and shows a notice without a new input. Idle branch reminders still go only to the optional coding coordinator.

A run fails with a provider error (`model_error`, `no_model`), or when restarts cut it off: the host stopped while the model was answering and no retry was left (`interrupted`), or the run was cut off Pi Durable's `restartLimit` times in a row (`restart_limit`). A run cut off by restarts is reported at once and never retried, because its last tool call may have partly run.

Provider errors classified as temporary by Pi, Claude Code relay responses that ended incomplete with status 200 or unknown, and model streams that stalled (`Model stream stalled: …`, which Pi does not retry by itself) get up to four continuations, after 1, 5, 15 and 30 minutes (`RETRY_DELAYS_MS`): a provider outage gets about 50 minutes to pass. Each continuation's request ID names the generation it continues (`watchdog-retry:<task>`); when that continuation fails too, the new report counts one more than the watchdog task it came from. A broken login (“not logged in”, a failed OAuth refresh, `invalid_grant`) is reported at once with a hint to log in again that names the provider (`diagnose` in `server.ts`). If the conversation is busy at that deadline, or ran again after the failure (even if that run failed too), watchdog leaves it alone. `subagent stop` cancels that child's pending watchdog task and withdraws any queued retry input, using the stop handler's captured identities so replay leaves later work alone. After the fourth failed continuation it reports, counting them (`retries`). Persistent and non-temporary errors become a `watchdog.failure` card with the conversation, title, error, last tool step and any login hint; reporting a subagent's failure marks its parent's `failed` action for it `given-up`. A standing agent that is its own failure recipient gets a `watchdog.standing-failure` card in its transcript. The card starts no turn. Pi Durable resumes the report task after a restart, and the same request ID prevents duplicate cards. Other self-reports remain notices. User Stops are ignored. Runs started by reply-expected messages follow the same retry and report rules as other runs. A `board.delivery` task that faults becomes a `watchdog.failure` card for the message's sender, with step `message delivery`. When the user sent it, the card goes to `defaultDestination`, else to the message's target; with neither, it is a notice.

A root receipt and background task are created atomically for each failed generation; retry/report submissions use stable request IDs. On open, missed failures are scanned above the stored high-water mark, never advancing past unfinished work. Fresh installation marks existing tasks as historical and reports none of them.

The `watchdog.idle` input note is only for @ultimate and only when its set of branch IDs changes. It excludes concluded, running (including owned children), recently active, user-question-waiting and lander-queued branches. A branch counts as idle after 30 minutes, since a coordinator that ended its run with nothing to wake it may have stalled; one with an open reply-expected message to another conversation gets two hours. It lists at most ten, and clears with “No branches are idle.” It never changes the system prompt.

Watchdog keeps the last 20 reported failures (`watchdog.reported` on the root, written with each report, including @ultimate's own) and serves them through `WatchdogApi.failures(since)`, newest first; the `status` extension reports them.

Every report emits one `watchdog.run-failed` event in the commit that records it, with the conversation, title, error, last step, any hint, the retry outcome and `at` when the run failed. The Inbox (`extensions/inbox`) lists each one until the user dismisses it, so a run is found there also when its card went to a conversation the user does not open. When there is no one to tell, the failure is a notice as before, raised as a toast only: the event is the durable record, so the run appears once.

After a successful run, `watchdog.quiet` waits 30 minutes by default. An ordinary chat only gets this check if it still owes a reply to another agent. If a turn clears that obligation, it cancels the old check without starting another. Reopening a concluded branch also arms a check, starting at the resume time instead of waiting for the first successful run. The check defers while the resumed branch has active work. A successful branch run replaces the previous quiet check.
The old task stops unless it must finish a committed wake or conclusion. On open, the watchdog also stops
superseded tasks left from earlier runs. A quiet branch with no pending work, landing,
or open outbound message wakes its starter once per run; a branch with no starter gets no wake. If the last input came from the user, the wake says so. A recipient that owes an answer gets one nudge, including a child
explicitly asked to reply. A second quiet period without an answer marks the record `unanswered` and notifies its sender, unless
that sender is concluded. An open branch created after the message arrived defers this check for its starter.

A branch still unchanged after 48 hours gets a confirmation card in its own conversation, also a branch with no
starter: the lineage `Branch` document marks a branch, not its starter record. Active work or a pending
landing defers the card; an open agent message alone does not. The card answer goes to the watchdog, not to either
model. Yes concludes the branch only if it is still idle. No starts a full new stale period from the answer. Dismiss
closes the card without scheduling another check. New input or a new generation dismisses the old card, and
concluding the branch ends the wait.

Set `"watchdog": { "quietMinutes": 30, "staleHours": 48 }` in `~/.ultimate/settings.json` to change these delays.
The settings do not change the existing `watchdog.idle` note.

## Recover a failed run

On `watchdog.failure`, inspect the named conversation and last step. Use its transcript, or `ultimate.entries(id)` if `codemode` is available. Before you retry an interrupted action, check whether it already took effect. Resume with a message only if the result and cause are clear enough to continue. If the user must act, explain what is needed. Do not start a duplicate run while a continuation is pending.

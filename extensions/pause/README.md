Pause the whole Ultimate host and continue it with Play, and stop one conversation and its tree with the conversation kill switch. The host Pause is a soft pause: running work (a bash call, a model response) finishes on its own, nothing new starts after it, and messages you send meanwhile queue until Play. Nothing is killed and no stream is aborted. The kill switch does kill the conversation's work and pauses only that conversation until you resume it.

## How it works

- **Pause** (`pause`, user-only) holds Pi Durable's task scheduler (`harness.hold()`, from the patch in `patches/@earendil-works__pi-durable@1.12.0.patch`). A running task invocation finishes its current phase and parks as `pending`; no task is reserved until Play. Abort handlers still run, so Stop works while paused. `harness.inspect()` reports `scheduling: 'paused'`.
- The pause is stored in the root's `pause.state` document (`{ paused, since, runs, limit }`) and survives a restart: the `onOpen` callback holds the scheduler again before the server resumes scheduling.
- **Play** (`play`, user-only) leaves one note on each conversation that was mid-turn when paused and still has its run: a `pause.note` write ("Paused for 2h 14m; the run continued after Play."), placed at the run's next step. Its request ID is the pause's start, so a retried Play leaves no second note. Idle conversations get none. Then the scheduler is released.
- `state` returns `{ paused, since, limit, running }`: the foreground tasks still running, each with its conversation, what it runs (`model response` or the tool's name) and when it started. Background waiters (subagent reporters, automation schedulers, Messages deliveries) never count.

## The conversation kill switch

The kill switch stops one top-level conversation and its whole tree, then keeps it paused until the user resumes it. It is the user-only `stopAll { id }` action. It refuses an unknown conversation, an owned conversation (a subagent) and a concluded conversation with an error and changes nothing. Pausing a paused conversation changes nothing too.

What it stops:

- It computes the conversation's owned tree (`conversations.ownedTree`) and holds every conversation of the tree in Pi Durable's scheduler (`harness.hold(conversationId)`), so no task in the tree starts.
- It records the pause in the `pause.conversations` document on conversation 1: each paused top-level conversation by id, with its start time and the conversation ids it holds. On server open, `pause` restores these holds before scheduling resumes, so a restart starts no paused work.
- It stops the tree through `conversations.stopTree` with the top-level queued inputs withdrawn: queued inputs of every conversation in the tree are dropped, and every live task receives its abort: the run and model retry, tools and bash calls, processes, subagents at every depth, reporter tasks and watchdog retries. Reporter and retry tasks stop first, so an aborted child cannot deliver a failed-turn report or retry that starts its parent again.
- It repeats the tree computation after the stop, holds and stops every conversation that joined the tree meanwhile, and returns only when no task of the tree is live. A running summary task keeps going, as with Conclude.
- It stops the previews the tree started through the `conversations.previews` point. It does not call `conversations.on-conclude`, does not conclude the conversation and does not release its checkout or worktree; Conclude owns those.

While a conversation is paused, nothing in its tree runs. Every new input waits, whether it comes from the user, another conversation, an automation or a subagent report, and Resume runs the queued messages in their order in a new run. Other conversations run normally.

The user-only `resume { id }` action removes the pause record and releases the tree holds; the scheduler then starts the queued messages. Resuming a conversation that is not paused changes nothing.

The host Pause and a conversation pause are independent: Play releases only the host hold and Resume releases only the conversation's holds. A conversation also stays paused across a server restart.

### Difference from host Pause and Conclude

- **Host Pause** holds the whole host. Running tasks finish their current phase, nothing new starts, and nothing is killed. Conversation pauses stop the tree's work and hold only that conversation's tree.
- **Conclude** stops the tree and previews, concludes the conversation, hides it under Concluded and releases its checkout. The kill switch does not conclude the conversation, does not release its checkout and leaves it open and paused. A paused conversation is not an ended one.
- **Conclude's Resume** removes a conclusion; the pause **Resume** removes the paused state.

### UI

- Row menu: `Stop all and pause` on the `…` menu of a branch, an ordinary chat and a standing agent, and `Resume` in its place while the conversation is paused. Thread rows keep no actions menu.
- ⌘K: `Stop all and pause conversation` for the shown conversation, and `Stop all and pause thread` only while a thread is open; each is hidden while its target is paused.
- Row mark: the amber pause mark with the tooltip `Paused: nothing runs until you resume` and the word `paused`. A paused thread row shows `paused`.
- Composer: below a paused conversation's composer, `Paused — your message waits until you resume` with a Resume button; a second Resume button sits in the composer's action row beside Send. On a phone the composer status row folds into the status line, too short for this strip, so `PauseComposer` shows the strip directly under the composer instead.

## Rate limits

Rate-limit cards and autoplay entries use the existing conversation at `defaultDestination`. If no such conversation exists, Pause still holds and resumes work. The card records a notice instead of starting a conversation or a model turn.

A model answer that is a rate limit Pi retries (HTTP 429, "rate limit", "too many requests": `lib/rate-limit.ts`) pauses the host by itself, the first time, whichever provider sent it. Quota, usage-limit and billing errors are on Pi's no-retry list: they end the run at once, so they fail as usual instead, with nothing for Play to continue. Retrying sooner only hits the limit again, so the pause continues it after a grace period or Play:

An Anthropic plan or spend limit does not pause the host. A 429 with an `anthropic-ratelimit-unified-*-status: rejected` response header, or with the structured spend-cap `error_code: enforced_spend_limit_reached` in its body, fails the run at once without a retry or pause (`server/tool-arguments.ts`). The failure then reaches @ultimate or the owning parent as it does for OpenCode Go and Codex.

- The extension watches commits for assistant error entries. On the first rate-limited one it holds the scheduler at once, inside that commit's publication, before Pi's own retry backoff (2 s) can fire, then records the pause with `limit` (`{ provider, model, error, at, conversationId }`), also into a pause the user started. If that commit fails, it releases the hold again rather than hold work with nothing showing Play.
- Pi has already scheduled that generation's retry, so the run is not failed: it sleeps in its `retry` phase, held. Every other run parks at its next step; requests already in flight that get their own 429 park the same way and add no second pause.
- @ultimate gets one `pause.limit` card: the provider, the upstream message, where it first hit, and Play while this pause holds. It is a write of only kind and data, which Pi appends at once even while @ultimate's own run is held, and it starts no run; reopening a paused host writes it if a crash lost it. The models learn of the limit from the Play note on each held run: "Paused for 12m (claude-code rate limited claude-opus-5-5); the run continued after Play."
- When the limit hit a subagent whose parent is mid-turn, the parent gets one `pause.held` entry naming the child ("#468 hit anthropic’s rate limit · Ultimate paused until Play"): only kind and data, so it shows at once while the parent is held and wakes nobody. Its request ID is the child's run, so a Play that pauses again into the same limit adds none.
- Providers give no reset time to wait for, so a rate limit plays by itself after the grace period unless the user turned play by itself off or pressed Pause. **Play by itself** (user-only `autoPlay {minutes}`, 1–1440, `null` off; the checkbox in the popover, on with 30 minutes by default) presses Play once, that many minutes after a rate limit paused the host. Turning it off is stored as `autoPlay: false`, so an explicit off stays off; unset means the default. The timer runs outside the scheduler (the pause holds it) and is re-armed from the pause document on open. A pause the user pressed, also one a limit joins later, sets `manual` and always waits for them. A limit that still holds pauses again with a new start, so it never plays faster than the grace period. It leaves a `pause.autoplay` divider in @ultimate's transcript (when, and how long after the limit) and the run notes say "played by itself". Play continues each held run where it stopped, through Pi's retry, on the model its agent has by then, so switching an agent's model while paused takes effect on Play. Each Play while the limit still holds spends one of Pi's retries (3 per generation) and pauses again.
- When the limit outlasts those retries, that run fails and the host does not pause again: Pi commits that answer with its generation ended, not sleeping in a retry, so holding would continue nothing and only delay the failure's report. The watchdog treats the failure as not temporary: it reports once to the parent (or @ultimate), with a hint to resume the conversation once the limit resets, and never re-prompts into the limit.

## Timers outside the scheduler

Automation fires are scheduler tasks, so the hold stops them. Timers that start work outside the scheduler `want` `PauseApi` (`api.ts`) and skip while `paused()`:

- cloud backups (`cloud`): **Back up now** refuses with "Ultimate is paused; press Play first".

## UI

- Status line: a quiet `⏸ Pause`; while work still runs `⏳ Pausing… 3 tasks running` (amber), its popover listing each task with its conversation, what it runs and its age; then `⏸ Paused · safe` with `▶ Play` next to it. A rate limit shows `⏸ Rate limited · claude-code`, its popover the provider, model and upstream message.
- Under the composer while the host is paused: `Paused — your message runs on Play`. A paused conversation's strip and controls are under [The conversation kill switch](#the-conversation-kill-switch).
- ⌘K: **Pause** and **Play**, plus the two conversation kill switch commands.
- The Play note shows as one amber divider in the transcript.

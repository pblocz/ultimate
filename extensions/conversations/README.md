What each conversation is about: titles, summaries, features and reply summaries, the overview the sidebar reads,
and concluding and resuming conversations. Several branches run at once as separate agents; a branch forks its source conversation and starts from its own prompt.
A summary model (GPT-6 Luna by default) automatically gives top-level conversations concise titles and sidebar summaries, and describes each final reply without
changing the main agent. A conversation turns these automatic triggers (intent, spawn, steer and completed reply) off with
`setAutomaticSummaries(tx, id, false)` on the service: it then schedules no summary task, a task admitted before settles
without writing, and its title stays as set, with no automatic summary, feature, activity or reply summary.
Explicit `askSummaryModel` calls are unaffected. Standing agents and landers are off (their `@name` titles stay fixed),
and a definition with `summaries: false` turns off the conversations it configures (see the
[subagents README](../subagents/README.md)).

## Compaction

`conversations` owns compaction: `compaction.ts` holds the `lineage.woken` task and the `beforeCompact` summary hook.
`lineage` no longer registers any of them.

- **The summary.** The `beforeCompact` hook summarizes every top-level conversation with its own model and the
  conversation's provider session id, with `disableContinuation: true` and `cacheRetention: 'none'`, and keeps the
  memo name `lineage.summary`. A branch's summary keeps its intent as focus, read from the `lineage.branch` document by
  kind as the automatic summaries do (`branchIntent`). Owned conversations (subagents) keep Pi's default.
- **The wake-up.** A manual compaction of @ultimate wakes it once after the summary is placed, with a `lineage.woken`
  entry and the task `lineage.woken`. Any other conversation with a queued `lineage.woken` task is woken with `Your
  context was just compacted. Read the summary above, then continue where you left off.`. An automatic compaction wakes
  nothing, a summary that goes stale wakes nothing, and a manual compaction of another conversation starts no wake-up
  task. @ultimate gets `Read the summary above and your project memory, then check what is open: … Tell the user in
  one or two lines that you are back and what is open.` while a `conversations.compaction-brief` provider is
  registered, even when it returns no brief; without a provider it gets the same text without the project memory.
- **The brief point.** `conversations` declares the optional `conversations.compaction-brief` point: `brief(id, ctx)`
  returns `{ instruction, text } | undefined`. `memory` fills it for @ultimate with its project memory brief. The
  prompt carries `instruction` and the stored summary ends with `text`; without a provider the summary has no brief.
- **Finding @ultimate.** `conversations` cannot import `subagents` (subagents needs conversations). For the wake-up
  and the wake text it finds @ultimate from the stored standing index (`ultimate.standing-agents`) and the coordinator
  document (`subagents.coordinator`) by kind with `host.doc`.
- **Kept stored names.** The task `lineage.woken`, the entry `lineage.woken`, the receipt document
  `lineage.woken-receipt` and the memo `lineage.summary` stay, so a compaction in flight across the move keeps
  working. The `lineage.woken` entry renderer ("woke after compaction") lives in this extension's web facet
  (`woken.tsx`), so a transcript still shows the divider with `lineage` disabled.

## Sidebar

The sidebar column and its rows live in the [sidebar](../sidebar/README.md) extension, which reads this extension's
overview, titles and actions. `ui.tsx` declares the points this extension renders for optional extensions:
`ConversationPhase` (a working conversation's phase), `conversations.under-row` (`UnderRow`, the rows another extension
nests under a conversation row; `threads` fills it), `conversations.row-menu` (`RowMenuItems`, the items another
extension adds to a top-level conversation's `…` menu; `pause` fills it) and `conversations.listed` (the conversations
each sidebar section claims for its rows; `lineage`'s fallback lists leave them out).
`summaries.tsx` holds `SummaryHistory`, the popover a row opens on hover to read its summary history.

The `conversations.summary` contribution to `sidebar.main` (`sidebar.tsx`) shows the shown top-level conversation's
summary and its pending and error status; it shows nothing for a standing agent, a lander or a concluded conversation.
`state.tsx` and `@ultimate/lib/message-state.ts` hold the conversation state and `StateMark` rows share.

## Seen answers

`conversations` owns the record of the answers the user has seen in each top-level conversation: UI state
`ext.conversations.seen`, which maps a conversation id to the time of the answer the user has seen. `seen.tsx` holds
the rules and the `Seen` recording overlay, which the web facet registers in the `overlay` slot. While the shown
top-level conversation is busy on the Agent surface, the overlay seeds its first seen time (`answerAt ?? 0`); once it
is idle, the overlay records its latest answer (`answerAt ?? 0`). A child conversation and an already recorded answer
write nothing. `nextSeenAt` gives the time to record.

`isUnseen` marks an idle conversation that is not shown and whose latest answer is newer than its seen time; it
returns false when the conversation has no seen record. The ordinary and pinned rows in `sidebar` and the standing
rows in `subagents` read `useSeenRecord` and `isUnseen` through `ui.tsx`.

## Server facet

`context.ts` keeps `conversations.context` (`ContextUsageDoc` in `api.ts`, `ContextDoc` in `refs.ts`) on each
conversation: `tokens`, the current model's `window`, their `percent`, and `estimated`. Answers measure prompt tokens
(input plus cache reads and writes, not output); compaction and reset estimate the next request's system prompt,
tools and new context until another answer. Model changes update the window. Unknown fields are absent. `at` is Unix
milliseconds (the answer/head message timestamp, or when the estimate was made if absent); `entry` identifies the
source assistant or head entry. A fork starts at `{ at: 0 }`, without inheriting its parent's measurement.
A watcher follows Pi's commits and writes the document in its own commit, serially per conversation, only when it
changes. On open, background reconciliation scans bounded pages and recovers missing or stale source entries without
blocking startup. The status line reads this same document, independent of which browser is open.

`compactions.ts` emits `conversations.compacted` `{ conversation, entry, reason? }` (`Compacted` in `refs.ts`) for
each compaction summary Pi places. Pi appends it in its compaction task with no hook in that commit, so a commit
watcher emits it in a commit of its own: a crash between the two loses the event, nothing repeats it. The same
watcher raises a notice when a compaction its conversation owns (background or manual) fails; a blocking one's failure
ends the run waiting on it, which reports itself.

`activity.ts` maintains `ultimate.metadata`'s `inputTitle`, `inputAt`, and `answerAt` from committed
history; core only serves those fields, preferring an explicit `title` over the input title. Reset and
compaction cut the active title source but preserve activity times from earlier history. On open, the
projection reconciles every conversation, including inherited fork history, and only commits metadata
when the derived fields change.

All input detection uses `isInput` in `lib/entries.ts`: Pi Durable marks entries placed from input
submissions with `input: true` (a small upstream patch). Pi's own `pi.user` input kind also counts,
keeping existing history usable. Typed inputs count without an extension kind list; user-role writes
such as lineage notes do not.

The `conversations` prompt section goes to every top-level conversation (not a subagent). It names the
conversation's own id, says other conversations may share the checkout (check `git status`, never revert others'
changes), and points to codemode's `ultimate.conversations()` (title, cwd, busy, concluded), `ultimate.entries(id)` and
`ultimate.projects()`. It lists no conversations: its text never changes, because every system prompt change costs the
prompt cache (on the Claude Code path a full rewrite of the context), and a list changed with every branch start,
conclude and retitle. Concluded ids live in UI state `ext.conversations.concluded`.

Actions are callable from the browser with `api.action` or by agents with
`await ultimate.action('conversations', 'conclude', {ids: [N]})` in codemode. The browser never rewrites the concluded
list. No state-key migration runs automatically.

- `conclude {ids:number[]}`: validates top-level conversations (unknown ids, subagents and standing agents
  throw, refusing the whole call; a standing agent is one marked by the service's `setStanding`, which subagents calls
  for residents and workspaces for landers, never by its label or title), deduplicates and
  adds them to `ext.conversations.concluded` in one transaction. The optional conclusion listener can close records in
  that same transaction. Then it aborts live tasks in the tree, including subagents and reporters, and withdraws only
  owned conversations' queued inputs. Pending conversation summaries can finish. A queued input for a top-level conversation can resume it. An agent using the
  action to conclude its own tree does not stop any tasks. The action stops previews through `conversations.previews`
  and releases checkouts through `conversations.release`, keeping unlanded or uncommitted work. It returns
  `{ concluded, stopped, previews, kept }`. Processes started by hand (for example `nohup`) are not tracked.
  A branch's `conclude` tool can spare its own generation and tool call; checkout release then waits for the turn to end.
  Landings still use `concludeIn` directly, which runs the listener but does not stop work.
- `resume {ids:number[]}`: transactionally removes ids and their concluded ancestors from the list, returning
  `{ resumed: number[] }` for the removed ids. The next input recreates a released checkout from the target tip;
  Resume itself does not create one.

The single-conversation actions below reject bad args, unknown conversations, and subagents:

- `rename {id, title}`: sets the `ultimate.metadata` title, with whitespace runs (newlines too) collapsed to one space,
  trimmed, and cut to at most 160 characters; a blank title removes it, so the first message names the conversation
  again and re-enables automatic titles on the next scheduled summary. Nonblank renames take manual ownership, even
  during generation. Returns `{ ok: true }`.

## Automatic summaries and reply summaries

Title/summary requests also classify a 1–3 word product feature label for top-level conversations.
The label is exposed in the overview and kept unless the work clearly moves to another feature: tags group landings
in the sidebar, so the summary model, not code, decides that it moved. Titles name the goal, not the latest step or
status. An accepted change of an existing tag appends `conversations.feature-changed` `{ feature, from, model?, at }`,
shown as “Tag changed from … to …” beside “Title changed”; the first tag is not a change.

All triggers request work through the typed, transaction-scoped `requestSummary(tx, host, id, request)`
helper in `summary.ts`: `intent`, `summary`, `spawn`, `steer` and `reply`. The existing version-1 task inputs/checkpoints are
preserved; intent, summary and steer add optional input fields, so live reply and spawn tasks remain resumable.

`GenerationTask.beforeRequest` requests an initial title and intent summary before the main model request.
It inspects the conversation's own stored entries since the current head marker (not inherited fork history):
exactly one user input and no assistant reply, only in top-level conversations. A durable `intentRequested` flag prevents tools, request retries and recovery
from requesting it again. Established conversations are not backfilled on later inputs, including when the summary
model becomes available later.
Intent describes the requested goal, not completed work; it can publish while the main agent is busy.
It does not assess a reply or increment exchanges. New input (including queued input),
a reset, or a superseding spawn/reply request makes a held result stale; compaction does not.
Accepted intent appends `conversations.intent-summarized` with `{ summary, model?, at }` (Unix milliseconds),
atomically with summary/title acceptance and task settlement. The transcript shows a quiet “Intent: …” row with local time
and a full-date tooltip. This custom system entry has no model contribution; it survives replay without duplication.

The same hook, in its own transaction, requests a steer refresh when an input from the user or another agent
(`pi.user`, `board.message`) joined the running run: the run's inputs number two or more and the newest is not the
`steered` one already considered. A subagent report or other typed input that wakes the run is recorded as considered
but asks nothing. The refresh describes the goal as the new instructions change it, from those instructions, recent
text and the previous summary and feature, and publishes while the run goes on, like a spawn refresh: newer input or a
reset makes a held result stale, which is its debounce. It costs one summary request per steer; an accepted one
appends `conversations.summarized`.

The `GenerationTask.onYield` hook schedules a background observer. It waits for generation to settle and
only counts an exchange when an input submission completed with that answer (not an intermediate yield).
The [summary model](#summary-model) describes each completed reply in one `activity` line, including subagent replies,
in a background task. It judges nothing: whether a conversation waits, is done or failed comes from committed records
(the conversation state shared from `@ultimate/lib/message-state.ts`).
Top-level conversations also get a title and summary with every completed exchange, in the same request.
A branch's summary reads the intent the branch started from: lineage's `lineage.branch` document on that conversation,
read by document kind (`branchIntent`), so conversations holds without lineage. A reply summary and a steer refresh
read that intent. Every request that refreshes a title and a summary also asks for the 1–3 word `feature` label; a
reply assessment of a conversation without a summary asks for the activity alone. A conversation that is no branch has
no intent.
Exchange and intent detection use own entries, so inherited inputs and answers
do not count as the branch's work.
A summary delayed by newer work is included with the next current reply. Tools and partial replies do not trigger reply summaries.
Successful subagent creation additionally schedules a parent title/summary refresh in the creation transaction,
before either foreground waiting or background return. It describes the plan and delegation now starting, using
recent visible text plus the agent/task, without publishing a final-reply activity or counting an
exchange. The durable action receipt deduplicates replay; failed starts,
messages and waits do not schedule it. If conversations or the summary model is unavailable, child creation proceeds
without it.
Spawn refreshes share the summary task, response receipt and usage accounting. They may publish while the parent
is busy, but reset, newer input or a superseding summary request invalidates them; manual titles stay protected.
An accepted spawn refresh appends `conversations.summarized` `{ summary, model?, at }`, also when the title stays.
The request reads the original request (kept even when compaction removed it from context), recent
user/assistant text and the previous summary, not tools, images or thinking.
It times out after 60 seconds. Activity, title and summary are checked and shortened for display.
New work or a reset can make a result stale; only a reset ends an exchange.
Subagents get activity only; history forks are excluded.
The summary model can name an untitled conversation or update its own last generated title.
API titles, renames and creator-given labels are kept. A blank rename restores automatic naming.
Each accepted automatic title change appends a `conversations.title-changed` entry with `{ title, model?, at }`
(`at` is Unix milliseconds), atomically with the metadata update and task settlement. The transcript displays
“Title changed to …” with the local time and a full-date tooltip. This is an automatic system action, not an
agent-triggered tool or model message. Unchanged titles, protected manual titles, stale results, failures and
an unavailable summary model produce no action. Entries survive reload/restart without duplication; old changes are not
backfilled and manual renames are not logged.
The task saves the provider response before parsing it and adds reported usage even for stale or invalid results.
Replaying a saved response does not count it again. Crashing before it is saved can repeat the request.
State survives reloads and restarts. Failed requests preserve the last summary and retry on the next reply.
When the summary model is unavailable in the model runtime, summaries and assessments are skipped quietly, without a
task. A task that finds no available model before it chose one settles quietly too: no discard entry, no error status.

## Summary model

`summaryModel` in `~/.ultimate/settings.json` or the project's `.ultimate/settings.json` (project wins, and only once
the project is chosen) names the model for titles, summaries, reply summaries and features as
`provider/id[:thinking]`, an exact provider and model id with an optional Pi thinking level, clamped to what the model
supports (medium when omitted). Unset, it is `DEFAULT_SUMMARY_MODEL`: GPT-6 Luna with medium thinking through the
current OpenAI provider (including Sign in with ChatGPT). `summary-model.ts` reads it when a request is considered and again when a
task starts asking, so changes apply to the next request without a restart. Each task stores the resolved
`{ provider, id, thinking }` in its `model` memo before asking: a resumed task asks the same model even after the
setting changed. A malformed value shows one notice and turns summaries off; a well-formed model that is unknown or
not logged in skips quietly. Usage counts under the response's `provider/model`.

The "Summary model…" command opens a picker of logged-in models (rows from the models extension's picker) that shows
the effective value and its source (default, `~/.ultimate/settings.json`, or the project's settings). Picking a model,
or Use the default, writes only the user file, never the project's tracked `.ultimate/settings.json`. While project
settings decide the model, the dialog says "set by project settings", disables picking and Use the default, and its
footer names the project file to edit. Two actions back it:

- `summaryModel` → `{ value, source: 'default' | 'user' | 'project', default, path? }`; `path` is the project file
  when it decides the value.
- `setSummaryModel {value}`: a `provider/id[:thinking]` string, or `null` to remove it; returns the new effective
  setting. It refuses while a project setting applies. Writes reuse onboarding's atomic settings writer
  (`extensions/onboarding/settings.ts`).

`summary-model-ref.ts` parses the value without node imports, so the web facet shares it: only a recognized final
thinking level is stripped, so model ids may contain colons (`x-ai/grok-4.3:batch:high`).

It provides the `conversations` service: `subject(id)` returns a conversation's current title, summary and feature,
which workspaces snapshots for each submission. `concluded(caller)` returns a `Promise<Set<ConversationId>>`
from the server-owned concluded list, used by workspaces to release checkouts on open.
`generatedTitle(tx, id, title)` marks a new branch's intent title as generated, so its summary may replace
it; lineage calls it from its `named` reactor. It also declares the points `conversations.release` (workspaces
provides it), `conversations.previews` and the optional `conversations.compaction-brief` (memory provides it), so it
depends on neither lineage nor workspaces nor memory.

## How status and summaries flow

Every displayed status traces back to committed Pi Durable records. Hooks and tasks write records; documents are
projections that can be rebuilt from those records at any time; no process-local state decides what a row shows.

```text
GenerationTask hooks ─▶ conversations.summary task ─▶ entries + Summaries doc ─┐
 (beforeRequest, onYield)   (byTaskId on its entries)                          ├─▶ Overview doc ─▶ sidebar
input submission (done/unanswered) · pi.live · pi.inbox · pi.reset ────────────┘
```

- **Exchange**: the input submission placed last in the transcript (greatest entry id), read newest first with the
  host's `scanSubmissions`. A newer steer can be placed before an older queued follow-up, so the scan keeps reading a
  bounded window of older submissions past the first placed one. `done` carries its `answer`: the row is `answered`,
  with or without a summary model. `unanswered` is `error`, except when the user aborted it or a reset or stale write
  ended it. A later `pi.reset` entry ends the exchange; compaction does not.
- **Run state**: `pi.live.run` is `working`; a user item in `pi.inbox` is `queued`.
- **Summary task outcomes** are entries appended in the commit that settles the task, so each carries `byTaskId`
  (the summary task, whose input names the generation it observed). None contributes to the model context:
  - `conversations.assessed` `{ inputId, answerId, activity, summary?, model?, at }`: an accepted reply summary;
    `summary` when the reply also refreshed the conversation's summary. Entries from before the judgement was removed
    also carry `value`, which nothing reads.
  - The `summaries {id}` action reads them back for the sidebar's history popover: the summaries recorded by intent,
    spawn and reply entries, newest first, at most 50, led by the current one when no entry recorded it (`at` absent).
  - `conversations.summary-discarded` `{ reason: 'stale' | 'error', cause, model?, at }`: a received result superseded
    by newer work or a reset (`stale`), or a failed or aborted request (`error`). A task superseded before it asked the
    summary model leaves no entry.
  - `model` is the `provider/model` the response names, else the summary model the task chose; absent only when no
    model was chosen.
  - `conversations.title-changed`, `conversations.feature-changed`, `conversations.intent-summarized` and
    `conversations.summarized`, as above, with
    `model` likewise.
    The transcript shows each as one quiet line with its local time.
- **Summaries** (`ultimate.conversation-summaries`) keeps the current summary, activity and their statuses
  (`pending`, `ready`, `stale`, `error`) plus the exchange count. Stale shows nothing in the sidebar; error shows
  "unavailable · retries after next reply".

## Shared sidebar index

`ultimate.conversation-overview` keeps sidebar rows in the document of conversation 1.
Each row's `runState` is `working`, `queued`, `answered`, `error` or `idle`, with the input and answer ids of the
exchange, the summary and activity. Answered means a reply arrived.
One stream of conversation 1's document serves all rows. Titles, timestamps, child links and agent labels come from the core
conversation list.
A commit only selects which rows to derive again: any committed submission, `pi.user`, `pi.reset` or `pi.compaction`
entry, `pi.live.run` or `pi.inbox` change, or `Summaries` change. Derivation reads the records themselves, so a row
built live equals the row a fresh open builds. On open, every conversation is derived anew without requesting old
summaries.

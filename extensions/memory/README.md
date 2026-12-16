# Memory

The `memory` extension owns the project memory and recall. The project memory is durable decisions, facts and lessons
kept in conversation 1; every conversation of the project reads the one memory. Recall brings a memory back to
@ultimate when a message calls for it. Keeping the memory and recall together gives the one concept one owner:
`lineage` keeps branches, `messages` keeps notes and `conversations` keeps compaction, and `workspaces` keeps checkouts and landings.

The provider rules follow from that ownership:

- `memory` needs `conversations` and wants `classify` and `subagents`. It reads `classify` for recall and the standing
  coordinator to refuse other writers and to answer in @ultimate's conversation.
- `lineage`, `messages` and `conversations` work with `memory` without importing an optional extension.
  `lineage` wants `MemoryApi` for the branch memory line. `memory` wraps `messages`' `agent_message` description to
  recommend `remember` for a note, and fills `conversations.compaction-brief` for @ultimate's compaction summary.
  Disabling `memory` removes the memory advice and the brief, and the `memory.button` contribution to
  `sidebar.title.actions` is absent; `lineage`, `messages` and `conversations` keep working with no missing provider.
  `workspaces` asks `memory` for the landing update on its own, so a landing still distils the memory when `lineage` is
  disabled.
- `memory` is an optional extension enabled by default. Disabling it removes the `memory` and `remember` tools, the
  `forget` action, the Memory surface, the landing update, the compaction brief and recall.

## Stored names that stay

The stored names keep their `lineage` and `recall` prefixes, so existing projects, transcripts, receipts, browser state
and pending tasks stay valid without a migration:

- `lineage.memory` on conversation 1: the project memory.
- `lineage.memorize-receipt` on conversation 1: one receipt per landing, never evicted.
- task kind `lineage.memorize` on conversation 1: the landing distiller; a stored pending task runs to completion.
- `recall.state` on @ultimate's conversation: recall's bookkeeping.
- `recall.memories`: the entry that carries recalled memories for the model.
- surface id `memory` and UI state key `ext.lineage.memoryFocus`.

The `recall` extension is gone, fused into `memory`; recall stays idle while `classify` is off. Settings that still
name `recall` in `extensions.enable` or `extensions.disable` report the unknown-extension notice, and the user removes
the name. The task does not migrate settings names.

## Project memory

`lineage.memory` on conversation 1 (`MemoryDoc` in `refs.ts`) holds up to 150 memories (`MEMORY_LIMIT`) by slug
(`^[a-z0-9][a-z0-9-]{0,47}$`): `{ kind: 'decision' | 'fact' | 'lesson', line, body, source?, updated }`, `line` one line
of at most 120 characters, `body` at most 2000, `source` a `#<conversation>/<entry>` breadcrumb. Every conversation of
the project reads this one memory.

- **Writing.** Every write goes through `applyMemoryOps` (`memory.ts`) as an all-or-nothing batch of
  `{op:'add', slug, kind, line, body, source?}`, `{op:'update', slug, …}` and `{op:'delete', slug}`, and it writes
  conversation 1. The deferred `remember {ops}` tool is the standing `ultimate` agent's only; a branch's call is
  refused with `Only @ultimate writes project memory`. The user-only `forget {slug}` action deletes one memory, or
  fails with `The project has no memory <slug>`; `MemoryApi.remember` serves other extensions.
- **Reading.** `memory {read?}`, offered to every agent, returns the index, one
  `slug [kind] — line (updated YYYY-MM-DD)` per memory, or with `read` one memory's body and source.
- **Landings.** Each landing (not one from conversation 1 itself) distils the project memory once, in a background
  task of conversation 1, and asks the summary model for memory ops: the landing note, the submitter's summary
  (`conversations.subject`) and every memory. It defaults to no ops, prefers updates to near-duplicates, deletes or
  rewrites what the landing replaced, and merges at the cap. Without a summary model nothing is written; a refused
  answer is asked once more with the reason, then left as a notice and writes nothing. The landing itself never fails
  on it. `workspaces` asks for it through `MemoryApi.landingMemory`, and one submission is one update: a receipt for
  the submission makes a second call a no-op.

Record durable decisions, facts, and lessons with `remember`, not with an `agent_message {wake: false}` note to @ultimate. Do not copy live settings or catalogue data into memory. If `codemode` is offered, use `ultimate.entries(id)` and `ultimate.search(text)` to read a conversation when you need its history.

On the first input in a project, record its purpose, commands, architecture, and current state as one `project-overview` memory while the memory extension is enabled. Keep the user's instructions verbatim. Split long instructions across numbered memories if necessary. Record relevant user preferences separately. Write one batch. If a batch is refused, correct it before you retry.

When `compact` is offered and the context is large or a phase ends, request compaction with any details to preserve. Then end the turn.

The **Memory** surface (`MEMORY_SURFACE` in `ui.tsx`, id `memory`, opened from the `memory.button` of the title row while `memory` is
enabled) shows the project memory grouped into Decisions, Facts and Lessons, newest first, with a filter, the count, and
the `memory.header` point (formerly `lineage.memory-header`; no extension in this repository fills it). A row expands
to its body and source; its trash icon calls `memory/forget`. `useOpenMemory(slug?)` and `MemoryChip` open it on one
memory. The `memory` and `remember` tool calls render as cards through the `memory` web facet; the `recall.memories`
entry renders nothing itself, and the recall bubble shows its chips.

### Memory review

Use this procedure when the user asks for a project memory review. Ordinary chat does not require project memory.

The first memories are written by @ultimate with `remember` on its first input in a project, while the memory
extension is enabled. Later, a review branch @ultimate starts reads the memory, the project context, old conversations,
the code and `git log`, and fact-checks each memory: still true, outdated (with evidence) or contradicted by a later
decision. It proposes new ones with their source and date. It never writes memory. It lists the add, update and delete
ops, each with a short reason, and asks the user with `ask_user` which ops to apply. It sends the approved ops as a
`Decisions:` block with `conclude {text, wake: true}`. @ultimate applies them with one `remember` batch.

## Recall

Recall brings a project memory back to @ultimate when a message calls for it, deep in a long context where the memory
index from its start has faded. It needs `classify` (and so `TYPESAFE_API_KEY`); without it recall does nothing. The
message text and every memory's one-line summary are sent to TypeSafe (see [classify](../classify/README.md)).

### When it runs

Before the first request after a new input to @ultimate, from the user (`pi.user`) or a branch (`board.message`), and
only once @ultimate's context is at least 20% full (`conversations.context`). One classify `choice` asks which memory
of the project the message specifically calls for, with `none` as an option. Up to three memories at probability ≥
0.25 are recalled; a memory recalled within the last 30% of the context window is skipped. Below 20% the input is
recorded as checked with no classify call and no entry. Provider errors and the 3-second timeout leave the run
unchanged. The project memory is kept in conversation 1, and every conversation of the project reads that one memory.

### What it writes

A `recall.memories` entry right after the input: one user-role message with the recalled memories in full, and
`{ input, memories: [{ slug, line, confidence }] }` as data. The entry lands after the running request's cutoff, so the
hook also appends the same message to that request; later requests read it from storage at the same position, which
keeps the cached prompt prefix. The system prompt never changes. `recall.state` on @ultimate's conversation keeps the
input being checked (`pending`) and the last input checked (`last`).

### What the user sees

While a message is checked, a band of light runs around its bubble's border (`userBubble` contribution), then fades.
Recalled memories fly in under the bubble as chips; a chip opens the Memory surface on that memory. Nothing shows when
no memory applies.

### Tuning

The question and threshold were tuned once against 55 labelled messages from one project's history (the user's
prompts, branch reports, casual lines such as "Good night!") and the project's live memories: precision 0.77, recall
0.62, quiet on 16 of 18 messages that called for no memory. Per-memory yes/no questions over-fired on habits that hold
for every message; a single choice with `none` did not. Classify answers vary by up to 0.13 between calls, so
borderline messages can flip; each input is asked once.

## Actions and service

- `forget {slug}`: delete one memory of the project. User-only.
- `host.want(MemoryApi)` (`api.ts`):
  - `remember(ops, ctx, now?)`: one memory batch, written in conversation 1.
  - `memoriesOf(ctx)`: the project memories, kept in conversation 1. Other extensions call these two to read or write
    the project memory; the memory extension's own tools and recall read the document directly.
  - `landingMemory({ submission, from, at, note }, tx)`: inside the caller's transaction, one background task that
    distils the landing into the project memory, once per `submission`.
- `memory` provides the optional `conversations.compaction-brief` point: `brief(id, ctx)` returns
  `{ instruction, text }` for @ultimate while the project has memories, and `undefined` for every other conversation
  and while the project has no memories. `instruction` tells the summary to leave out what the project memory already
  states; `text` is the memory index, the recent landings and where to read them, which ends the stored summary.
  `conversations` keeps the stored names `lineage.summary`, `lineage.woken` and `lineage.woken-receipt`.

# Memory

The `memory` extension owns the project memory. The project memory is durable decisions, facts and lessons
kept in conversation 1; every conversation of the project reads the one memory. Keeping the memory and its brief for
@ultimate together gives the one concept one owner: `lineage` keeps branches, `messages` keeps notes and
`conversations` keeps compaction, and `workspaces` keeps checkouts and landings.

The provider rules follow from that ownership:

- `memory` needs `conversations` and wants `subagents`. It uses the standing coordinator to refuse other writers and
  to answer in @ultimate's conversation.
- `lineage`, `messages` and `conversations` work with `memory` without importing an optional extension.
  `lineage` wants `MemoryApi` for the branch memory line. `memory` wraps `messages`' `agent_message` description to
  recommend `remember` for a note, and fills `conversations.compaction-brief` for @ultimate's compaction summary.
  Disabling `memory` removes the memory advice and the brief, and the `memory.button` contribution to
  `sidebar.title.actions` is absent; `lineage`, `messages` and `conversations` keep working with no missing provider.
  `workspaces` asks `memory` for the landing update on its own, so a landing still distils the memory when `lineage` is
  disabled.
- `memory` is an optional extension enabled by default. Disabling it removes the `memory` and `remember` tools, the
  `forget` action, the Memory surface, the landing update and the compaction brief.

## Stored names that stay

The stored names keep their `lineage` prefixes, so existing projects, transcripts, receipts, browser state
and pending tasks stay valid without a migration:

- `lineage.memory` on conversation 1: the project memory.
- `lineage.memorize-receipt` on conversation 1: one receipt per landing, never evicted.
- task kind `lineage.memorize` on conversation 1: the landing distiller; a stored pending task runs to completion.
- surface id `memory` and UI state key `ext.lineage.memoryFocus`.

Old `recall.state` documents and `recall.memories` entries stay stored and unread; no migration runs. The `recall`
extension no longer exists, and settings that still name `recall` report the unknown-extension notice.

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
memory. The `memory` and `remember` tool calls render as cards through the `memory` web facet.

### Memory review

Use this procedure when the user asks for a project memory review. Ordinary chat does not require project memory.

The first memories are written by @ultimate with `remember` on its first input in a project, while the memory
extension is enabled. Later, a review branch @ultimate starts reads the memory, the project context, old conversations,
the code and `git log`, and fact-checks each memory: still true, outdated (with evidence) or contradicted by a later
decision. It proposes new ones with their source and date. It never writes memory. It lists the add, update and delete
ops, each with a short reason, and asks the user with `ask_user` which ops to apply. It sends the approved ops as a
`Decisions:` block with `conclude {text, wake: true}`. @ultimate applies them with one `remember` batch.

## Actions and service

- `forget {slug}`: delete one memory of the project. User-only.
- `host.want(MemoryApi)` (`api.ts`):
  - `remember(ops, ctx, now?)`: one memory batch, written in conversation 1.
  - `memoriesOf(ctx)`: the project memories, kept in conversation 1. Other extensions call these two to read or write
    the project memory; the memory extension's own tools read the document directly.
  - `landingMemory({ submission, from, at, note }, tx)`: inside the caller's transaction, one background task that
    distils the landing into the project memory, once per `submission`.
- `memory` provides the optional `conversations.compaction-brief` point: `brief(id, ctx)` returns
  `{ instruction, text }` for @ultimate while the project has memories, and `undefined` for every other conversation
  and while the project has no memories. `instruction` tells the summary to leave out what the project memory already
  states; `text` is the memory index, the recent landings and where to read them, which ends the stored summary.
  `conversations` keeps the stored names `lineage.summary`, `lineage.woken` and `lineage.woken-receipt`.
